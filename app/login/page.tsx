import Link from 'next/link'
import { getMe } from '@/lib/session'
import { one, type SearchParams } from '@/lib/route-types'
import { signInWithGithub, signInWithPassword } from './actions'

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams
  const error = one(sp.error)
  const me = await getMe()

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">로그인</h1>

      {me && (
        <p className="rounded border border-black/15 p-3 text-sm dark:border-white/20">
          이미 로그인했습니다.{' '}
          <Link href="/" className="underline">
            첫 화면으로
          </Link>
        </p>
      )}

      {error && (
        <p role="alert" className="rounded border border-red-500 p-3 text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}

      <form action={signInWithPassword} className="max-w-sm space-y-3">
        <div>
          <label htmlFor="email" className="block text-sm">
            이메일
          </label>
          <input
            data-testid="login-email"
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            className="w-full rounded border border-black/25 px-2 py-1 dark:border-white/30 dark:bg-neutral-900"
          />
        </div>
        <div>
          <label htmlFor="password" className="block text-sm">
            비밀번호
          </label>
          <input
            data-testid="login-password"
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            className="w-full rounded border border-black/25 px-2 py-1 dark:border-white/30 dark:bg-neutral-900"
          />
        </div>
        <button
          data-testid="login-submit"
          type="submit"
          className="rounded bg-neutral-900 px-3 py-1.5 text-white dark:bg-white dark:text-neutral-900"
        >
          로그인
        </button>
      </form>

      <form action={signInWithGithub}>
        <button
          data-testid="login-github"
          type="submit"
          className="rounded border border-black/25 px-3 py-1.5 dark:border-white/30"
        >
          깃허브로 로그인
        </button>
      </form>
    </div>
  )
}
