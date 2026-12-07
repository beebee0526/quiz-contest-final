import type { Metadata } from 'next'
import { Footer } from './_components/Footer'
import './globals.css'

export const metadata: Metadata = {
  title: '퀴즈 대회',
  description: '공정한 온라인 퀴즈 대회',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>
        <main className="site-main">{children}</main>
        <Footer />
      </body>
    </html>
  )
}
