import Link from 'next/link'
import { getMe } from '@/lib/session'
import { buildSha, SUBMITTER } from '@/lib/env'
import { signOut } from '@/app/login/actions'

export async function SiteHeader() {
  const me = await getMe()
  return (
    <header className="border-b border-black/10 dark:border-white/15">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-3 px-4 py-3">
        <Link href="/" className="font-semibold">
          퀴즈 대회
        </Link>
        <div className="ml-auto flex items-center gap-3 text-sm">
          {me ? (
            <>
              <span>
                {me.displayName ?? me.email}
                {me.role ? ` · ${me.role === 'setter' ? '출제자' : '응시자'}` : ''}
              </span>
              <form action={signOut}>
                <button
                  data-testid="logout"
                  type="submit"
                  className="rounded border border-black/20 px-2 py-1 dark:border-white/25"
                >
                  로그아웃
                </button>
              </form>
            </>
          ) : (
            <Link href="/login" className="underline">
              로그인
            </Link>
          )}
        </div>
      </div>
    </header>
  )
}

// 공고 2.6.9항·2.6.10항: build-sha 와 submitter 는 로그인하지 않은
// 첫 화면에도 보여야 한다. 그래서 레이아웃 바닥글에 둔다.
export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-black/10 px-4 py-3 text-sm dark:border-white/15">
      <div className="mx-auto flex max-w-4xl flex-wrap gap-x-4 gap-y-1">
        <span>
          빌드: <span data-testid="build-sha">{buildSha()}</span>
        </span>
        <span>
          제출자: <span data-testid="submitter">{SUBMITTER}</span>
        </span>
      </div>
    </footer>
  )
}
