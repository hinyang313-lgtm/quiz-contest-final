'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { blockedMessage } from '@/lib/errors'
import { localInputToIso } from '@/lib/time'

const SIX_MIN = 6 * 60 * 1000
const ONE_DAY = 24 * 60 * 60 * 1000
// 트리거와 같은 여유. 공고 2.2절 3번은 「지금 이후로 정할 수 있어야 함」이라는
// 능력 요건이므로 현재 분을 넣는 것은 통과해야 한다.
const GRACE_MS = 2 * 60 * 1000

type Parsed = { title: string; startsIso: string; endsIso: string } | { error: string }

/**
 * 입력 검증은 서버에서 한다. 클라이언트가 보낸 시각 문자열은 믿지 않고
 * 여기서 다시 따진다. 그리고 DB 트리거가 한 번 더 막는다
 * (db/schema.sql 7.8절, CLAUDE.md 4절 「가능하면 둘 다」).
 */
function parseForm(formData: FormData): Parsed {
  const title = String(formData.get('title') ?? '').trim()
  const startsRaw = String(formData.get('starts_at') ?? '')
  const endsRaw = String(formData.get('ends_at') ?? '')

  if (title.length < 1 || title.length > 100) return { error: '제목은 1~100자여야 합니다' }

  const startsIso = localInputToIso(startsRaw)
  const endsIso = localInputToIso(endsRaw)
  if (!startsIso || !endsIso) return { error: '시작 시각과 종료 시각을 모두 넣으세요' }

  const s = new Date(startsIso).getTime()
  const e = new Date(endsIso).getTime()
  const dur = e - s

  if (dur < SIX_MIN) return { error: '대회 길이는 6분 이상이어야 합니다' }
  if (dur > ONE_DAY) return { error: '대회 길이는 24시간 이하여야 합니다' }
  // 서버 시각 기준. 클라이언트가 보낸 "지금"은 쓰지 않는다.
  if (s < Date.now() - GRACE_MS) return { error: '시작 시각을 과거로 둘 수 없습니다' }

  return { title, startsIso, endsIso }
}

export async function createContest(formData: FormData) {
  const parsed = parseForm(formData)
  if ('error' in parsed) {
    redirect('/contests/new?result=' + encodeURIComponent('막힘: ' + parsed.error))
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // 출제자만 대회를 개최할 수 있다 (공고 2.2절 1번). 서버에서 역할을 다시 본다.
  const { data: profile } = await supabase
    .from('qz_profiles')
    .select('role')
    .eq('user_id', user.id)
    .maybeSingle()
  if (profile?.role !== 'setter') {
    redirect('/contests/new?result=' + encodeURIComponent('막힘: 출제자만 대회를 개최할 수 있습니다'))
  }

  // setter_id 는 세션에서 가져온다. 클라이언트가 보낸 값을 쓰지 않는다.
  const { data, error } = await supabase
    .from('qz_contests')
    .insert({
      setter_id: user.id,
      title: parsed.title,
      starts_at: parsed.startsIso,
      ends_at: parsed.endsIso,
    })
    .select('id')
    .single()

  if (error || !data) {
    redirect('/contests/new?result=' + encodeURIComponent(blockedMessage(error)))
  }
  redirect(`/contests/${data.id}`)
}

export async function updateContest(formData: FormData) {
  const contestId = String(formData.get('contest_id') ?? '')
  const back = `/contests/${contestId}/edit`
  const parsed = parseForm(formData)
  if ('error' in parsed) {
    redirect(back + '?result=' + encodeURIComponent('막힘: ' + parsed.error))
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // 시작 시각이 지나면 고칠 수 없다 (공고 2.2절 3번). 서버에서 서버 시각으로
  // 확인하고, RLS 정책(now() < starts_at)과 트리거가 다시 막는다.
  const { data: contest } = await supabase
    .from('qz_contests')
    .select('setter_id, starts_at')
    .eq('id', contestId)
    .maybeSingle()

  if (!contest) redirect(back + '?result=' + encodeURIComponent('막힘: 그런 대회가 없습니다'))
  if (contest.setter_id !== user.id) {
    redirect(back + '?result=' + encodeURIComponent('막힘: 그 대회의 출제자만 고칠 수 있습니다'))
  }

  // 시작 시각이 지나면 트리거와 정책이 막는데, 그때 오류가 아니라 0행으로
  // 돌아오는 경로가 있다. 바뀐 행을 세어 아무것도 안 바뀌면 「막힘」으로 알린다.
  const { data: changed, error } = await supabase
    .from('qz_contests')
    .update({ title: parsed.title, starts_at: parsed.startsIso, ends_at: parsed.endsIso })
    .eq('id', contestId)
    .select('id')

  if (error) redirect(back + '?result=' + encodeURIComponent(blockedMessage(error)))
  if (!changed || changed.length === 0) {
    redirect(back + '?result=' + encodeURIComponent('막힘: 대회 시작 시각이 지나 고칠 수 없습니다'))
  }
  redirect(`/contests/${contestId}?result=` + encodeURIComponent('제출: 대회를 고쳤습니다'))
}
