import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

/**
 * 요청마다 세션 쿠키를 갱신한다(DESIGN 6.6절). proxy.ts에서만 부른다.
 * 갱신된 쿠키는 요청(뒤따르는 서버 코드용)과 응답(브라우저용) 양쪽에 쓴다.
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request })
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(list, headers) {
          list.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
          Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v))
        },
      },
    },
  )
  // 토큰을 인증 서버에 물어 확인하고, 필요하면 갱신한다. 응답을 만들기 전에 불러야 쿠키가 실린다
  await supabase.auth.getUser()
  return response
}
