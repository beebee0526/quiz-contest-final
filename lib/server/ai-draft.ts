import 'server-only'
import { MODELS, hasKey, postChat } from './openrouter'

// AI 초안 만들기(DESIGN 8.3·8.4절, PRD R-43·R-44·R-50).

export type DraftQuestion = {
  body: string
  choices: [string, string, string, string]
  correct: 1 | 2 | 3 | 4
  evidence: string
  evidence_source: string
  criterion: string
}

export type DraftResult = { ok: true; drafts: DraftQuestion[]; model: string } | { ok: false; reason: 'all_failed' | 'auth' | 'timeout' }

const TOTAL_MS = 25_000 // 예비 모델까지 합친 상한(R-44)
const PER_MODEL_MS = 22_000 // nemotron이 19.5초 걸려 10초에서 늘렸다(2026-12-09)
const MIN_LEFT_MS = 1_000
const MAX_DRAFTS = 3

const str = (v: unknown, max: number, min = 0): string | null => {
  if (v === undefined || v === null) return min === 0 ? '' : null
  if (typeof v !== 'string') return null
  const t = v.trim()
  return t.length >= min && t.length <= max ? t : null
}

/** 모델 응답을 검사해 통과한 것만 최대 3개 돌려준다. 그 밖의 필드(approved 등)는 버린다. 품질은 보지 않는다(R-50). */
export function validateDrafts(raw: unknown): DraftQuestion[] {
  const list = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? (raw as { questions?: unknown }).questions : null
  if (!Array.isArray(list)) return []
  const out: DraftQuestion[] = []
  for (const item of list) {
    if (out.length >= MAX_DRAFTS) break
    if (!item || typeof item !== 'object') continue
    const q = item as Record<string, unknown>
    const body = str(q.body, 1000, 1)
    const choices = Array.isArray(q.choices) && q.choices.length === 4 ? q.choices.map((c) => str(c, 200, 1)) : null
    const correct = q.correct
    const evidence = str(q.evidence, 1000)
    const evidence_source = str(q.evidence_source, 300)
    const criterion = str(q.criterion, 500)
    if (body === null || !choices || choices.some((c) => c === null)) continue
    if (typeof correct !== 'number' || !Number.isInteger(correct) || correct < 1 || correct > 4) continue
    if (evidence === null || evidence_source === null || criterion === null) continue
    out.push({
      body,
      choices: choices as DraftQuestion['choices'],
      correct: correct as DraftQuestion['correct'],
      evidence,
      evidence_source,
      criterion,
    })
  }
  return out
}

/** 모델이 준 글에서 JSON을 읽는다. ```json 울타리는 벗긴다. 못 읽으면 null. */
function parseContent(content: unknown): unknown {
  if (typeof content !== 'string') return null
  const text = content.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

const AUTH = new Set([401, 402, 403])

/**
 * 모델을 차례로 불러 초안을 만든다. 404·408·429·5xx·400·시간 초과·네트워크 오류·검증 실패면 다음 모델,
 * 401·402·403이면 바로 auth. 전체 25초, 모델마다 min(22초, 남은 시간). 남은 시간이 1초 미만이면 멈춘다.
 * 로그에는 모델 이름, 상태, 걸린 시간만 남긴다.
 */
export async function generateDrafts(
  source: string,
  deps: { fetch?: typeof fetch; now?: () => number; totalMs?: number; perModelMs?: number } = {},
): Promise<DraftResult> {
  const fetchFn = deps.fetch ?? fetch
  const now = deps.now ?? Date.now
  const deadline = now() + (deps.totalMs ?? TOTAL_MS)
  const perModel = deps.perModelMs ?? PER_MODEL_MS
  if (!hasKey()) {
    console.info('ai-draft', 'no key')
    return { ok: false, reason: 'auth' }
  }
  let ranOut = false
  for (const model of MODELS) {
    const left = deadline - now()
    if (left < MIN_LEFT_MS) {
      ranOut = true
      break
    }
    const limit = Math.min(perModel, left)
    const ctl = new AbortController()
    const timer = setTimeout(() => ctl.abort(), limit)
    const start = now()
    let outcome: string
    try {
      const res = await postChat(fetchFn, model, source, ctl.signal)
      if (AUTH.has(res.status)) {
        console.info('ai-draft', model, res.status, `${now() - start}ms`)
        return { ok: false, reason: 'auth' }
      }
      if (!res.ok) {
        outcome = String(res.status)
      } else {
        const data = (await res.json()) as { choices?: { message?: { content?: unknown } }[] }
        const drafts = validateDrafts(parseContent(data.choices?.[0]?.message?.content))
        if (drafts.length) {
          console.info('ai-draft', model, res.status, `${now() - start}ms`, `drafts=${drafts.length}`)
          return { ok: true, drafts, model }
        }
        outcome = `${res.status} invalid`
      }
    } catch (e) {
      outcome = ctl.signal.aborted ? 'timeout' : `error ${(e as Error)?.name ?? 'unknown'}`
    } finally {
      clearTimeout(timer)
    }
    console.info('ai-draft', model, outcome, `${now() - start}ms`)
  }
  if (deadline - now() < MIN_LEFT_MS) ranOut = true
  return { ok: false, reason: ranOut ? 'timeout' : 'all_failed' }
}
