import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import type { RouteParams } from '@/lib/route-types'

type Row = { rank: number; name: string; score: number; elapsed: number }

export default async function LeaderboardPage({ params }: { params: RouteParams<'id'> }) {
  const { id } = await params
  const supabase = await createClient()

  const { data: contest } = await supabase
    .from('qz_contest_public')
    .select('title')
    .eq('id', id)
    .maybeSingle()

  /* 순위표는 qz_leaderboard 뷰에서 읽는다 (공고 2.2절 9번).
     - 뷰에 이메일 열이 없다
     - 제한 시간 안에 제출한 응시만 들어 있다 (지각·미제출 제외)
     - 동점·동시간은 같은 순위이고 다음 순위는 인원만큼 건너뛴다 (rank())
     로그인하지 않은 외부인도 볼 수 있다 (공고 2.3절). */
  const { data } = await supabase
    .from('qz_leaderboard')
    .select('rank, name, score, elapsed')
    .eq('contest_id', id)
    .order('rank', { ascending: true })
    .order('name', { ascending: true })

  const rows = (data ?? []) as Row[]

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold">{contest?.title ?? '순위표'} — 순위표</h1>
      <p className="text-sm text-neutral-600 dark:text-neutral-400">
        제한 시간 안에 제출한 응시만 보입니다. 지각 제출과 미제출은 빠집니다.
      </p>

      {rows.length === 0 ? (
        <p className="text-sm">아직 순위에 오른 응시가 없습니다.</p>
      ) : (
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-black/15 dark:border-white/20">
              <th className="py-2 pr-3">순위</th>
              <th className="py-2 pr-3">이름</th>
              <th className="py-2 pr-3">점수</th>
              <th className="py-2">걸린 시간(초)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              // rank·score·elapsed 에는 숫자만 넣는다 (CLAUDE.md 1절).
              <tr
                key={`${row.rank}-${row.name}-${i}`}
                data-testid="leaderboard-row"
                className="border-b border-black/10 dark:border-white/10"
              >
                <td className="py-2 pr-3">
                  <span data-testid="rank">{row.rank}</span>
                </td>
                <td className="py-2 pr-3">
                  <span data-testid="name">{row.name}</span>
                </td>
                <td className="py-2 pr-3">
                  <span data-testid="score">{row.score}</span>
                </td>
                <td className="py-2">
                  <span data-testid="elapsed">{row.elapsed}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <Link href={`/contests/${id}`} className="text-sm underline">
        대회 화면으로
      </Link>
    </div>
  )
}
