import { ok, rest, rpc, signIn, type AccountKey } from './clients'

export type QuestionInput = {
  body: string
  choices: string[]
  correct_choice: number
  criterion: string
  evidence: string
  evidence_source: string
  origin: 'manual' | 'ai'
}

/** 기본 자료. 기본 문항의 근거 문장이 이 안에 있다. */
export const DEFAULT_EVIDENCE = '시험용 자료의 근거 문장이다.'
export const DEFAULT_SOURCE = `시험용 자료 첫 줄.\n${DEFAULT_EVIDENCE}\n끝 줄.`

export const tail = () => Math.random().toString(36).slice(2, 8)

/** DB 시각(qz_server_now). */
export async function dbNow(): Promise<Date> {
  const t = ok<string>(await rpc('qz_server_now'), 'qz_server_now')
  return new Date(t)
}

/** DB 시각 기준으로 시작 시각을 잡아 대회를 만든다. 제목은 「[시험] 」으로 시작한다. */
export async function makeContest(
  setter: AccountKey,
  opts: { startsInSec: number; minutes: number; title?: string },
): Promise<string> {
  const { token } = await signIn(setter)
  const now = await nowOrLocal()
  const starts = new Date(now.getTime() + opts.startsInSec * 1000)
  const ends = new Date(starts.getTime() + opts.minutes * 60_000)
  const r = await rest('/qz_contests?select=id', {
    token,
    body: { title: opts.title ?? `[시험] ${tail()}`, starts_at: starts.toISOString(), ends_at: ends.toISOString() },
    prefer: 'return=representation',
  })
  return ok<{ id: string }[]>(r, '대회 만들기')[0].id
}

/** 대회 자료를 저장한다(upsert). */
export async function saveSource(setter: AccountKey, contestId: string, body: string): Promise<void> {
  const { token } = await signIn(setter)
  const r = await rest('/qz_contest_sources?on_conflict=contest_id', {
    token,
    body: { contest_id: contestId, body },
    prefer: 'resolution=merge-duplicates,return=minimal',
  })
  ok(r, '자료 저장')
}

/** 승인 규칙을 모두 지키는 문항 입력. */
export function questionInput(q: Partial<QuestionInput> = {}): QuestionInput {
  const t = tail()
  return {
    body: `시험 문항 ${t}`,
    choices: [`가${t}`, `나${t}`, `다${t}`, `라${t}`],
    correct_choice: 1,
    criterion: '',
    evidence: DEFAULT_EVIDENCE,
    evidence_source: '시험용 자료',
    origin: 'manual',
    ...q,
  }
}

/** 문항 하나를 넣고 ID를 돌려준다. */
export async function addQuestion(setter: AccountKey, contestId: string, q?: Partial<QuestionInput>): Promise<string> {
  const { token } = await signIn(setter)
  const r = await rest('/qz_questions?select=id', {
    token,
    body: { contest_id: contestId, ...questionInput(q) },
    prefer: 'return=representation',
  })
  return ok<{ id: string }[]>(r, '문항 넣기')[0].id
}

/** 자료를 저장하고 규칙을 지키는 문항 n개를 넣어 승인한다. */
export async function addApproved(setter: AccountKey, contestId: string, n: number): Promise<string[]> {
  const { token } = await signIn(setter)
  await saveSource(setter, contestId, DEFAULT_SOURCE)
  const ids: string[] = []
  for (let i = 0; i < n; i++) {
    const id = await addQuestion(setter, contestId)
    ok(await rpc('qz_approve_question', { p_question_id: id }, token), '문항 승인')
    ids.push(id)
  }
  return ids
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

// 임시(과제 2.3~2.4): qz_server_now는 과제 2.5에서 생긴다. 그 전에는 함수가 없을 때만 이 컴퓨터 시각을 쓴다
async function nowOrLocal(): Promise<Date> {
  const r = await rpc('qz_server_now')
  return r.status === 404 ? new Date() : dbNow()
}

/** DB 시각이 t를 넘을 때까지 기다린다. */
export async function waitUntilDb(t: Date): Promise<void> {
  for (;;) {
    const now = await nowOrLocal()
    const left = t.getTime() - now.getTime()
    if (left < 0) return
    await sleep(Math.min(left + 200, 5_000))
  }
}
