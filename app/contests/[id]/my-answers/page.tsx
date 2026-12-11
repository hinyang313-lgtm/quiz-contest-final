import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getMe } from '@/lib/session'
import { one, safeResult, type RouteParams, type SearchParams } from '@/lib/route-types'
import { fmt } from '@/lib/time'

type Row = {
  attempt_id: string
  score: number | null
  late: boolean
  revealed: boolean
  question_id: string
  display_order: number
  body: string
  choices: string[]
  my_display_choice: number | null
  correct_display_choice: number | null
}

export default async function MyAnswersPage({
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
    .select('title, reveal_at')
    .eq('id', id)
    .maybeSingle()

  // 응시자는 자기 답안만 본다. 함수가 auth.uid() 로 자기 응시만 고른다.
  // 정답은 공개 시각 뒤에만 채워져 온다 — 그전에는 서버가 아예 보내지 않는다
  // (db/schema.sql 7.6절, 공고 2.2절 6번).
  const { data } = await supabase.rpc('qz_my_answers', { p_contest_id: id })
  const rows = (data ?? []) as Row[]

  if (rows.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold">{contest?.title ?? '내 답안'}</h1>
        {result && (
          <p data-testid="result" role="status" className="rounded border border-black/25 p-3 text-sm dark:border-white/30">
            {result}
          </p>
        )}
        <p className="rounded border border-black/15 p-3 text-sm dark:border-white/20">
          이 대회에서 응시한 기록이 없습니다.
        </p>
        <Link href={`/contests/${id}`} className="text-sm underline">
          대회 화면으로
        </Link>
      </div>
    )
  }

  const first = rows[0]
  const revealed = first.revealed

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">{contest?.title ?? '내 답안'} — 내 답안</h1>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          정답 공개 시각 {fmt(contest?.reveal_at ?? null)}
          {first.late ? ' · 지각 제출' : ''}
        </p>
      </div>

      {result && (
        <p data-testid="result" role="status" className="rounded border border-black/25 p-3 text-sm dark:border-white/30">
          {result}
        </p>
      )}

      {/* 점수는 바로 본다 (공고 2.2절 6번). 숫자만 넣는다. */}
      <p className="text-sm">
        내 점수: <span data-testid="my-score">{first.score ?? 0}</span>
      </p>

      {!revealed && (
        <p className="rounded border border-black/15 p-3 text-sm dark:border-white/20">
          문항별 정답과 맞고 틀림은 정답 공개 시각(종료 시각 + 제한 시간) 뒤에 보입니다.
          지금은 서버가 정답을 보내지 않습니다.
        </p>
      )}

      <div data-testid="my-answers" className="space-y-3">
        {rows.map((row, idx) => {
          const mine = row.my_display_choice
          const correct = row.correct_display_choice
          const isCorrect = revealed && mine != null && correct != null && mine === correct
          return (
            <div
              key={row.question_id}
              data-testid="my-answer-row"
              className="rounded border border-black/15 p-3 dark:border-white/20"
            >
              <p className="text-sm text-neutral-600 dark:text-neutral-400">{idx + 1}번</p>
              <p className="font-medium">{row.body}</p>
              <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-sm">
                {row.choices.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ol>
              <p className="mt-2 text-sm">
                내가 고른 번호:{' '}
                {mine == null ? (
                  <span data-testid="my-choice">0</span>
                ) : (
                  <span data-testid="my-choice">{mine}</span>
                )}
                {mine != null && <span className="text-neutral-600 dark:text-neutral-400"> ({row.choices[mine - 1]})</span>}
              </p>
              {/* 공개 시각 전에는 correct-choice 요소를 아예 만들지 않는다. */}
              {revealed && correct != null && (
                <p className="text-sm">
                  정답 번호: <span data-testid="correct-choice">{correct}</span>
                  <span className="text-neutral-600 dark:text-neutral-400"> ({row.choices[correct - 1]})</span>
                  {' · '}
                  {isCorrect ? '맞음' : '틀림'}
                </p>
              )}
            </div>
          )
        })}
      </div>

      <Link href={`/contests/${id}`} className="text-sm underline">
        대회 화면으로
      </Link>
    </div>
  )
}
