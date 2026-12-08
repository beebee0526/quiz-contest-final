import { getSessionUser } from '@/lib/supabase/server'
import { LoginForm } from './_components/LoginForm'

const GITHUB_FAILED = '막힘: 깃허브 로그인을 마치지 못했습니다'

export default async function Home({ searchParams }: { searchParams: Promise<{ login?: string | string[] }> }) {
  const user = await getSessionUser()
  if (!user) {
    const { login } = await searchParams
    return (
      <>
        <h1>퀴즈 대회</h1>
        <LoginForm initialResult={login === 'failed' ? GITHUB_FAILED : undefined} />
      </>
    )
  }
  return <h1>퀴즈 대회</h1>
}
