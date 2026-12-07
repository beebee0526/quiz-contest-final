import { ok, rest, rpc, signIn, type AccountKey } from './clients'
import { dbNow, waitUntilDb } from './fixtures'

// 응시 시험 도우미. 기본 문항(questionInput)은 정답이 1번이고 그 선택지 글이 「가」로 시작한다.

export type SheetQuestion = { position: number; body: string; choices: string[] }
export type Sheet = {
  attempt_id: string
  started_at: string
  db_now: string
  deadline: string
  submitted: boolean
  leave_count: number
  questions: SheetQuestion[]
}
export type MyAnswers = {
  score: number
  is_late: boolean
  revealed: boolean
  reveal_at: string
  rows: Record<string, unknown>[]
}
export type AttemptRow = {
  id: string
  contest_id: string
  player_id: string
  started_at: string
  submitted_at: string | null
  score: number | null
  is_late: boolean | null
  leave_count: number
}

export async function token(key: AccountKey): Promise<string> {
  return (await signIn(key)).token
}

export async function sheetOf(key: AccountKey, contestId: string): Promise<Sheet> {
  return ok<Sheet>(await rpc('qz_attempt_sheet', { p_contest_id: contestId }, await token(key)), 'qz_attempt_sheet')
}

export async function myAnswers(key: AccountKey, contestId: string): Promise<MyAnswers> {
  return ok<MyAnswers>(await rpc('qz_my_answers', { p_contest_id: contestId }, await token(key)), 'qz_my_answers')
}

export async function myAttempt(key: AccountKey, contestId: string): Promise<AttemptRow> {
  const r = await rest(`/qz_attempts?select=*&contest_id=eq.${contestId}`, { token: await token(key) })
  return ok<AttemptRow[]>(r, '내 응시 읽기')[0]
}

/** 화면 번호로 고른 답. 「가」로 시작하는 선택지가 정답이다. first개만 맞히고 그다음 wrong개는 「나」를 고른다. */
export function answers(sheet: Sheet, first = Infinity, wrong = 0): Record<string, number> {
  const out: Record<string, number> = {}
  sheet.questions.forEach((q, i) => {
    if (i < first) out[String(q.position)] = q.choices.findIndex((c) => c.startsWith('가')) + 1
    else if (i < first + wrong) out[String(q.position)] = q.choices.findIndex((c) => c.startsWith('나')) + 1
  })
  return out
}

/** 시작 전 대회들의 시작 시각을 DB 시각 + inSec초로 옮기고(길이 minutes분), 시작할 때까지 기다린다. */
export async function startSoon(contests: { setter: AccountKey; id: string }[], inSec: number, minutes: number): Promise<Date> {
  const now = await dbNow()
  const starts = new Date(now.getTime() + inSec * 1000)
  const ends = new Date(starts.getTime() + minutes * 60_000)
  for (const c of contests) {
    const r = await rest(`/qz_contests?id=eq.${c.id}&select=id`, {
      token: await token(c.setter),
      method: 'PATCH',
      body: { starts_at: starts.toISOString(), ends_at: ends.toISOString() },
      prefer: 'return=representation',
    })
    ok(r, '시작 시각 옮기기')
  }
  await waitUntilDb(starts)
  return starts
}
