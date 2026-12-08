import { redirect } from 'next/navigation'
import { getMyProfile, getSessionUser, type SessionUser } from '@/lib/supabase/server'
import { RoleForm } from './RoleForm'

/** 표시 이름 기본값: 깃허브 이름, 아니면 이메일의 @ 앞(DESIGN 5.2절). DB 한도 30자에 맞춰 자른다. */
function defaultName(user: SessionUser): string {
  const pick = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : '')
  const name = pick(user.meta.user_name) || pick(user.meta.full_name) || (user.email ?? '').split('@')[0]
  return Array.from(name).slice(0, 30).join('')
}

/** 역할 선택(DESIGN 5.2절 `/onboarding`). 로그인하지 않았거나 이미 역할이 있으면 첫 화면으로. */
export default async function OnboardingPage() {
  const user = await getSessionUser()
  if (!user) redirect('/')
  if (await getMyProfile()) redirect('/')
  return (
    <>
      <h1>역할 선택</h1>
      <p>역할과 표시 이름은 한 번 정하면 바꿀 수 없습니다.</p>
      <RoleForm defaultName={defaultName(user)} />
    </>
  )
}
