import { expect, test } from 'vitest'
import { canonicalRedirect } from '@/lib/canonical'

// DESIGN 6.7절: Production에서 다른 호스트로 들어오면 제출 주소로 모은다(D-15).
const SITE = 'https://quiz.example.vercel.app'

test('production에서 다른 호스트는 같은 경로로', () =>
  expect(canonicalRedirect(new URL('https://abc-hash.vercel.app/contests/1?x=1'), SITE, 'production')?.href).toBe(
    'https://quiz.example.vercel.app/contests/1?x=1',
  ))

test('production에서 같은 호스트는 null', () => expect(canonicalRedirect(new URL(SITE + '/'), SITE, 'production')).toBeNull())

test('preview와 로컬은 null', () => {
  expect(canonicalRedirect(new URL('https://abc.vercel.app/'), SITE, 'preview')).toBeNull()
  expect(canonicalRedirect(new URL('http://localhost:3000/'), SITE, undefined)).toBeNull()
})

test('제출 주소가 비어 있으면 null', () =>
  expect(canonicalRedirect(new URL('https://abc.vercel.app/'), '', 'production')).toBeNull())

// REVIEW-1 S-11: 경로가 `//`나 `/\`로 시작해도 제출 주소의 호스트를 벗어나지 않는다(방어. 배포 주소에서는 재현되지 않았다).
test.each([
  ['https://abc-hash.vercel.app//evil.example/x', '//evil.example/x'],
  ['https://abc-hash.vercel.app/\\evil.example/x', '//evil.example/x'],
  ['https://abc-hash.vercel.app/%5Cevil.example/x', '/%5Cevil.example/x'],
  ['https://abc-hash.vercel.app///evil.example/x?y=1', '///evil.example/x'],
])('겹친 슬래시나 역슬래시로 시작하는 경로도 제출 주소로: %s', (from, path) => {
  const to = canonicalRedirect(new URL(from), SITE, 'production')
  expect(to?.host).toBe('quiz.example.vercel.app')
  expect(to?.protocol).toBe('https:')
  expect(to?.pathname).toBe(path)
})
