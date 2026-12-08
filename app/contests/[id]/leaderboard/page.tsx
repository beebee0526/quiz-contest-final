import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getContestView } from '@/lib/contest-view'
import { createClient } from '@/lib/supabase/server'

type Row = { rank: number; name: string; score: number; elapsed: number }

/**
 * 순위표(DESIGN 5.2절). 데이터는 qz_leaderboard(로그인을 보지 않음, R-39).
 * rank·score·elapsed 칸에는 숫자만 두고, 단위는 머리글에만 쓴다.
 */
export default async function LeaderboardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const view = await getContestView(id)
  if (!view) notFound()
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('qz_leaderboard', { p_contest_id: id })
  if (error) console.error('qz_leaderboard', error.code, error.message)
  const rows = (data as Row[] | null) ?? []
  return (
    <>
      <h1>{view.contest.title}: 순위표</h1>
      <p className="hint">점수가 높은 순, 같으면 풀이 시간이 짧은 순입니다. 지각 제출과 미제출은 넣지 않습니다.</p>
      {rows.length === 0 ? (
        <p>아직 순위가 없습니다</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>순위</th>
              <th>이름</th>
              <th>점수</th>
              <th>풀이 시간(초)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} data-testid="leaderboard-row">
                <td data-testid="rank">{r.rank}</td>
                <td data-testid="name">{r.name}</td>
                <td data-testid="score">{r.score}</td>
                <td data-testid="elapsed">{r.elapsed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p>
        <Link href={`/contests/${id}`}>대회 화면으로</Link>
      </p>
    </>
  )
}
