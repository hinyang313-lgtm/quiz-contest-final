import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getMe } from '@/lib/session'
import type { RouteParams } from '@/lib/route-types'
import { fmt } from '@/lib/time'

type Row = {
  attempt_id: string
  name: string
  started_at: string
  submitted_at: string | null
  score: number | null
  late: boolean
  leave_count: number
}

// 출제자용 응시 목록 (공고 2.2절 8번). 이탈이 많은 응시자를 따로 확인할 수
// 있어야 하므로 이름과 leave-count 를 보여준다. 이메일과 답안 내용은
// qz_contest_attempts 의 반환 타입에 없다.
export default async function AttemptsPage({ params }: { params: RouteParams<'id'> }) {
  const { id } = await params

  const me = await getMe()
  if (!me) redirect('/login')

  const supabase = await createClient()

  const { data: contest } = await supabase
    .from('qz_contests')
    .select('title, setter_id')
    .eq('id', id)
    .maybeSingle()

  if (!contest) return <p className="text-sm">그런 대회가 없습니다.</p>

  if (contest.setter_id !== me.userId) {
    // 화면 표시. 실제 차단은 qz_contest_attempts 안의
    // exists(setter_id = auth.uid()) 가 한다.
    return (
      <p className="rounded border border-black/15 p-3 text-sm dark:border-white/20">
        그 대회의 출제자만 응시 목록을 볼 수 있습니다.
      </p>
    )
  }

  const { data } = await supabase.rpc('qz_contest_attempts', { p_contest_id: id })
  const rows = (data ?? []) as Row[]

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold">{contest.title} — 응시 목록</h1>

      {rows.length === 0 ? (
        <p className="text-sm">아직 응시가 없습니다.</p>
      ) : (
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-black/15 dark:border-white/20">
              <th className="py-2 pr-3">이름</th>
              <th className="py-2 pr-3">시작</th>
              <th className="py-2 pr-3">제출</th>
              <th className="py-2 pr-3">점수</th>
              <th className="py-2">이탈</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.attempt_id} className="border-b border-black/10 dark:border-white/10">
                <td className="py-2 pr-3">{row.name}</td>
                <td className="py-2 pr-3">{fmt(row.started_at)}</td>
                <td className="py-2 pr-3">
                  {row.submitted_at ? fmt(row.submitted_at) : '미제출'}
                  {row.late ? ' (지각)' : ''}
                </td>
                <td className="py-2 pr-3">{row.score ?? '-'}</td>
                <td className="py-2">
                  <span data-testid="leave-count">{row.leave_count}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <Link href={`/contests/${id}/manage`} className="text-sm underline">
        문항 화면으로
      </Link>
    </div>
  )
}
