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
