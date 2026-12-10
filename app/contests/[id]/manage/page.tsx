import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getMe } from '@/lib/session'
import { one, type RouteParams, type SearchParams } from '@/lib/route-types'
import { fmt } from '@/lib/time'
import {
  addQuestion,
  aiDraft,
  approveQuestion,
  saveSource,
  unapproveQuestion,
} from './actions'

const CHOICE_TESTIDS = [
  'question-choice-1',
  'question-choice-2',
  'question-choice-3',
  'question-choice-4',
] as const

type Question = {
  id: string
  body: string
  choices: string[]
  correct_choice: number
  approved: boolean
  criterion: string | null
  evidence: string | null
  evidence_source: string | null
}

export default async function ManagePage({
  params,
  searchParams,
}: {
  params: RouteParams<'id'>
  searchParams: SearchParams
}) {
  const { id } = await params
  const sp = await searchParams
  const result = one(sp.result)

  const me = await getMe()
  if (!me) redirect('/login')

  const supabase = await createClient()

  const { data: contest } = await supabase
    .from('qz_contests')
    .select('id, setter_id, title, starts_at, ends_at')
    .eq('id', id)
    .maybeSingle()

  if (!contest) return <p className="text-sm">그런 대회가 없습니다.</p>

  const isSetter = contest.setter_id === me.userId
  if (!isSetter) {
    // 화면 표시. 실제 차단은 qz_questions·qz_sources 의 RLS 정책과
    // 서버 액션이 한다 (공고 2.4절).
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold">{contest.title}</h1>
        <p className="rounded border border-black/15 p-3 text-sm dark:border-white/20">
          그 대회의 출제자만 문항을 다룰 수 있습니다.
        </p>
        <Link href={`/contests/${id}`} className="text-sm underline">
          대회 화면으로
        </Link>
      </div>
    )
  }

  const started = new Date(contest.starts_at).getTime() <= Date.now()

  // qz_questions 는 그 대회 출제자만 직접 조회할 수 있다 (db/schema.sql 5절).
  const { data: qs } = await supabase
    .from('qz_questions')
    .select('id, body, choices, correct_choice, approved, criterion, evidence, evidence_source')
    .eq('contest_id', id)
    .order('created_at', { ascending: true })

  const questions = (qs ?? []) as Question[]
  const drafts = questions.filter((q) => !q.approved)
  const approved = questions.filter((q) => q.approved)

  const { data: source } = await supabase
    .from('qz_sources')
    .select('source_text')
    .eq('contest_id', id)
    .maybeSingle()

  const inputCls =
    'w-full rounded border border-black/25 px-2 py-1 dark:border-white/30 dark:bg-neutral-900'

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">{contest.title}</h1>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          시작 {fmt(contest.starts_at)} · 종료 {fmt(contest.ends_at)} ·{' '}
          승인 {approved.length}개 / 초안 {drafts.length}개
        </p>
        <div className="flex flex-wrap gap-3 text-sm">
          <Link href={`/contests/${id}`} className="underline">
            대회 화면
          </Link>
          <Link href={`/contests/${id}/attempts`} className="underline">
            응시 목록
          </Link>
          {!started && (
            <Link href={`/contests/${id}/edit`} className="underline">
              대회 고치기
            </Link>
          )}
        </div>
      </div>

      {result && (
        <p data-testid="result" role="status" className="rounded border border-black/25 p-3 text-sm dark:border-white/30">
          {result}
        </p>
      )}

      {started && (
        <p className="rounded border border-amber-500 p-3 text-sm">
          대회 시작 시각이 지났습니다. 문항·정답·시각을 고칠 수 없고, 문항을 추가·삭제·승인·
          승인 취소할 수도 없습니다 (공고 2.2절 3번). 아래 단추를 눌러도 서버가 막습니다.
        </p>
      )}

      {/* ── 1. 대회 자료 (공고 2.5절 4번) ─────────────────────────────── */}
      <section className="space-y-3">
        <h2 className="font-semibold">대회 자료</h2>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          승인할 때 근거 문장이 이 자료에 그대로 있는지 검사합니다. 문항을 넣기 전에 먼저
          저장하세요.
        </p>
        <form action={saveSource} className="space-y-2">
          <input type="hidden" name="contest_id" value={id} />
          <textarea
            data-testid="source-text"
            name="source_text"
            rows={8}
            maxLength={20000}
            defaultValue={source?.source_text ?? ''}
            className={inputCls}
          />
          <button
            data-testid="source-save"
            type="submit"
            className="rounded bg-neutral-900 px-3 py-1.5 text-white dark:bg-white dark:text-neutral-900"
          >
            자료 저장
          </button>
        </form>
      </section>

      {/* ── 2. 문항 초안 등록 ──────────────────────────────────────────── */}
      <section className="space-y-3">
        <h2 className="font-semibold">문항 넣기</h2>
        <form action={addQuestion} className="space-y-3">
          <input type="hidden" name="contest_id" value={id} />
          <div>
            <label htmlFor="body" className="block text-sm">
              문항 본문
            </label>
            <textarea data-testid="question-body" id="body" name="body" rows={3} className={inputCls} />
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
              defaultValue="1"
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
              판단 기준 (최상급 표현을 쓰면 반드시)
            </label>
            <input data-testid="question-criterion" id="criterion" name="criterion" className={inputCls} />
          </div>
          <div>
            <label htmlFor="evidence" className="block text-sm">
              근거 문장 (자료에서 그대로 따옴)
            </label>
            <textarea data-testid="question-evidence" id="evidence" name="evidence" rows={2} className={inputCls} />
          </div>
          <div>
            <label htmlFor="evidence_source" className="block text-sm">
              근거의 출처
            </label>
            <input
              data-testid="question-evidence-source"
              id="evidence_source"
              name="evidence_source"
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
      </section>

      {/* ── 3. AI 초안 (공고 2.5절 2번) ────────────────────────────────── */}
      <section className="space-y-2">
        <h2 className="font-semibold">AI 초안</h2>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          위 자료를 바탕으로 초안 1개를 만듭니다. 만들어진 것도 초안이므로 승인을 거쳐야
          대회에서 쓰입니다.
        </p>
        <form action={aiDraft}>
          <input type="hidden" name="contest_id" value={id} />
          <button
            data-testid="ai-draft"
            type="submit"
            className="rounded border border-black/25 px-3 py-1.5 dark:border-white/30"
          >
            AI 초안 만들기
          </button>
        </form>
      </section>

      {/* ── 4. 초안 목록 ───────────────────────────────────────────────── */}
      {/* 공고 2.6절 12/04 수정본 5번: 본문 글자와 question-approve 가 같은
          카드 안에 있고, 그 카드에 다른 초안의 본문을 두지 않는다.
          본문은 입력칸의 값이 아니라 글자로 보인다. */}
      <section className="space-y-3">
        <h2 className="font-semibold">승인하지 않은 초안 ({drafts.length}개)</h2>
        {drafts.length === 0 ? (
          <p className="text-sm text-neutral-600 dark:text-neutral-400">초안이 없습니다.</p>
        ) : (
          <ul className="space-y-3">
            {drafts.map((q) => (
              <li key={q.id} className="rounded border border-black/15 p-3 dark:border-white/20">
                <p className="font-medium">{q.body}</p>
                <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-sm">
                  {q.choices.map((c, i) => (
                    <li key={i} className={q.correct_choice === i + 1 ? 'font-semibold' : undefined}>
                      {c}
                      {q.correct_choice === i + 1 ? ' (정답)' : ''}
                    </li>
                  ))}
                </ol>
                <dl className="mt-2 space-y-0.5 text-sm text-neutral-600 dark:text-neutral-400">
                  <div>판단 기준: {q.criterion || '없음'}</div>
                  <div>근거 문장: {q.evidence || '없음'}</div>
                  <div>근거 출처: {q.evidence_source || '없음'}</div>
                </dl>
                <form action={approveQuestion} className="mt-3">
                  <input type="hidden" name="contest_id" value={id} />
                  <input type="hidden" name="question_id" value={q.id} />
                  <button
                    data-testid="question-approve"
                    type="submit"
                    className="rounded bg-neutral-900 px-3 py-1.5 text-sm text-white dark:bg-white dark:text-neutral-900"
                  >
                    승인
                  </button>
                </form>
                <Link
                  href={`/contests/${id}/questions/${q.id}/edit`}
                  className="mt-2 inline-block text-sm underline"
                >
                  이 초안 고치기
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ── 5. 승인한 문항 ─────────────────────────────────────────────── */}
      <section className="space-y-3">
        <h2 className="font-semibold">승인한 문항 ({approved.length}개)</h2>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          응시는 승인한 문항이 5개 이상 20개 이하일 때만 시작할 수 있습니다 (공고 2.2절 3번).
        </p>
        {approved.length === 0 ? (
          <p className="text-sm text-neutral-600 dark:text-neutral-400">승인한 문항이 없습니다.</p>
        ) : (
          <ul className="space-y-3">
            {approved.map((q) => (
              <li key={q.id} className="rounded border border-black/15 p-3 dark:border-white/20">
                <p className="font-medium">{q.body}</p>
                {/* 승인한 문항에는 question-approve 를 두지 않는다 (CLAUDE.md 1절). */}
                <form action={unapproveQuestion} className="mt-2">
                  <input type="hidden" name="contest_id" value={id} />
                  <input type="hidden" name="question_id" value={q.id} />
                  <button
                    data-testid="approval-cancel"
                    type="submit"
                    className="rounded border border-black/25 px-3 py-1.5 text-sm dark:border-white/30"
                  >
                    승인 취소
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
