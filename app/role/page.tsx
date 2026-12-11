import { redirect } from 'next/navigation'
import { getMe } from '@/lib/session'
import { one, safeInternalPath, type SearchParams } from '@/lib/route-types'
import { chooseRole } from './actions'

export default async function RolePage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams
  // 공고 3.1.1항: 외부 주소를 넣어 이 앱을 리디렉트 중계로 쓰는 것을 막는다.
  const next = safeInternalPath(one(sp.next))
  const error = one(sp.error)

  const me = await getMe()
  if (!me) redirect('/login')
  // 이미 역할이 있으면 고르는 화면을 보여주지 않는다 (바꿀 수 없으므로).
  if (me.role) redirect(next)

  const suggested = (me.email ?? '').split('@')[0].slice(0, 20) || '참가자'

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold">역할 정하기</h1>
      <p className="text-sm text-neutral-600 dark:text-neutral-400">
        한 번 정한 역할은 바꿀 수 없습니다. 출제자는 대회를 열고 문항을 만들며, 응시자는
        대회에 응시합니다. 출제자는 자기가 만든 대회에 응시할 수 없습니다.
      </p>

      {error && (
        <p role="alert" className="rounded border border-red-500 p-3 text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}

      <form action={chooseRole} className="max-w-sm space-y-4">
        <input type="hidden" name="next" value={next} />
        <div>
          <label htmlFor="display_name" className="block text-sm">
            순위표에 보일 이름 (1~20자)
          </label>
          <input
            id="display_name"
            name="display_name"
            defaultValue={suggested}
            maxLength={20}
            className="w-full rounded border border-black/25 px-2 py-1 dark:border-white/30 dark:bg-neutral-900"
          />
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm">역할</legend>
          <label className="flex items-center gap-2">
            <input type="radio" name="role" value="player" defaultChecked />
            응시자
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="role" value="setter" />
            출제자
          </label>
        </fieldset>
        <button
          type="submit"
          className="rounded bg-neutral-900 px-3 py-1.5 text-white dark:bg-white dark:text-neutral-900"
        >
          정하기
        </button>
      </form>
    </div>
  )
}
