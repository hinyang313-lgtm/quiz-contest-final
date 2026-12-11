import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { getMe } from '@/lib/session'
import { fmt } from '@/lib/time'

type Row = {
  id: string
  title: string
  starts_at: string
  ends_at: string
  reveal_at: string
  approved_count: number
}

function statusOf(row: Row, now: number) {
  const s = new Date(row.starts_at).getTime()
  const e = new Date(row.ends_at).getTime()
  if (now < s) return '시작 전'
  if (now <= e) return '진행 중'
  return '끝남'
}

export default async function HomePage() {
  const supabase = await createClient()
  const me = await getMe()

  // 공고 2.6절(12/04 수정본 2번): 시작 전·진행 중·끝난 대회를 모두, 50개여도
  // 쪽 나누기나 「더 보기」 없이 한 화면에 보여준다. limit 을 두지 않는다.
  //
  // qz_contest_public 뷰에는 정답도 이메일도 없다. 로그인하지 않은 외부인도
  // 읽을 수 있다 (공고 2.3절).
  const { data, error } = await supabase
    .from('qz_contest_public')
    .select('id, title, starts_at, ends_at, reveal_at, approved_count')
    .order('starts_at', { ascending: false })

  const rows = (data ?? []) as Row[]
  const now = Date.now()

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">대회 목록</h1>
        {me?.role === 'setter' && (
          <Link
            data-testid="contest-new"
            href="/contests/new"
            className="ml-auto rounded bg-neutral-900 px-3 py-1.5 text-sm text-white dark:bg-white dark:text-neutral-900"
          >
            대회 개최
          </Link>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded border border-red-500 p-3 text-sm text-red-700 dark:text-red-400">
          대회 목록을 불러오지 못했습니다: {error.message}
        </p>
      )}

      {rows.length === 0 ? (
        <p className="text-sm text-neutral-600 dark:text-neutral-400">아직 열린 대회가 없습니다.</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li
              key={row.id}
              className="rounded border border-black/15 p-3 dark:border-white/20"
            >
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                {/* 공고 2.6.1항·2.6.6항: 첫 화면의 대회 목록에서 대회마다 그 대회
                    화면으로 가는 링크에 contest-link 를 둔다. */}
                <Link
                  data-testid="contest-link"
                  href={`/contests/${row.id}`}
                  className="font-medium underline"
                >
                  {row.title}
                </Link>
                <span className="rounded bg-black/5 px-2 py-0.5 text-xs dark:bg-white/10">
                  {statusOf(row, now)}
                </span>
                <span className="text-xs text-neutral-600 dark:text-neutral-400">
                  승인 문항 {row.approved_count}개
                </span>
              </div>
              <div className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
                시작 {fmt(row.starts_at)} · 종료 {fmt(row.ends_at)}
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="text-xs text-neutral-500">
        모두 {rows.length}개 — 전부 이 화면에 보입니다.
      </p>
    </div>
  )
}
