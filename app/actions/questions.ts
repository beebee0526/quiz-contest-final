'use server'

import { revalidatePath } from 'next/cache'
import { toBlocked, type ActionResult } from '@/lib/db-errors'
import { createClient } from '@/lib/supabase/server'

/** 출제자 화면을 다시 그린다. */
function refresh() {
  revalidatePath('/contests/[id]', 'page')
}

function blocked(where: string, error: { code?: string; message?: string } | null): ActionResult {
  console.error(where, error?.code, error?.message)
  return { result: toBlocked(error) }
}

const NOT_FOUND = { result: '막힘: 권한이 없습니다' }

/** 자료 저장(대회마다 하나, upsert). 남의 대회면 RLS가 막는다. */
export async function saveSource(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await createClient()
  const { error } = await supabase
    .from('qz_contest_sources')
    .upsert({ contest_id: String(form.get('contest_id') ?? ''), body: String(form.get('body') ?? '') }, { onConflict: 'contest_id' })
  if (error) return blocked('saveSource', error)
  refresh()
  return { ok: true, result: '완료: 자료를 저장했습니다' }
}

/** 문항 저장. question_id가 있으면 그 초안을 고치고, 없으면 새 초안을 넣는다. 규칙 검사는 DB가 한다. */
export async function saveQuestion(_prev: ActionResult, form: FormData): Promise<ActionResult & { id?: string }> {
  const text = (k: string) => String(form.get(k) ?? '')
  const fields = {
    body: text('body'),
    choices: [1, 2, 3, 4].map((i) => text(`choice_${i}`)),
    correct_choice: Number(text('correct_choice')),
    criterion: text('criterion'),
    evidence: text('evidence'),
    evidence_source: text('evidence_source'),
  }
  const supabase = await createClient()
  const questionId = text('question_id')
  if (questionId) {
    const { data, error } = await supabase.from('qz_questions').update(fields).eq('id', questionId).select('id')
    if (error) return blocked('saveQuestion update', error)
    if (!data?.length) return NOT_FOUND
    refresh()
    return { ok: true, result: '완료: 초안을 고쳤습니다' }
  }
  const { data, error } = await supabase
    .from('qz_questions')
    .insert({ contest_id: text('contest_id'), ...fields })
    .select('id')
    .single()
  if (error) return blocked('saveQuestion insert', error)
  refresh()
  return { ok: true, result: '완료: 초안을 저장했습니다', id: data.id as string }
}

/** 초안 승인(qz_approve_question이 R-45~R-48을 검사한다). */
export async function approveQuestion(id: string): Promise<ActionResult> {
  const supabase = await createClient()
  const { error } = await supabase.rpc('qz_approve_question', { p_question_id: id })
  if (error) return blocked('approveQuestion', error)
  refresh()
  return { ok: true, result: '완료: 문항을 승인했습니다' }
}

/** 승인 취소 */
export async function unapproveQuestion(id: string): Promise<ActionResult> {
  const supabase = await createClient()
  const { error } = await supabase.rpc('qz_unapprove_question', { p_question_id: id })
  if (error) return blocked('unapproveQuestion', error)
  refresh()
  return { ok: true, result: '완료: 승인을 취소했습니다' }
}

/** 초안 삭제. 시작 뒤에는 트리거가 막는다. */
export async function deleteQuestion(id: string): Promise<ActionResult> {
  const supabase = await createClient()
  const { data, error } = await supabase.from('qz_questions').delete().eq('id', id).select('id')
  if (error) return blocked('deleteQuestion', error)
  if (!data?.length) return NOT_FOUND
  refresh()
  return { ok: true, result: '완료: 초안을 삭제했습니다' }
}
