import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { generateDrafts, validateDrafts } from '@/lib/server/ai-draft'
import { MODELS } from '@/lib/server/openrouter'

// PLAN 과제 6.1, DESIGN 8.2~8.4절, PRD R-43·R-44. 가짜 fetch와 가짜 시계(vi 가짜 타이머)로 잰다.
// 키는 시험용 가짜 글이다.

const FAKE_KEY = 'test-only-not-a-key'

const good = (n = 3, extra: Record<string, unknown> = {}) => ({
  questions: Array.from({ length: n }, (_, i) => ({
    body: `문항 ${i + 1}`,
    choices: ['가', '나', '다', '라'],
    correct: 1,
    evidence: '자료의 문장이다.',
    evidence_source: '자료',
    criterion: '',
    ...extra,
  })),
})

const ok = (content: unknown) =>
  new Response(JSON.stringify({ choices: [{ message: { content: typeof content === 'string' ? content : JSON.stringify(content) } }] }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })
const status = (s: number) => new Response('{"error":{}}', { status: s })

type Call = { model: string; url: string; init: RequestInit }

/** 모델마다 응답을 정하는 가짜 fetch. ms만큼 (가짜 시계로) 걸리고, signal이 끊으면 AbortError. */
function fakeFetch(plan: (model: string, n: number) => { ms?: number; res: () => Response }) {
  const calls: Call[] = []
  const fn = (async (url: string, init: RequestInit = {}) => {
    const model = JSON.parse(String(init.body)).model as string
    calls.push({ model, url, init })
    const { ms = 100, res } = plan(model, calls.length)
    return new Promise<Response>((resolve, reject) => {
      const t = setTimeout(() => {
        try {
          resolve(res())
        } catch (e) {
          reject(e)
        }
      }, ms)
      init.signal?.addEventListener('abort', () => {
        clearTimeout(t)
        reject(new DOMException('aborted', 'AbortError'))
      })
    })
  }) as unknown as typeof fetch
  return { fn, calls }
}

async function run(fetchFn: typeof fetch) {
  const p = generateDrafts('자료의 문장이다.', { fetch: fetchFn })
  await vi.runAllTimersAsync()
  return p
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubEnv('OPENROUTER_API_KEY', FAKE_KEY)
  vi.spyOn(console, 'info').mockImplementation(() => {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

test('부르는 순서는 nemotron, gemma 31b, gemma 26b, openrouter/free(2026-12-09 제출자 확인)', () => {
  expect([...MODELS]).toEqual([
    'nvidia/nemotron-3.5-super-vl:free',
    'google/gemma-4-31b-it:free',
    'google/gemma-4-26b-a4b-it:free',
    'openrouter/free',
  ])
})

describe('예비 모델로 넘어가기', () => {
  test.each([404, 429, 400, 408, 500, 503])('첫 모델이 %i이면 둘째 모델을 부른다', async (s) => {
    const f = fakeFetch((m) => ({ res: () => (m === MODELS[0] ? status(s) : ok(good())) }))
    const r = await run(f.fn)
    expect(f.calls.map((c) => c.model)).toEqual([MODELS[0], MODELS[1]])
    expect(r).toMatchObject({ ok: true, model: MODELS[1] })
  })

  test.each([401, 402, 403])('%i이면 다음 모델을 부르지 않고 reason auth', async (s) => {
    const f = fakeFetch(() => ({ res: () => status(s) }))
    const r = await run(f.fn)
    expect(f.calls).toHaveLength(1)
    expect(r).toEqual({ ok: false, reason: 'auth' })
  })

  test('모두 실패면 all_failed, 네 모델을 차례로 부른다', async () => {
    const f = fakeFetch(() => ({ res: () => status(429) }))
    const r = await run(f.fn)
    expect(f.calls.map((c) => c.model)).toEqual([...MODELS])
    expect(r).toEqual({ ok: false, reason: 'all_failed' })
  })

  test('네트워크 오류면 다음 모델', async () => {
    const f = fakeFetch((m) => ({
      res: () => {
        if (m === MODELS[0]) throw new TypeError('fetch failed')
        return ok(good())
      },
    }))
    const r = await run(f.fn)
    expect(r).toMatchObject({ ok: true, model: MODELS[1] })
  })

  test('검증을 하나도 통과하지 못하면 다음 모델', async () => {
    const f = fakeFetch((m) => ({ res: () => (m === MODELS[0] ? ok({ questions: [{ body: '' }] }) : ok(good(2))) }))
    const r = await run(f.fn)
    expect(f.calls).toHaveLength(2)
    expect(r).toMatchObject({ ok: true, model: MODELS[1] })
    if (r.ok) expect(r.drafts).toHaveLength(2)
  })

  test('JSON이 아닌 응답이면 다음 모델', async () => {
    const f = fakeFetch((m) => ({ res: () => (m === MODELS[0] ? ok('미안하지만 만들 수 없습니다') : ok(good())) }))
    expect(await run(f.fn)).toMatchObject({ ok: true, model: MODELS[1] })
  })

  test('```json 울타리로 감싼 응답도 읽는다', async () => {
    const f = fakeFetch(() => ({ res: () => ok('```json\n' + JSON.stringify(good(1)) + '\n```') }))
    const r = await run(f.fn)
    expect(r).toMatchObject({ ok: true, model: MODELS[0] })
  })

  test('키가 없으면 부르지 않고 auth', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', '')
    const f = fakeFetch(() => ({ res: () => ok(good()) }))
    expect(await run(f.fn)).toEqual({ ok: false, reason: 'auth' })
    expect(f.calls).toHaveLength(0)
  })
})

describe('시간 상한(R-44: 예비 모델까지 합쳐 25초)', () => {
  test('각 호출이 10초 걸리면 전체 25초 안에서 멈추고 timeout, 부른 모델은 3개 이하', async () => {
    const t0 = Date.now()
    // 10초 뒤 503 → 10초 뒤 503 → 셋째는 남은 5초에 끊긴다
    const f = fakeFetch(() => ({ ms: 10_000, res: () => status(503) }))
    const r = await run(f.fn)
    const spent = Date.now() - t0
    expect(r).toEqual({ ok: false, reason: 'timeout' })
    expect(f.calls.length).toBeLessThanOrEqual(3)
    expect(spent).toBeLessThanOrEqual(25_000)
  })

  test('모델마다 상한은 min(22000, 남은 시간)', async () => {
    const limits: number[] = []
    const f = fakeFetch(() => ({ ms: 60_000, res: () => ok(good()) }))
    const wrapped = (async (url: string, init: RequestInit) => {
      const start = Date.now()
      try {
        return await f.fn(url, init)
      } finally {
        limits.push(Date.now() - start)
      }
    }) as unknown as typeof fetch
    await run(wrapped)
    expect(limits).toEqual([22_000, 3_000])
  })

  test('남은 시간이 1초 미만이면 다음 모델을 부르지 않는다', async () => {
    // 첫 모델 22초 상한에 끊김 → 남은 3초, 둘째는 2.5초 뒤 429 → 남은 0.5초 → 셋째 안 부름
    const f = fakeFetch((m) => (m === MODELS[1] ? { ms: 2_500, res: () => status(429) } : { ms: 60_000, res: () => ok(good()) }))
    const r = await run(f.fn)
    expect(f.calls.map((c) => c.model)).toEqual([MODELS[0], MODELS[1]])
    expect(r).toEqual({ ok: false, reason: 'timeout' })
  })
})

describe('요청 형식(DESIGN 8.4절)', () => {
  test('요청에 response_format json_object와 Authorization 머리글이 있다', async () => {
    const f = fakeFetch(() => ({ res: () => ok(good()) }))
    await run(f.fn)
    const { url, init } = f.calls[0]
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions')
    expect(init.method).toBe('POST')
    const h = new Headers(init.headers)
    expect(h.get('authorization')).toBe(`Bearer ${FAKE_KEY}`)
    expect(h.get('content-type')).toBe('application/json')
    expect(h.get('x-title')).toBe('quiz-contest')
    const body = JSON.parse(String(init.body))
    expect(body.response_format).toEqual({ type: 'json_object' })
    expect(body.model).toBe(MODELS[0])
    expect(body.max_tokens).toBe(2000)
    // 생각하는 모델이 max_tokens를 생각에 다 쓰지 않게 끈다(2026-12-09 nemotron 실측, 제출자 확인)
    expect(body.reasoning).toEqual({ enabled: false })
    expect(JSON.stringify(body.messages)).toContain('자료의 문장이다.')
  })

  test('로그에는 모델·상태·시간만 남고 키와 자료 원문은 없다', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const f = fakeFetch((m) => ({ res: () => (m === MODELS[0] ? status(429) : ok(good())) }))
    await run(f.fn)
    const logged = JSON.stringify(info.mock.calls)
    expect(logged).toContain(MODELS[0])
    expect(logged).toContain('429')
    expect(logged).not.toContain(FAKE_KEY)
    expect(logged).not.toContain('자료의 문장이다.')
  })
})

describe('검증(DESIGN 8.4절)', () => {
  test('선택지 3개, correct 5, 빈 본문인 항목은 버리고 나머지만', () => {
    const raw = {
      questions: [
        { ...good(1).questions[0], choices: ['가', '나', '다'] },
        { ...good(1).questions[0], correct: 5 },
        { ...good(1).questions[0], body: '   ' },
        { ...good(1).questions[0], body: '남는 문항' },
      ],
    }
    const out = validateDrafts(raw)
    expect(out.map((d) => d.body)).toEqual(['남는 문항'])
  })

  test('approved 필드는 무시한다', () => {
    const out = validateDrafts(good(1, { approved: true, origin: 'manual' }))
    expect(out).toHaveLength(1)
    expect(out[0]).not.toHaveProperty('approved')
    expect(out[0]).not.toHaveProperty('origin')
    expect(Object.keys(out[0]).sort()).toEqual(['body', 'choices', 'correct', 'criterion', 'evidence', 'evidence_source'])
  })

  test('4개 이상이면 3개만', () => {
    expect(validateDrafts(good(5))).toHaveLength(3)
  })

  test('글자 수 상한을 넘으면 버린다(본문 1000, 선택지 200, 근거 1000, 출처 300, 기준 500)', () => {
    const q = good(1).questions[0]
    const raw = {
      questions: [
        { ...q, body: 'x'.repeat(1001) },
        { ...q, choices: ['가', '나', '다', 'x'.repeat(201)] },
        { ...q, evidence: 'x'.repeat(1001) },
        { ...q, evidence_source: 'x'.repeat(301) },
        { ...q, criterion: 'x'.repeat(501) },
        { ...q, body: '맞는 것' },
      ],
    }
    expect(validateDrafts(raw).map((d) => d.body)).toEqual(['맞는 것'])
  })

  test('근거·출처·기준이 없으면 빈 글로, correct가 글자 "2"면 버린다', () => {
    const q = { body: '본문', choices: ['가', '나', '다', '라'], correct: 2 }
    expect(validateDrafts({ questions: [q] })).toEqual([
      { body: '본문', choices: ['가', '나', '다', '라'], correct: 2, evidence: '', evidence_source: '', criterion: '' },
    ])
    expect(validateDrafts({ questions: [{ ...q, correct: '2' }] })).toEqual([])
  })

  test('questions가 없거나 배열이 아니면 빈 목록, 배열을 바로 주면 그 배열을 읽는다', () => {
    expect(validateDrafts(null)).toEqual([])
    expect(validateDrafts({ questions: 'x' })).toEqual([])
    expect(validateDrafts(good(2).questions)).toHaveLength(2)
  })
})
