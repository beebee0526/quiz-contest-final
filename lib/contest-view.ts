import 'server-only'
import { cache } from 'react'
import { contestStatus, type ContestStatus } from '@/lib/contest-status'
import { createClient, getDbNow, getMyProfile, getSessionUser, type Profile } from '@/lib/supabase/server'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type Contest = { id: string; title: string; starts_at: string; ends_at: string }

export type ContestView = {
  contest: Contest
  /** DB 시각(qz_server_now) */
  now: Date
  status: ContestStatus
  /** 시작했는지(DB 시각 기준) */
  started: boolean
  profile: Profile | null
  /** 내가 이 대회의 출제자인지 */
  isOwner: boolean
  /** 내 응시 행(응시자만). 없으면 null */
  attempt: MyAttempt | null
}

/** 대회 화면이 내 응시에서 쓰는 열. 제출했는지만 본다 */
export type MyAttempt = { submitted_at: string | null }

/** 대회 화면에 필요한 값을 한 번에 읽는다. 대회가 없으면 null. */
export const getContestView = cache(async (id: string): Promise<ContestView | null> => {
  if (!UUID.test(id)) return null
  const supabase = await createClient()
  const [user, profile, now] = await Promise.all([getSessionUser(), getMyProfile(), getDbNow()])
  // setter_id는 로그인한 사용자만 읽을 수 있다(열 권한)
  const cols = user ? 'id,title,starts_at,ends_at,setter_id' : 'id,title,starts_at,ends_at'
  const { data, error } = await supabase.from('qz_contests').select(cols).eq('id', id).maybeSingle()
  if (error) console.error('getContestView', error.code, error.message)
  if (!data) return null
  const row = data as unknown as Contest & { setter_id?: string }
  const contest: Contest = { id: row.id, title: row.title, starts_at: row.starts_at, ends_at: row.ends_at }
  const status = contestStatus(contest, now)

  let attempt: MyAttempt | null = null
  if (profile?.role === 'player') {
    // 화면이 쓰는 열만 읽는다(DESIGN 4장, REVIEW-1). 자기 행만 보이는 것은 RLS가 막는다
    const r = await supabase.from('qz_attempts').select('submitted_at').eq('contest_id', id).maybeSingle()
    if (r.error) console.error('getContestView attempt', r.error.code, r.error.message)
    attempt = (r.data as MyAttempt | null) ?? null
  }
  return {
    contest,
    now,
    status,
    started: status !== '시작 전',
    profile,
    isOwner: !!user && row.setter_id === user.id,
    attempt,
  }
})
