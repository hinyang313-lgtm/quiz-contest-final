import { redirect } from 'next/navigation'
import { getMe } from '@/lib/session'
import { one, safeResult, type SearchParams } from '@/lib/route-types'
import { createContest } from '../actions'
import { ContestFields } from '../_form'

export default async function NewContestPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams
  // 공고 2.6절: result 는 앱이 판정한 결과만 보인다. 주소줄로 임의의
  // 글을 넣어 「제출: …」처럼 보이게 하는 것을 막는다.
  const result = safeResult(one(sp.result))

  const me = await getMe()
  if (!me) redirect('/login')

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold">대회 개최</h1>

      {result && (
        <p data-testid="result" role="alert" className="rounded border border-red-500 p-3 text-sm">
          {result}
        </p>
      )}

      {me.role !== 'setter' ? (
        // 화면 표시. 실제 차단은 서버 액션과 qz_contests insert 정책이 한다
        // (공고 2.4절 — 숨기는 것만으로는 부족하다).
        <p className="rounded border border-black/15 p-3 text-sm dark:border-white/20">
          출제자만 대회를 개최할 수 있습니다.
        </p>
      ) : (
        <form action={createContest}>
          <ContestFields submitLabel="대회 저장" />
        </form>
      )}
    </div>
  )
}
