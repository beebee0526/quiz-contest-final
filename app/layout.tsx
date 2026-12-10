import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { PATH_HEADER } from '@/lib/path-header'
import { getMyProfile, getSessionUser } from '@/lib/supabase/server'
import { Footer } from './_components/Footer'
import { Header } from './_components/Header'
import './globals.css'

export const metadata: Metadata = {
  title: '퀴즈 대회',
  description: '공정한 온라인 퀴즈 대회',
}

/** 역할 없는 로그인 사용자도 들어올 수 있는 경로(DESIGN 5.1절) */
function allowsNoRole(path: string): boolean {
  return path === '/onboarding' || path.startsWith('/onboarding/') || path.startsWith('/auth/')
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await getSessionUser()
  const profile = user ? await getMyProfile() : null
  if (user && !profile) {
    const path = (await headers()).get(PATH_HEADER) ?? '/'
    if (!allowsNoRole(path)) redirect('/onboarding')
  }
  return (
    <html lang="ko">
      <body>
        <header className="site-header">
          {/* 모든 화면에서 첫 화면(대회 목록)으로 돌아가는 링크. 공고 2.6절 목록에 없는 표지는 만들지 않으므로 data-testid가 없다 */}
          <Link className="site-home" href="/">
            퀴즈 대회
          </Link>
          <Header user={user} profile={profile} />
        </header>
        <main className="site-main">{children}</main>
        <Footer />
      </body>
    </html>
  )
}
