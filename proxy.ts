import { NextResponse, type NextRequest } from 'next/server'
import { canonicalRedirect } from '@/lib/canonical'
import { updateSession } from '@/lib/supabase/session'

// ① Production의 다른 주소는 제출 주소로 308(DESIGN 6.7절), ② 아니면 세션 갱신(6.6절)
export async function proxy(request: NextRequest) {
  const to = canonicalRedirect(request.nextUrl, process.env.NEXT_PUBLIC_SITE_URL ?? '', process.env.VERCEL_ENV)
  if (to) return NextResponse.redirect(to, 308)
  return updateSession(request)
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
