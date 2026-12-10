'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { blockedMessage } from '@/lib/errors'
import { draftQuestion } from '@/lib/ai'

const back = (id: string, msg: string) =>
  `/contests/${id}/manage?result=${encodeURIComponent(msg)}`

/** 서버에서 신원과 소유·시각을 다시 확인한다. */
async function requireSetter(contestId: string) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: contest } = await supabase
    .from('qz_contests')
    .select('id, setter_id, starts_at')
    .eq('id', contestId)
    .maybeSingle()

  if (!contest) redirect(back(contestId, '막힘: 그런 대회가 없습니다'))
  if (contest.setter_id !== user.id) {
    redirect(back(contestId, '막힘: 그 대회의 출제자만 할 수 있습니다'))
  }
  // 서버 시각 기준. 클라이언트가 보낸 시각은 보지 않는다.
  const started = new Date(contest.starts_at).getTime() <= Date.now()
  return { supabase, user, contest, started }
}

/** 대회 자료 저장 (source-text / source-save) — 공고 2.5절 4번. */
export async function saveSource(formData: FormData) {
  const contestId = String(formData.get('contest_id') ?? '')
  const text = String(formData.get('source_text') ?? '')

  if (text.length > 20000) redirect(back(contestId, '막힘: 자료는 20000자 이하여야 합니다'))

  const { supabase, started } = await requireSetter(contestId)
  if (started) redirect(back(contestId, '막힘: 대회 시작 시각이 지나 자료를 고칠 수 없습니다'))

  const { error } = await supabase
    .from('qz_sources')
    .upsert({ contest_id: contestId, source_text: text, updated_at: new Date().toISOString() })

  if (error) redirect(back(contestId, blockedMessage(error)))
  redirect(back(contestId, '제출: 자료를 저장했습니다'))
}

/** 문항 초안 등록 (question-* / question-save) — 공고 2.2절 1번, 2.5절 2번. */
export async function addQuestion(formData: FormData) {
  const contestId = String(formData.get('contest_id') ?? '')
  const body = String(formData.get('body') ?? '').trim()
  const choices = [1, 2, 3, 4].map((i) => String(formData.get(`choice_${i}`) ?? '').trim())
  const correct = Number(formData.get('correct_choice') ?? 0)
  const criterion = String(formData.get('criterion') ?? '').trim()
  const evidence = String(formData.get('evidence') ?? '').trim()
  const evidenceSource = String(formData.get('evidence_source') ?? '').trim()

  if (body.length < 1 || body.length > 2000) {
    redirect(back(contestId, '막힘: 문항 본문은 1~2000자여야 합니다'))
  }
  if (choices.some((c) => c.length === 0)) {
    redirect(back(contestId, '막힘: 선택지 4개를 모두 넣으세요'))
  }
  if (!Number.isInteger(correct) || correct < 1 || correct > 4) {
    redirect(back(contestId, '막힘: 정답은 1~4 중 하나여야 합니다'))
  }

  const { supabase, started } = await requireSetter(contestId)
  if (started) redirect(back(contestId, '막힘: 대회 시작 시각이 지나 문항을 추가할 수 없습니다'))

  // approved 는 보내지 않는다 — 기본값 false 로 들어가 초안으로 시작한다
  // (공고 2.2절 2번). RLS 정책도 approved = false 만 허용한다.
  const { error } = await supabase.from('qz_questions').insert({
    contest_id: contestId,
    body,
    choices,
    correct_choice: correct,
    criterion: criterion || null,
    evidence: evidence || null,
    evidence_source: evidenceSource || null,
  })

  if (error) redirect(back(contestId, blockedMessage(error)))
  redirect(back(contestId, '제출: 초안을 등록했습니다'))
}

/** 초안 승인 (question-approve) — 네 조건은 DB 함수가 따진다 (공고 2.5절 3번). */
export async function approveQuestion(formData: FormData) {
  const contestId = String(formData.get('contest_id') ?? '')
  const questionId = String(formData.get('question_id') ?? '')

  const { supabase } = await requireSetter(contestId)
  const { error } = await supabase.rpc('qz_approve_question', { p_question_id: questionId })

  if (error) redirect(back(contestId, blockedMessage(error)))
  redirect(back(contestId, '제출: 문항을 승인했습니다'))
}

/** 승인 취소. question-approve 를 쓰지 않고 다른 표지를 쓴다 (CLAUDE.md 1절). */
export async function unapproveQuestion(formData: FormData) {
  const contestId = String(formData.get('contest_id') ?? '')
  const questionId = String(formData.get('question_id') ?? '')

  const { supabase } = await requireSetter(contestId)
  const { error } = await supabase.rpc('qz_unapprove_question', { p_question_id: questionId })

  if (error) redirect(back(contestId, blockedMessage(error)))
  redirect(back(contestId, '제출: 승인을 취소했습니다'))
}

/** AI 초안 (ai-draft) — 실패하면 result 가 「실패」로 시작한다 (공고 2.5절 2번). */
export async function aiDraft(formData: FormData) {
  const contestId = String(formData.get('contest_id') ?? '')

  const { supabase, started } = await requireSetter(contestId)
  if (started) redirect(back(contestId, '막힘: 대회 시작 시각이 지나 문항을 추가할 수 없습니다'))

  const { data: source } = await supabase
    .from('qz_sources')
    .select('source_text')
    .eq('contest_id', contestId)
    .maybeSingle()

  let draft
  try {
    // 오픈라우터 호출은 서버에서만 한다 (공고 2.7.1항).
    draft = await draftQuestion(source?.source_text ?? '')
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    redirect(back(contestId, `실패: AI 초안을 만들지 못했습니다 — ${msg}`))
  }

  const { error } = await supabase.from('qz_questions').insert({
    contest_id: contestId,
    body: draft.body,
    choices: draft.choices,
    correct_choice: draft.correct_choice,
    criterion: draft.criterion || null,
    evidence: draft.evidence || null,
    evidence_source: draft.evidence_source || null,
  })

  if (error) redirect(back(contestId, blockedMessage(error)))
  redirect(back(contestId, '제출: AI 초안을 등록했습니다'))
}
