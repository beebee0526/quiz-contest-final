import { generateDrafts } from '@/lib/server/ai-draft'
import { guardRequest, type AiDraftResponse } from '@/lib/server/request-guard'
import { toBlocked } from '@/lib/db-errors'
import { createClient } from '@/lib/supabase/server'

// AI 초안 경로(DESIGN 8.1절). 저장은 모두 사용자 토큰으로 해서 RLS·트리거(R-06~R-08, R-14)가 그대로 걸린다.

export const runtime = 'nodejs'
export const maxDuration = 30

const FAILED = 'AI 초안을 만들지 못했습니다. 아래 칸에 직접 넣어 주세요'

const reply = (status: number, body: AiDraftResponse) => Response.json(body, { status })
const blocked = (where: string, error: { code?: string; message?: string } | null) => {
  console.error('ai-draft', where, error?.code, error?.message)
  return reply(200, { ok: false, kind: '막힘', message: toBlocked(error).replace(/^막힘: /, '') })
}

export async function POST(req: Request) {
  // 1~2. 메서드·Origin·크기·형식
  const g = await guardRequest(req)
  if ('error' in g) return reply(g.error.status, g.error.body)
  const { contestId, sourceText } = g.data

  // 3. 로그인
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) return reply(401, { ok: false, kind: '막힘', message: '로그인이 필요합니다' })

  // 빈 자료면 오픈라우터를 부르지 않고 횟수도 쓰지 않는다
  if (!sourceText.trim()) return reply(200, { ok: false, kind: '실패', message: '자료가 비어 있습니다. 자료를 넣거나 아래 칸에 직접 넣어 주세요' })

  // 4. 출제자·자기 대회·시작 전·10분 5회. 막힌 요청이 자료를 바꾸지 않게 저장보다 먼저 한다(REVIEW-1 S-07)
  const quota = await supabase.rpc('qz_ai_take_quota', { p_contest_id: contestId })
  if (quota.error) return blocked('quota', quota.error)

  // 5. 자료 저장(트리거와 RLS가 그대로 걸린다)
  const src = await supabase.from('qz_contest_sources').upsert({ contest_id: contestId, body: sourceText }, { onConflict: 'contest_id' })
  if (src.error) return blocked('source', src.error)

  // 6. 모델 호출(25초 상한)
  const r = await generateDrafts(sourceText)
  if (!r.ok) {
    console.info('ai-draft', 'failed', r.reason)
    return reply(200, { ok: false, kind: '실패', message: FAILED })
  }

  // 7. 초안 저장(origin='ai', approved는 트리거가 false로)
  const rows = r.drafts.map((d) => ({
    contest_id: contestId,
    body: d.body,
    choices: d.choices,
    correct_choice: d.correct,
    criterion: d.criterion,
    evidence: d.evidence,
    evidence_source: d.evidence_source,
    origin: 'ai',
  }))
  const ins = await supabase.from('qz_questions').insert(rows).select('id')
  if (ins.error) return blocked('insert', ins.error)

  // 8. 응답
  return reply(200, { ok: true, count: ins.data?.length ?? rows.length })
}
