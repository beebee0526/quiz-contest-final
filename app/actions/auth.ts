'use server'

import { redirect } from 'next/navigation'
import type { ActionResult } from '@/lib/db-errors'
import { createClient } from '@/lib/supabase/server'

const WRONG = '막힘: 이메일이나 비밀번호가 맞지 않습니다'

/** 이메일·비밀번호 로그인(DESIGN 6.1절). 어느 쪽이 틀렸는지는 알리지 않는다. */
export async function signInWithEmail(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const email = String(form.get('email') ?? '').trim()
  const password = String(form.get('password') ?? '')
  if (!email || !password) return { result: WRONG }
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) {
    console.error('signInWithPassword', error.code ?? error.status)
    return { result: WRONG }
  }
  redirect('/')
}

/** 깃허브 로그인(DESIGN 6.2절 1번). 돌아올 주소는 요청의 Host가 아니라 제출 주소로 만든다. */
export async function signInWithGithub(): Promise<never> {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'github',
    options: { redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback?next=/` },
  })
  if (error || !data.url) {
    console.error('signInWithOAuth', error?.code ?? 'no url')
    redirect('/?login=failed')
  }
  redirect(data.url)
}

/** 로그아웃(DESIGN 6.5절) */
export async function signOut(): Promise<never> {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/')
}
