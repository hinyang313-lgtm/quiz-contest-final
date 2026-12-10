'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { blockedMessage } from '@/lib/errors'

/** 새 응시 시작 (start-attempt). 모든 조건은 qz_start_attempt 가 따진다. */
export async function startAttempt(formData: FormData) {
  const contestId = String(formData.get('contest_id') ?? '')
  const supabase = await createClient()

  const { error } = await supabase.rpc('qz_start_attempt', { p_contest_id: contestId })
  if (error) {
    redirect(`/contests/${contestId}?result=${encodeURIComponent(blockedMessage(error))}`)
  }
  redirect(`/contests/${contestId}/attempt`)
}

/**
 * 답안 제출 (submit-answers).
 *
 * 점수와 지각 판정은 모두 qz_submit_answers 가 서버 시각으로 한다.
 * 클라이언트가 보낸 점수·경과 시간·started_at 은 쓰지 않는다 (CLAUDE.md 4절).
 * 제한 시간이 지난 뒤 낸 답안도 접수하고 「지각」으로 기록한다
 * (공고 2.2절 5번 12/04 수정본).
 */
export async function submitAnswers(formData: FormData) {
  const contestId = String(formData.get('contest_id') ?? '')
  const attemptId = String(formData.get('attempt_id') ?? '')
  const back = (msg: string) =>
    `/contests/${contestId}/attempt?result=${encodeURIComponent(msg)}`

  const questionIds: string[] = []
  const displayChoices: number[] = []

  for (const [key, value] of formData.entries()) {
    if (!key.startsWith('q_')) continue
    const qid = key.slice(2)
    const choice = Number(value)
    // 고르지 않은 문항은 보내지 않는다. DB 함수가 틀린 것으로 처리한다.
    if (!Number.isInteger(choice) || choice < 1 || choice > 4) continue
    questionIds.push(qid)
    displayChoices.push(choice)
  }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('qz_submit_answers', {
    p_attempt_id: attemptId,
    p_question_ids: questionIds,
    p_display_choices: displayChoices,
  })

  if (error) redirect(back(blockedMessage(error)))

  const row = Array.isArray(data) ? data[0] : data
  const late = Boolean(row?.late)
  const score = Number(row?.score ?? 0)
  const elapsed = Number(row?.elapsed ?? 0)

  // 공고 2.6절: result 는 첫 낱말로 구분한다 — 제출 / 지각.
  const msg = late
    ? `지각: 제한 시간이 지나 0점으로 접수했습니다 (${elapsed}초 걸림)`
    : `제출: ${score}점 (${elapsed}초 걸림)`

  redirect(`/contests/${contestId}/my-answers?result=${encodeURIComponent(msg)}`)
}

/** 화면 이탈 기록 (leave-count). 막지 않고 세기만 한다 (공고 2.2절 7번). */
export async function recordLeave(attemptId: string): Promise<number | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('qz_record_leave', { p_attempt_id: attemptId })
  if (error) return null
  return typeof data === 'number' ? data : null
}
