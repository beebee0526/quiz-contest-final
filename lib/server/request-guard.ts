import 'server-only'

// AI 초안 경로의 앞단 검사(DESIGN 8.1절 1~2번, PRD S-08·S-09).

export type AiDraftResponse = { ok: true; count: number } | { ok: false; kind: '실패' | '막힘'; message: string }

type Guarded = { error: { status: number; body: AiDraftResponse } } | { data: { contestId: string; sourceText: string } }

const MAX_BODY_BYTES = 64 * 1024
const MAX_SOURCE = 20_000
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const block = (status: number, message: string): Guarded => ({ error: { status, body: { ok: false, kind: '막힘', message } } })

/**
 * 본문을 조각마다 읽으며 max 바이트를 넘는 순간 읽기를 멈춘다(REVIEW-1 S-09).
 * content-length를 밝히지 않은 요청도 끝까지 메모리에 올리지 않는다. 넘으면 null.
 */
async function readLimited(req: Request, max: number): Promise<Uint8Array | null> {
  if (!req.body) return new Uint8Array(0)
  const reader = req.body.getReader()
  const parts: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > max) {
      await reader.cancel().catch(() => {})
      return null
    }
    parts.push(value)
  }
  const out = new Uint8Array(size)
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.byteLength
  }
  return out
}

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
  const raw = await readLimited(req, MAX_BODY_BYTES)
  if (!raw) return block(400, '요청이 너무 큽니다')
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
