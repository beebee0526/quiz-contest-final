'use server'

import { redirect } from 'next/navigation'
import { toBlocked, type ActionResult } from '@/lib/db-errors'
import { createClient } from '@/lib/supabase/server'

/**
 * 응시 시작(DESIGN 5.2절 응시자 표). 이미 응시했으면(두 번 누름 포함) 같은 응시 화면으로 간다(R-15, R-18).
 * 그 밖의 막힘은 「막힘: …」으로 돌려준다.
 */
export async function startAttempt(contestId: string): Promise<ActionResult> {
  const supabase = await createClient()
  const { error } = await supabase.rpc('qz_start_attempt', { p_contest_id: contestId })
  if (error && !(error.code === 'P0001' && error.message === 'QZ_ALREADY_ATTEMPTED')) {
    console.error('startAttempt', error.code, error.message)
    return { result: toBlocked(error) }
  }
  redirect(`/contests/${contestId}/attempt`)
}

/** 답안 제출(DESIGN 4.5절 qz_submit_attempt). answers는 {"화면 순번": 화면 선택지 번호}다. */
export async function submitAnswers(contestId: string, answers: Record<string, number>): Promise<ActionResult> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('qz_submit_attempt', { p_contest_id: contestId, p_answers: answers })
  if (error) {
    console.error('submitAnswers', error.code, error.message)
    return { result: toBlocked(error) }
  }
  const r = data as { score: number; is_late: boolean }
  if (r.is_late) return { ok: true, result: '지각: 제한 시간이 지나 0점으로 기록했습니다' }
  return { ok: true, result: `제출: ${r.score}점` }
}

/** 화면 이탈 한 번 기록(R-28). 새 횟수를 돌려준다. 막히면 횟수 없이 돌려준다. */
export async function recordLeave(contestId: string): Promise<{ count?: number }> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('qz_record_leave', { p_contest_id: contestId })
  if (error) {
    console.error('recordLeave', error.code, error.message)
    return {}
  }
  return { count: Number(data) }
}
