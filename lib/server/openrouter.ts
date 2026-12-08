import 'server-only'

// 오픈라우터 호출(DESIGN 8.2·8.4절). OPENROUTER_API_KEY를 읽는 곳은 이 파일 하나다(R-53).

/**
 * 부르는 순서. 2026-12-08과 2026-12-09에 https://openrouter.ai/api/v1/models 에서
 * 무료 모델(12개)을 조회해 네 개가 모두 있는 것을 확인했다.
 * 2026-12-09 실측: nemotron 200(19.5초), gemma 두 모델 429, openrouter/free 200(27초). 그래서 nemotron을 먼저 부른다.
 */
export const MODELS = [
  'nvidia/nemotron-3.5-super-vl:free',
  'google/gemma-4-31b-it:free',
  'google/gemma-4-26b-a4b-it:free',
  'openrouter/free',
] as const

export const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions'

const SYSTEM = [
  '너는 한국어 퀴즈 출제를 돕는다. 사용자가 준 자료만 근거로 4지선다 문항 3개를 만든다.',
  '자료에 없는 내용은 쓰지 않는다. 정답은 하나뿐이어야 하고 선택지 4개는 서로 달라야 한다.',
  'evidence에는 정답의 근거가 되는 자료 속 한 문장을 글자 그대로 옮긴다.',
  'criterion에는 본문이나 선택지에 「가장」, 「최초」, 「최고」, 「제일」, 「최대」, 「최소」가 있을 때 그 판단 기준을 쓰고, 없으면 빈 글로 둔다.',
  '반드시 다음 JSON 하나만 출력한다: {"questions":[{"body":"본문","choices":["1","2","3","4"],"correct":1,"evidence":"자료의 한 문장","evidence_source":"자료의 출처","criterion":""}]}',
].join('\n')

/** 키가 있는지만 알려 준다(값은 내보내지 않는다). */
export function hasKey(): boolean {
  return !!process.env.OPENROUTER_API_KEY
}

/** 모델 하나를 부른다. 키를 머리글에 넣는 곳은 여기뿐이다. */
export function postChat(fetchFn: typeof fetch, model: string, source: string, signal: AbortSignal): Promise<Response> {
  return fetchFn(OPENROUTER_URL, {
    method: 'POST',
    signal,
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY ?? ''}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL ?? '',
      'X-Title': 'quiz-contest',
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: `자료:\n${source}` },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.4,
      max_tokens: 2000,
      // 생각하는 모델(nemotron)이 max_tokens를 생각에 다 써 답이 비지 않게 끈다(2026-12-09 실측 2.2초)
      reasoning: { enabled: false },
    }),
  })
}
