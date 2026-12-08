import { expect, test } from 'vitest'
import { safeNext } from '@/lib/safe-next'

// DESIGN 6.2절 3번: 돌아갈 주소 검사(R-54, S-11)
const SITE = 'https://quiz.example.vercel.app'

test.each([
  ['/', '/'],
  ['/contests/abc?x=1', '/contests/abc?x=1'],
  [null, '/'],
  ['', '/'],
  ['//evil.com', '/'],
  ['/\\evil.com', '/'],
  ['https://evil.com/', '/'],
  ['javascript:alert(1)', '/'],
  ['/%2F%2Fevil.com', '/%2F%2Fevil.com'],
])('safeNext(%j) → %j', (next, expected) => {
  expect(safeNext(next, SITE)).toBe(expected)
})
