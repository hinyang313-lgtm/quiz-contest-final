'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { blockedMessage } from '@/lib/errors'

/** 초안 수정 (공고 2.2절 1번). 승인된 문항과 시작한 대회는 서버가 막는다. */
export async function updateQuestion(formData: FormData) {
  const contestId = String(formData.get('contest_id') ?? '')
  const questionId = String(formData.get('question_id') ?? '')
  const back = (msg: string) =>
    `/contests/${contestId}/questions/${questionId}/edit?result=${encodeURIComponent(msg)}`

  const body = String(formData.get('body') ?? '').trim()
  const choices = [1, 2, 3, 4].map((i) => String(formData.get(`choice_${i}`) ?? '').trim())
  const correct = Number(formData.get('correct_choice') ?? 0)
  const criterion = String(formData.get('criterion') ?? '').trim()
  const evidence = String(formData.get('evidence') ?? '').trim()
  const evidenceSource = String(formData.get('evidence_source') ?? '').trim()

  if (body.length < 1 || body.length > 2000) redirect(back('막힘: 문항 본문은 1~2000자여야 합니다'))
  if (choices.some((c) => c.length === 0)) redirect(back('막힘: 선택지 4개를 모두 넣으세요'))
  if (!Number.isInteger(correct) || correct < 1 || correct > 4) {
    redirect(back('막힘: 정답은 1~4 중 하나여야 합니다'))
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: contest } = await supabase
    .from('qz_contests')
    .select('setter_id, starts_at')
    .eq('id', contestId)
    .maybeSingle()
  if (!contest) redirect(back('막힘: 그런 대회가 없습니다'))
  if (contest.setter_id !== user.id) redirect(back('막힘: 그 대회의 출제자만 고칠 수 있습니다'))
  // 서버 시각 기준
  if (new Date(contest.starts_at).getTime() <= Date.now()) {
    redirect(back('막힘: 대회 시작 시각이 지나 문항을 고칠 수 없습니다'))
  }

  // approved 는 건드리지 않는다. RLS 정책이 approved = false 인 행만 허용하고,
  // 트리거가 시작 뒤 변경을 막는다.
  // RLS 정책이 approved = false 인 행만 허용하므로, 폼을 열어 둔 사이에 그
  // 문항이 승인되면 이 UPDATE 는 오류가 아니라 **0행**으로 돌아온다. .select()
  // 로 바뀐 행을 받아 세지 않으면 아무것도 안 바뀌었는데 「제출」로 알리게 된다.
  // 공고 2.6절은 금지된 동작을 「막힘」으로 시작하라고 한다.
  const { data: changed, error } = await supabase
    .from('qz_questions')
    .update({
      body,
      choices,
      correct_choice: correct,
      criterion: criterion || null,
      evidence: evidence || null,
      evidence_source: evidenceSource || null,
    })
    .eq('id', questionId)
    .eq('contest_id', contestId)
    .select('id')

  if (error) redirect(back(blockedMessage(error)))
  if (!changed || changed.length === 0) {
    redirect(back('막힘: 승인된 문항이거나 시작 시각이 지나 고칠 수 없습니다'))
  }
  redirect(`/contests/${contestId}?result=${encodeURIComponent('제출: 초안을 고쳤습니다')}`)
}
