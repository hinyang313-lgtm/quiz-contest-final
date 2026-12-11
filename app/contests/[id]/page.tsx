import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { getMe } from '@/lib/session'
import { one, safeResult, type RouteParams, type SearchParams } from '@/lib/route-types'
import { fmt } from '@/lib/time'
import { getOrigin } from '@/lib/origin'
import { startAttempt } from './attempt/actions'
import SetterPanel from './_SetterPanel'

export default async function ContestPage({
  params,
  searchParams,
}: {
  params: RouteParams<'id'>
  searchParams: SearchParams
}) {
  const { id } = await params
  const sp = await searchParams
  // 공고 2.6절: result 는 앱이 판정한 결과만 보인다. 주소줄로 임의의
  // 글을 넣어 「제출: …」처럼 보이게 하는 것을 막는다.
  const result = safeResult(one(sp.result))

  const supabase = await createClient()
  const me = await getMe()

  // 로그인하지 않은 외부인도 대회 화면을 볼 수 있다 (공고 2.3절).
  const { data: contest } = await supabase
    .from('qz_contest_public')
    .select('id, title, starts_at, ends_at, reveal_at, approved_count')
    .eq('id', id)
    .maybeSingle()

  if (!contest) return <p className="text-sm">그런 대회가 없습니다.</p>

  const now = Date.now()
  const starts = new Date(contest.starts_at).getTime()
  const ends = new Date(contest.ends_at).getTime()
  const status = now < starts ? '시작 전' : now <= ends ? '진행 중' : '끝남'

  // 내 응시가 있는지. qz_attempts 의 select 정책이 본인 행 한정이다.
  let myAttempt: { id: string; submitted_at: string | null } | null = null
  let isSetter = false
  if (me) {
    const { data } = await supabase
      .from('qz_attempts')
      .select('id, submitted_at')
      .eq('contest_id', id)
      .eq('player_id', me.userId)
      .maybeSingle()
    myAttempt = data ?? null

    const { data: own } = await supabase
      .from('qz_contests')
      .select('setter_id')
      .eq('id', id)
      .maybeSingle()
    isSetter = own?.setter_id === me.userId
  }

  const origin = await getOrigin()
  const contestUrl = `${origin}/contests/${id}`

  const canStart =
    me != null &&
    me.role === 'player' &&
    !isSetter &&
    myAttempt == null &&
    now >= starts &&
    now <= ends &&
    contest.approved_count >= 5 &&
    contest.approved_count <= 20

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">{contest.title}</h1>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          {status} · 시작 {fmt(contest.starts_at)} · 종료 {fmt(contest.ends_at)} · 승인 문항{' '}
          {contest.approved_count}개
        </p>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          정답 공개 시각 {fmt(contest.reveal_at)}
        </p>
      </div>

      {result && (
        <p data-testid="result" role="alert" className="rounded border border-black/25 p-3 text-sm dark:border-white/30">
          {result}
        </p>
      )}

      <div className="flex flex-wrap gap-3 text-sm">
        {/* 대회를 가리키는 주소 (contest-link) */}
        <a data-testid="contest-link" href={`/contests/${id}`} className="underline">
          {contestUrl}
        </a>
      </div>

      <div className="flex flex-wrap gap-3 text-sm">
        <Link data-testid="leaderboard-link" href={`/contests/${id}/leaderboard`} className="underline">
          순위표
        </Link>
        {me && (
          <Link data-testid="my-answers-link" href={`/contests/${id}/my-answers`} className="underline">
            내 답안
          </Link>
        )}
        {isSetter && (
          <>
            {/* 공고 2.6.1항: 출제자가 보는 응시 목록만 링크가 허용된다.
                링크 글자는 「응시 목록」으로 한다. */}
            <Link href={`/contests/${id}/attempts`} className="underline">
              응시 목록
            </Link>
            {now < starts && (
              <Link href={`/contests/${id}/edit`} className="underline">
                대회 고치기
              </Link>
            )}
          </>
        )}
      </div>

      <section className="space-y-2">
        {!me ? (
          <p className="text-sm">
            응시하려면{' '}
            <Link href="/login" className="underline">
              로그인
            </Link>
            하세요.
          </p>
        ) : isSetter ? (
          // 출제자는 자기가 만든 대회에 응시할 수 없다 (공고 2.1절).
          // 화면에서 단추를 주지 않고, qz_start_attempt 가 다시 막는다.
          <p className="rounded border border-black/15 p-3 text-sm dark:border-white/20">
            자기가 만든 대회에는 응시할 수 없습니다.
          </p>
        ) : myAttempt ? (
          // 이미 시작한 응시는 「이어 풀기」다. start-attempt 를 붙이지 않는다
          // (CLAUDE.md 1절).
          <Link
            data-testid="continue-attempt"
            href={`/contests/${id}/attempt`}
            className="inline-block rounded border border-black/25 px-3 py-1.5 text-sm dark:border-white/30"
          >
            {myAttempt.submitted_at ? '내 답안 보기' : '응시 이어 풀기'}
          </Link>
        ) : canStart ? (
          <form action={startAttempt}>
            <input type="hidden" name="contest_id" value={id} />
            <button
              data-testid="start-attempt"
              type="submit"
              className="rounded bg-neutral-900 px-4 py-2 text-white dark:bg-white dark:text-neutral-900"
            >
              응시 시작
            </button>
          </form>
        ) : (
          <p className="rounded border border-black/15 p-3 text-sm dark:border-white/20">
            지금은 응시를 시작할 수 없습니다
            {status !== '진행 중' && ' (시작 시각과 종료 시각 사이에만 시작할 수 있습니다)'}
            {status === '진행 중' &&
              (contest.approved_count < 5 || contest.approved_count > 20) &&
              ' (승인한 문항이 5개 이상 20개 이하일 때만)'}
            {status === '진행 중' && me.role !== 'player' && ' (응시자만 응시할 수 있습니다)'}.
          </p>
        )}
      </section>

      {/* 공고 2.6.1항: 문항 넣기 칸과 승인 단추는 대회 링크로 연 이 화면에 둔다. */}
      {isSetter && <SetterPanel contestId={id} startsAt={contest.starts_at} />}
    </div>
  )
}
