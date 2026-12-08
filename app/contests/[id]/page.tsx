import Link from 'next/link'
import { notFound } from 'next/navigation'
import { contestStatus } from '@/lib/contest-status'
import { formatKst } from '@/lib/kst'
import { createClient, getDbNow } from '@/lib/supabase/server'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** 대회 화면(DESIGN 5.2절 `/contests/[id]`): 모두에게 보이는 부분 */
export default async function ContestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!UUID.test(id)) notFound()
  const supabase = await createClient()
  const [{ data: contest }, now] = await Promise.all([
    supabase.from('qz_contests').select('id,title,starts_at,ends_at').eq('id', id).maybeSingle(),
    getDbNow(),
  ])
  if (!contest) notFound()
  return (
    <>
      <h1>{contest.title}</h1>
      <p>
        {formatKst(contest.starts_at)} ~ {formatKst(contest.ends_at)} (한국 시각) · {contestStatus(contest, now)}
      </p>
      <p>
        <Link data-testid="leaderboard-link" href={`/contests/${id}/leaderboard`}>
          순위표
        </Link>
      </p>
    </>
  )
}
