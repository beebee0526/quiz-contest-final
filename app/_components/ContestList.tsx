import Link from 'next/link'
import { contestStatus } from '@/lib/contest-status'
import { formatKst } from '@/lib/kst'
import { createClient, getDbNow } from '@/lib/supabase/server'

type Row = { id: string; title: string; starts_at: string; ends_at: string }

/** 대회 목록(DESIGN 5.2절 `/`). 모든 상태, 개수 제한 없음(T-04), 시작 시각 늦은 순. */
export async function ContestList() {
  const supabase = await createClient()
  const [{ data, error }, now] = await Promise.all([
    supabase.from('qz_contests').select('id,title,starts_at,ends_at').order('starts_at', { ascending: false }),
    getDbNow(),
  ])
  if (error) console.error('ContestList', error.code, error.message)
  const rows = (data ?? []) as Row[]
  return (
    <section>
      <h2>대회 목록</h2>
      {rows.length === 0 ? (
        <p>아직 대회가 없습니다</p>
      ) : (
        <ul className="contest-list">
          {rows.map((c) => (
            <li key={c.id}>
              <Link data-testid="contest-link" href={`/contests/${c.id}`}>
                {c.title}
              </Link>{' '}
              · {formatKst(c.starts_at)} ~ {formatKst(c.ends_at)} (한국 시각) · {contestStatus(c, now)}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
