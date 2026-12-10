import { expect, test } from 'vitest'
import { guardRequest } from '@/lib/server/request-guard'

// PLAN 과제 6.2, DESIGN 8.1절 1~2번(S-08, S-09)

const URL_ = 'https://quiz.example/api/ai-draft'
const ID = '00000000-0000-4000-8000-000000000000'

const req = (opts: { method?: string; origin?: string | null; body?: string } = {}) => {
  const headers = new Headers({ 'content-type': 'application/json' })
  const origin = opts.origin === undefined ? 'https://quiz.example' : opts.origin
  if (origin !== null) headers.set('origin', origin)
  const method = opts.method ?? 'POST'
  return new Request(URL_, {
    method,
    headers,
    body: method === 'GET' ? undefined : (opts.body ?? JSON.stringify({ contestId: ID, sourceText: '자료' })),
  })
}

const errorOf = async (r: Request) => {
  const g = await guardRequest(r)
  return 'error' in g ? g.error : null
}

test('GET은 405', async () => {
  expect((await errorOf(req({ method: 'GET' })))?.status).toBe(405)
})

test('Origin 없으면 403', async () => {
  expect((await errorOf(req({ origin: null })))?.status).toBe(403)
})

test('Origin이 다른 사이트면 403', async () => {
  expect((await errorOf(req({ origin: 'https://evil.example' })))?.status).toBe(403)
  expect((await errorOf(req({ origin: 'http://quiz.example' })))?.status).toBe(403)
})

test('본문 64KB 넘으면 400', async () => {
  const body = JSON.stringify({ contestId: ID, sourceText: 'a'.repeat(65 * 1024) })
  expect((await errorOf(req({ body })))?.status).toBe(400)
})

test('JSON이 아니면 400', async () => {
  expect((await errorOf(req({ body: 'not json' })))?.status).toBe(400)
})

test('contestId가 uuid가 아니거나 sourceText가 글이 아니면 400', async () => {
  expect((await errorOf(req({ body: JSON.stringify({ contestId: 'x', sourceText: '자료' }) })))?.status).toBe(400)
  expect((await errorOf(req({ body: JSON.stringify({ contestId: ID, sourceText: 3 }) })))?.status).toBe(400)
})

test('sourceText 20001자면 400, 20000자는 통과', async () => {
  expect((await errorOf(req({ body: JSON.stringify({ contestId: ID, sourceText: '가'.repeat(20001) }) })))?.status).toBe(400)
  expect(await errorOf(req({ body: JSON.stringify({ contestId: ID, sourceText: '가'.repeat(20000) }) }))).toBeNull()
})

test('같은 origin의 정상 요청은 data를 돌려준다', async () => {
  expect(await guardRequest(req())).toEqual({ data: { contestId: ID, sourceText: '자료' } })
})

test('막힐 때 몸통은 { ok: false, kind: "막힘", message }', async () => {
  expect(await errorOf(req({ origin: 'https://evil.example' }))).toEqual({
    status: 403,
    body: { ok: false, kind: '막힘', message: '다른 사이트에서 보낸 요청은 받지 않습니다' },
  })
})

// REVIEW-1 S-09: 길이를 밝히지 않은(chunked) 큰 본문은 64KB를 넘는 순간 읽기를 멈추고 400.
test('content-length 없는 4MB 스트림은 64KB 남짓만 읽고 400', async () => {
  const CHUNK = 16 * 1024
  const TOTAL = 4 * 1024 * 1024
  let pulled = 0
  const body = new ReadableStream<Uint8Array>({
    pull(c) {
      if (pulled >= TOTAL) return c.close()
      pulled += CHUNK
      c.enqueue(new Uint8Array(CHUNK).fill(0x61))
    },
  })
  const r = new Request(URL_, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://quiz.example' },
    body,
    duplex: 'half',
  } as RequestInit & { duplex: 'half' })
  expect(r.headers.get('content-length')).toBeNull()
  expect((await errorOf(r))?.status).toBe(400)
  // 스트림은 앞서 몇 조각을 더 당겨 둘 수 있으므로 넉넉히 256KB 아래면 「끊었다」고 본다
  expect(pulled).toBeLessThan(256 * 1024)
})
