import 'server-only'

// AI 초안 경로의 앞단 검사(DESIGN 8.1절 1~2번, PRD S-08·S-09).

export type AiDraftResponse = { ok: true; count: number } | { ok: false; kind: '실패' | '막힘'; message: string }

type Guarded = { error: { status: number; body: AiDraftResponse } } | { data: { contestId: string; sourceText: string } }

const MAX_BODY_BYTES = 64 * 1024
const MAX_SOURCE = 20_000
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const block = (status: number, message: string): Guarded => ({ error: { status, body: { ok: false, kind: '막힘', message } } })

/**
 * POST이고, Origin이 그 요청이 들어온 주소의 origin과 같고, 본문이 64KB 이하의 JSON이며
 * sourceText가 20000자 이하일 때만 data를 돌려준다. 본문은 여기서 한 번만 읽는다.
 */
export async function guardRequest(req: Request): Promise<Guarded> {
  if (req.method !== 'POST') return block(405, 'POST만 받습니다')
  const origin = req.headers.get('origin')
  if (!origin || origin !== new URL(req.url).origin) return block(403, '다른 사이트에서 보낸 요청은 받지 않습니다')
  const declared = Number(req.headers.get('content-length') ?? 0)
  if (declared > MAX_BODY_BYTES) return block(400, '요청이 너무 큽니다')
  const raw = await req.arrayBuffer()
  if (raw.byteLength > MAX_BODY_BYTES) return block(400, '요청이 너무 큽니다')
  let json: unknown
  try {
    json = JSON.parse(new TextDecoder().decode(raw))
  } catch {
    return block(400, '요청 형식이 맞지 않습니다')
  }
  const { contestId, sourceText } = (json ?? {}) as { contestId?: unknown; sourceText?: unknown }
  if (typeof contestId !== 'string' || !UUID.test(contestId) || typeof sourceText !== 'string') {
    return block(400, '요청 형식이 맞지 않습니다')
  }
  if (sourceText.length > MAX_SOURCE) return block(400, '자료는 20000자 이하여야 합니다')
  return { data: { contestId, sourceText } }
}
