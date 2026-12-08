'use server'

import { redirect } from 'next/navigation'
import { toBlocked, type ActionResult } from '@/lib/db-errors'
import { KstInputError, parseKstInput } from '@/lib/kst'
import { createClient } from '@/lib/supabase/server'

/** 막혔을 때 넣은 값을 양식에 되돌려 준다. tries는 양식을 다시 그리게 하는 열쇠다. */
export type ContestFormState = ActionResult & {
  values?: { title: string; starts: string; ends: string }
  tries?: number
}

/** 대회 개최(DESIGN 5.2절 `/contests/new`). 시각은 7장대로 한국 시각으로 읽는다. 규칙은 DB가 검사한다. */
export async function createContest(prev: ContestFormState, form: FormData): Promise<ContestFormState> {
  const values = {
    title: String(form.get('title') ?? ''),
    starts: String(form.get('starts') ?? ''),
    ends: String(form.get('ends') ?? ''),
  }
  const blocked = (result: string): ContestFormState => ({ result, values, tries: (prev.tries ?? 0) + 1 })
  let starts: string
  let ends: string
  try {
    starts = parseKstInput(values.starts)
    ends = parseKstInput(values.ends)
  } catch (e) {
    if (e instanceof KstInputError) return blocked(e.message)
    throw e
  }
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('qz_contests')
    .insert({ title: values.title, starts_at: starts, ends_at: ends })
    .select('id')
    .single()
  if (error || !data) {
    console.error('createContest', error?.code, error?.message)
    return blocked(toBlocked(error))
  }
  redirect(`/contests/${data.id}`)
}
