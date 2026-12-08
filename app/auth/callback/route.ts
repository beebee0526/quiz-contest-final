import { NextResponse, type NextRequest } from 'next/server'
import { safeNext } from '@/lib/safe-next'
import { createClient } from '@/lib/supabase/server'

/**
 * 깃허브 로그인 콜백(DESIGN 6.2절 3·4번).
 * 리디렉트 주소는 요청의 Host가 아니라 NEXT_PUBLIC_SITE_URL로 만든다(R-54, S-11).
 */
export async function GET(request: NextRequest) {
  const site = process.env.NEXT_PUBLIC_SITE_URL!
  const params = request.nextUrl.searchParams
  const code = params.get('code')
  if (!code) return NextResponse.redirect(new URL('/?login=failed', site))

  const supabase = await createClient()
  const { error } = await supabase.auth.exchangeCodeForSession(code)
  if (error) {
    console.error('exchangeCodeForSession', error.code ?? error.status)
    return NextResponse.redirect(new URL('/?login=failed', site))
  }

  const { data: profile } = await supabase.from('qz_profiles').select('role').maybeSingle()
  const to = profile ? safeNext(params.get('next'), site) : '/onboarding'
  return NextResponse.redirect(new URL(to, site))
}
