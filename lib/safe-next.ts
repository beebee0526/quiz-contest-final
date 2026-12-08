/**
 * 로그인 뒤 돌아갈 주소 검사(DESIGN 6.2절 3번, R-54, S-11).
 * `/`로 시작하고, `//`나 `/\`로 시작하지 않고, 사이트 주소에 붙였을 때 같은 출처일 때만 그대로 쓴다.
 * 아니면 `/`를 돌려준다.
 */
export function safeNext(next: string | null, siteUrl: string): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return '/'
  try {
    if (new URL(next, siteUrl).origin !== new URL(siteUrl).origin) return '/'
  } catch {
    return '/'
  }
  return next
}
