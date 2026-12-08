import type { Metadata } from 'next'
import { headers } from 'next/headers'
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
        <Header user={user} profile={profile} />
        <main className="site-main">{children}</main>
        <Footer />
      </body>
    </html>
  )
}
