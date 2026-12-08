import Link from 'next/link'
import { getMyProfile, getSessionUser } from '@/lib/supabase/server'
import { ContestList } from './_components/ContestList'
import { LoginForm } from './_components/LoginForm'

const GITHUB_FAILED = '막힘: 깃허브 로그인을 마치지 못했습니다'

export default async function Home({ searchParams }: { searchParams: Promise<{ login?: string | string[] }> }) {
  const user = await getSessionUser()
  const profile = user ? await getMyProfile() : null
  const { login } = await searchParams
  return (
    <>
      <h1>퀴즈 대회</h1>
      {!user && <LoginForm initialResult={login === 'failed' ? GITHUB_FAILED : undefined} />}
      {profile?.role === 'setter' && (
        <p>
          <Link data-testid="contest-new" href="/contests/new">
            대회 열기
          </Link>
        </p>
      )}
      <ContestList />
    </>
  )
}
