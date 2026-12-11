import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getMe } from '@/lib/session'
import { one, safeResult, type RouteParams, type SearchParams } from '@/lib/route-types'
import { TIME_LIMIT_SECONDS } from '@/lib/time'
import { LeaveCounter } from './LeaveCounter'
import { submitAnswers } from './actions'

type Row = {
  attempt_id: string
  started_at: string
  submitted_at: string | null
  leave_count: number
  question_id: string
  display_order: number
  body: string
  choices: string[]
}

export default async function AttemptPage({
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

  const me = await getMe()
  if (!me) redirect('/login')

  const supabase = await createClient()

  const { data: contest } = await supabase
    .from('qz_contest_public')
    .select('id, title')
    .eq('id', id)
    .maybeSingle()

  // 반환 타입에 정답이 없다. 흘릴 열 자체가 없다 (db/schema.sql 7.2절).
  const { data, error } = await supabase.rpc('qz_get_attempt', { p_contest_id: id })
  const rows = (data ?? []) as Row[]

  if (error) {
    return (
      <p data-testid="result" role="alert" className="rounded border border-red-500 p-3 text-sm">
        막힘: 응시를 불러오지 못했습니다
      </p>
    )
  }

  if (rows.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold">{contest?.title ?? '응시'}</h1>
        <p className="rounded border border-black/15 p-3 text-sm dark:border-white/20">
          이 대회에서 시작한 응시가 없습니다.
        </p>
        <Link href={`/contests/${id}`} className="text-sm underline">
          대회 화면으로
        </Link>
      </div>
    )
  }

  const first = rows[0]

  // 이미 제출했으면 답안 화면으로 보낸다. 제출한 답안은 고칠 수 없다
  // (공고 2.2절 4번) — 입력칸을 다시 보여주지 않는다.
  if (first.submitted_at) {
    redirect(`/contests/${id}/my-answers`)
  }

  // 보여주기용 경과 시간. 지각 판정은 제출할 때 서버가 한다.
  const elapsed = Math.max(
    0,
    Math.floor((Date.now() - new Date(first.started_at).getTime()) / 1000),
  )
  const overtime = elapsed > TIME_LIMIT_SECONDS

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">{contest?.title ?? '응시'}</h1>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          제한 시간 {TIME_LIMIT_SECONDS}초 · 지금까지 약 {elapsed}초 ·{' '}
          <LeaveCounter attemptId={first.attempt_id} initial={first.leave_count} disabled={false} />
        </p>
      </div>

      {result && (
        <p data-testid="result" role="alert" className="rounded border border-black/25 p-3 text-sm dark:border-white/30">
          {result}
        </p>
      )}

      {/* 제한 시간이 지나도 문항과 선택지를 그대로 둔다. 제출 단추도 살아 있고,
          내면 접수되어 「지각」으로 기록된다
          (공고 2.2절 5번 12/04 수정본, 2.6절 12/04 수정본 1번). */}
      {overtime && (
        <p className="rounded border border-amber-500 p-3 text-sm">
          제한 시간이 지났습니다. 지금 내는 답안은 접수되지만 0점이고 「지각」으로 기록됩니다.
        </p>
      )}

      <form action={submitAnswers} className="space-y-5">
        <input type="hidden" name="contest_id" value={id} />
        <input type="hidden" name="attempt_id" value={first.attempt_id} />

        {/* 이 응시의 문항 전체를 한 화면에 보여준다. 「다음」으로 넘기지 않는다
            (공고 2.6절 12/04 수정본 3번). */}
        {rows.map((row, idx) => (
          <fieldset
            key={row.question_id}
            data-testid="attempt-question"
            className="rounded border border-black/15 p-3 dark:border-white/20"
          >
            <legend className="px-1 text-sm text-neutral-600 dark:text-neutral-400">
              {idx + 1}번
            </legend>
            <p className="font-medium">{row.body}</p>
            <div className="mt-2 space-y-1">
              {row.choices.map((choice, i) => (
                // answer-choice 는 그 문항의 attempt-question 안에 둔다
                // (공고 2.6절 12/04 수정본 4번).
                <label key={i} className="flex items-start gap-2">
                  <input
                    data-testid="answer-choice"
                    type="radio"
                    name={`q_${row.question_id}`}
                    value={i + 1}
                    className="mt-1"
                  />
                  <span>{choice}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}

        <button
          data-testid="submit-answers"
          type="submit"
          className="rounded bg-neutral-900 px-4 py-2 text-white dark:bg-white dark:text-neutral-900"
        >
          답안 제출
        </button>
      </form>
    </div>
  )
}
