'use server'

import { redirect } from 'next/navigation'
import { toBlocked, type ActionResult } from '@/lib/db-errors'
import { createClient } from '@/lib/supabase/server'

/** 역할과 표시 이름을 한 번 정한다(DESIGN 6.4절). 검사는 qz_set_role이 한다. */
export async function chooseRole(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const supabase = await createClient()
  const { error } = await supabase.rpc('qz_set_role', {
    p_role: String(form.get('role') ?? ''),
    p_display_name: String(form.get('display_name') ?? ''),
  })
  if (error) {
    console.error('qz_set_role', error.code, error.message)
    return { result: toBlocked(error) }
  }
  redirect('/')
}
