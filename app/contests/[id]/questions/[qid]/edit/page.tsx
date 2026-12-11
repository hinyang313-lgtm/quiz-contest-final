import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getMe } from '@/lib/session'
import { one, safeResult, type SearchParams } from '@/lib/route-types'
import { updateQuestion } from '../../../manage/edit-actions'

const CHOICE_TESTIDS = [
  'question-choice-1',
  'question-choice-2',
  'question-choice-3',
  'question-choice-4',
] as const

// 초안 고치기. 공고 2.2절 1번 「자기가 만든 대회의 문항과 정답만 등록하거나
// 수정할 수 있음」. 대회 화면과 다른 화면이므로 question-* 표지가 겹치지 않는다.
export default async function EditQuestionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; qid: string }>
  searchParams: SearchParams
}) {
  const { id, qid } = await params
  const sp = await searchParams
  // 공고 2.6절: result 는 앱이 판정한 결과만 보인다. 주소줄로 임의의
  // 글을 넣어 「제출: …」처럼 보이게 하는 것을 막는다.
  const result = safeResult(one(sp.result))

  const me = await getMe()
  if (!me) redirect('/login')

  const supabase = await createClient()
  const { data: contest } = await supabase
    .from('qz_contests')
    .select('id, setter_id, title, starts_at')
    .eq('id', id)
    .maybeSingle()
  if (!contest) return <p className="text-sm">그런 대회가 없습니다.</p>

  if (contest.setter_id !== me.userId) {
    return (
      <p className="rounded border border-black/15 p-3 text-sm dark:border-white/20">
        그 대회의 출제자만 문항을 고칠 수 있습니다.
      </p>
    )
  }

  const { data: q } = await supabase
    .from('qz_questions')
    .select('id, body, choices, correct_choice, approved, criterion, evidence, evidence_source')
    .eq('id', qid)
    .eq('contest_id', id)
    .maybeSingle()
  if (!q) return <p className="text-sm">그런 문항이 없습니다.</p>

  const started = new Date(contest.starts_at).getTime() <= Date.now()
  const inputCls =
    'w-full rounded border border-black/25 px-2 py-1 dark:border-white/30 dark:bg-neutral-900'

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold">초안 고치기</h1>
      <Link href={`/contests/${id}`} className="text-sm underline">
        문항 화면으로 돌아가기
      </Link>

      {result && (
        <p data-testid="result" role="alert" className="rounded border border-black/25 p-3 text-sm dark:border-white/30">
          {result}
        </p>
      )}

      {started || q.approved ? (
        <p className="rounded border border-black/15 p-3 text-sm dark:border-white/20">
          {started
            ? '대회 시작 시각이 지나 문항을 고칠 수 없습니다 (공고 2.2절 3번).'
            : '승인한 문항은 고칠 수 없습니다. 먼저 승인을 취소하세요.'}
        </p>
      ) : (
        <form action={updateQuestion} className="space-y-3">
          <input type="hidden" name="contest_id" value={id} />
          <input type="hidden" name="question_id" value={q.id} />
          <div>
            <label htmlFor="body" className="block text-sm">
              문항 본문
            </label>
            <textarea
              data-testid="question-body"
              id="body"
              name="body"
              rows={3}
              defaultValue={q.body}
              className={inputCls}
            />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i}>
                <label htmlFor={`choice_${i}`} className="block text-sm">
                  선택지 {i}
                </label>
                <input
                  data-testid={CHOICE_TESTIDS[i - 1]}
                  id={`choice_${i}`}
                  name={`choice_${i}`}
                  defaultValue={q.choices[i - 1] ?? ''}
                  className={inputCls}
                />
              </div>
            ))}
          </div>
          <div>
            <label htmlFor="correct_choice" className="block text-sm">
              정답 (섞기 전 번호)
            </label>
            <select
              data-testid="question-correct"
              id="correct_choice"
              name="correct_choice"
              defaultValue={String(q.correct_choice)}
              className={inputCls}
            >
              {[1, 2, 3, 4].map((i) => (
                <option key={i} value={i}>
                  {i}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="criterion" className="block text-sm">
              판단 기준
            </label>
            <input
              data-testid="question-criterion"
              id="criterion"
              name="criterion"
              defaultValue={q.criterion ?? ''}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="evidence" className="block text-sm">
              근거 문장
            </label>
            <textarea
              data-testid="question-evidence"
              id="evidence"
              name="evidence"
              rows={2}
              defaultValue={q.evidence ?? ''}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="evidence_source" className="block text-sm">
              근거의 출처
            </label>
            <input
              data-testid="question-evidence-source"
              id="evidence_source"
              name="evidence_source"
              defaultValue={q.evidence_source ?? ''}
              className={inputCls}
            />
          </div>
          <button
            data-testid="question-save"
            type="submit"
            className="rounded bg-neutral-900 px-3 py-1.5 text-white dark:bg-white dark:text-neutral-900"
          >
            문항 저장
          </button>
        </form>
      )}
    </div>
  )
}
