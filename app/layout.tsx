import type { Metadata } from 'next'
import './globals.css'
import { SiteFooter, SiteHeader } from './_components/SiteChrome'

export const metadata: Metadata = {
  title: '공정한 온라인 퀴즈 대회',
  description: '출제자가 대회를 열고 응시자가 같은 조건에서 푸는 퀴즈 대회',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-white text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
        <SiteHeader />
        <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6">{children}</main>
        <SiteFooter />
      </body>
    </html>
  )
}
