/**
 * 주소 하나로 모으기(DESIGN 6.7절, D-15).
 * Production에서 요청 호스트가 제출 주소의 호스트와 다르면, 같은 경로·검색어로 제출 주소를 돌려준다.
 * 보낼 필요가 없으면 null이다(Preview, 로컬, 같은 호스트, 제출 주소가 비어 있음).
 */
export function canonicalRedirect(url: URL, siteUrl: string, vercelEnv: string | undefined): URL | null {
  if (vercelEnv !== 'production' || !siteUrl) return null
  const site = new URL(siteUrl)
  if (url.host === site.host) return null
  return new URL(url.pathname + url.search, site.origin)
}
