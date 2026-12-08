import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ResultLine } from '@/app/_components/ResultLine'
import { getContestView } from '@/lib/contest-view'
import { toBlocked } from '@/lib/db-errors'
import { createClient } from '@/lib/supabase/server'

type Row = {
  display_name: string
  started_at: string
  submitted_at: string | null
  score: number | null
  is_late: boolean | null
  leave_count: number
}

const TIME = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })

/**
 * 응시 목록(DESIGN 5.2절). 데이터는 qz_contest_attempts(그 대회 출제자만, R-29).
 * 이메일·사용자 ID·개별 답안은 없다(C-08). leave-count에는 숫자만 둔다.
 */
export default async function AttemptsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const view = await getContestView(id)
  if (!view) notFound()
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('qz_contest_attempts', { p_contest_id: id })
  const back = (
    <p>
      <Link href={`/contests/${id}`}>대회 화면으로</Link>
    </p>
  )
  if (error) {
    console.error('qz_contest_attempts', error.code, error.message)
    return (
      <>
        <h1>{view.contest.title}: 응시 목록</h1>
        <ResultLine text={toBlocked(error)} />
        {back}
      </>
    )
  }
  const rows = (data as Row[] | null) ?? []
  return (
    <>
      <h1>{view.contest.title}: 응시 목록</h1>
      {rows.length === 0 ? (
        <p>아직 응시가 없습니다</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>이름</th>
              <th>시작(한국 시각)</th>
              <th>제출(한국 시각)</th>
              <th>점수</th>
              <th>지각</th>
              <th>화면 이탈(번)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td>{r.display_name}</td>
                <td>{TIME.format(new Date(r.started_at))}</td>
                <td>{r.submitted_at ? TIME.format(new Date(r.submitted_at)) : '아직 내지 않음'}</td>
                <td>{r.score ?? '-'}</td>
                <td>{r.is_late === null ? '-' : r.is_late ? '예' : '아니오'}</td>
                <td data-testid="leave-count">{r.leave_count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {back}
    </>
  )
}
