import 'server-only'
import { createServerClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { cache } from 'react'

/**
 * 서버 컴포넌트·서버 액션·route handler 공용 클라이언트(DESIGN 2장: publishable 키 + 사용자 토큰).
 * 서버 컴포넌트에서는 쿠키를 쓸 수 없으므로 setAll의 실패는 무시한다. 갱신은 proxy.ts가 맡는다.
 */
export async function createClient(): Promise<SupabaseClient> {
  const store = await cookies()
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => store.getAll(),
        setAll(list) {
          try {
            list.forEach(({ name, value, options }) => store.set(name, value, options))
          } catch {
            // 서버 컴포넌트에서 불린 경우
          }
        },
      },
    },
  )
}

export type SessionUser = { id: string; email?: string; meta: Record<string, unknown> }

/** 로그인한 사용자(auth.getUser()로 인증 서버에 확인). 없으면 null. 한 요청 안에서는 한 번만 묻는다. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) return null
  return { id: data.user.id, email: data.user.email, meta: data.user.user_metadata ?? {} }
})

export type Profile = { display_name: string; role: 'setter' | 'player' }

/** 내 역할과 표시 이름. 역할을 정하지 않았거나 로그인하지 않았으면 null. 한 요청 안에서는 한 번만 읽는다. */
export const getMyProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient()
  const { data } = await supabase.from('qz_profiles').select('display_name, role').maybeSingle()
  return (data as Profile | null) ?? null
})

/** DB 시각(qz_server_now). 시작·끝 판단은 이 값으로 한다. 한 요청 안에서는 한 번만 묻는다. */
export const getDbNow = cache(async (): Promise<Date> => {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('qz_server_now')
  if (error || typeof data !== 'string') throw new Error(`qz_server_now: ${error?.code ?? 'no data'}`)
  return new Date(data)
})
