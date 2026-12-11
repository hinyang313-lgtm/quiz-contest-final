import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getMe } from '@/lib/session'
import { one, safeResult, type RouteParams, type SearchParams } from '@/lib/route-types'
import { updateContest } from '../../actions'
import { ContestFields } from '../../_form'

/** 한국 시각의 datetime-local 값으로 바꾼다. */
function toLocalInput(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 9 * 60 * 60 * 1000)
  return d.toISOString().slice(0, 16)
}

export default async function EditContestPage({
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
    .from('qz_contests')
    .select('id, setter_id, title, starts_at, ends_at')
    .eq('id', id)
    .maybeSingle()

  if (!contest) {
    return <p className="text-sm">그런 대회가 없습니다.</p>
  }

  const isSetter = contest.setter_id === me.userId
  const started = new Date(contest.starts_at).getTime() <= Date.now()

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold">대회 고치기</h1>

      {result && (
        <p data-testid="result" role="alert" className="rounded border border-red-500 p-3 text-sm">
          {result}
        </p>
      )}

      {!isSetter || started ? (
        <p className="rounded border border-black/15 p-3 text-sm dark:border-white/20">
          {!isSetter
            ? '그 대회의 출제자만 고칠 수 있습니다.'
            : '대회 시작 시각이 지나 제목·시작 시각·종료 시각을 고칠 수 없습니다 (공고 2.2절 3번).'}
        </p>
      ) : (
        <form action={updateContest}>
          <input type="hidden" name="contest_id" value={contest.id} />
          <ContestFields
            title={contest.title}
            startsLocal={toLocalInput(contest.starts_at)}
            endsLocal={toLocalInput(contest.ends_at)}
            submitLabel="대회 저장"
          />
        </form>
      )}
    </div>
  )
}
