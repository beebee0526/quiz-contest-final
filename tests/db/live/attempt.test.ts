import { beforeAll, describe, expect, test } from 'vitest'
import { blockOf, rest, rpc, signIn } from '../../helpers/clients'
import { addApproved, makeContest } from '../../helpers/fixtures'
import { answers, myAnswers, myAttempt, sheetOf, startSoon, token, type AttemptRow, type Sheet } from '../../helpers/attempts'

// 응시 함수(DESIGN 4.5절). TEST-PLAN의 DB live 행. 테스트는 적힌 순서대로 돈다(앞 시험의 응시를 뒤 시험이 씀).

const UUID0 = '00000000-0000-0000-0000-000000000000'
const start = async (key: Parameters<typeof token>[0], c: string) => rpc('qz_start_attempt', { p_contest_id: c }, await token(key))
const submit = async (key: Parameters<typeof token>[0], c: string, a: unknown) =>
  rpc('qz_submit_attempt', { p_contest_id: c, p_answers: a }, await token(key))
const leave = async (key: Parameters<typeof token>[0], c: string) => rpc('qz_record_leave', { p_contest_id: c }, await token(key))

let C1 = '' // 출제자1, 승인 10개: 응시자1·2·3의 주 대회
let C2 = '' // 출제자1, 승인 5개: 같은 순위(R-38)
let C4 = '' // 승인 4개
let C5 = '' // 승인 5개
let C20 = '' // 승인 20개
let C21 = '' // 승인 21개
let CS2 = '' // 출제자2의 대회
let CF = '' // 시작 전 대회

beforeAll(async () => {
  const far = { startsInSec: 3600, minutes: 30 }
  ;[C1, C2, C4, C5, C20, C21, CF] = await Promise.all([1, 2, 3, 4, 5, 6, 7].map(() => makeContest('setter1', far)))
  CS2 = await makeContest('setter2', far)
  await addApproved('setter1', C1, 10)
  await addApproved('setter1', C2, 5)
  await addApproved('setter1', C4, 4)
  await addApproved('setter1', C5, 5)
  await addApproved('setter1', C20, 20)
  await addApproved('setter1', C21, 21)
  const list: { setter: 'setter1' | 'setter2'; id: string }[] = [C1, C2, C4, C5, C20, C21].map((id) => ({ setter: 'setter1', id }))
  list.push({ setter: 'setter2', id: CS2 })
  await startSoon(list, 8, 30)
})

describe('응시 시작(R-01, R-05, R-12, R-13, R-15, R-16)', () => {
  test('TR-12a 시작 전 대회는 QZ_NOT_STARTED, 없는 대회는 QZ_NO_CONTEST', async () => {
    expect(blockOf(await start('player1', CF))).toBe('QZ_NOT_STARTED')
    expect(blockOf(await start('player1', UUID0))).toBe('QZ_NO_CONTEST')
  })

  test('TR-01c·TR-05a 출제자1은 출제자2 대회에도, 자기 대회에도 응시할 수 없다(QZ_NOT_PLAYER)', async () => {
    expect(blockOf(await start('setter1', CS2))).toBe('QZ_NOT_PLAYER')
    expect(blockOf(await start('setter1', C1))).toBe('QZ_NOT_PLAYER')
  })

  test('TR-01d·TR-12d 응시자1은 진행 중 대회에 응시하고, started_at은 DB 시각 ±5초', async () => {
    const r = await start('player1', C1)
    expect(r.status, JSON.stringify(r.json)).toBe(200)
    expect(r.json).toMatch(/^[0-9a-f-]{36}$/)
    const a = await myAttempt('player1', C1)
    const s = await sheetOf('player1', C1)
    expect(a.id).toBe(r.json)
    expect(Math.abs(new Date(a.started_at).getTime() - new Date(s.db_now).getTime())).toBeLessThan(5_000)
  })

  test('TR-15a 두 번째 응시 시작은 QZ_ALREADY_ATTEMPTED', async () => {
    expect(blockOf(await start('player1', C1))).toBe('QZ_ALREADY_ATTEMPTED')
  })

  test('TR-15b 응시자2의 동시 시작 두 개 가운데 하나만 되고 응시 행은 1개', async () => {
    const rs = await Promise.all([start('player2', C1), start('player2', C1)])
    expect(rs.filter((r) => r.status === 200).length).toBe(1)
    expect(rs.map(blockOf).filter((b) => b !== null)).toEqual(['QZ_ALREADY_ATTEMPTED'])
    const rows = await rest(`/qz_attempts?select=id&contest_id=eq.${C1}`, { token: await token('player2') })
    expect((rows.json as unknown[]).length).toBe(1)
  })

  test('TR-16a·TR-16b 미제출 응시 행 delete는 42501이고, 다시 시작할 수 없다', async () => {
    const { userId } = await signIn('player1')
    const del = await rest(`/qz_attempts?contest_id=eq.${C1}&player_id=eq.${userId}`, { token: await token('player1'), method: 'DELETE' })
    expect(blockOf(del)).toBe('42501')
    expect(blockOf(await start('player1', C1))).toBe('QZ_ALREADY_ATTEMPTED')
  })

  test('TR-13a·b 승인 4개, 21개 대회는 QZ_BAD_QUESTION_COUNT', async () => {
    expect(blockOf(await start('player1', C4))).toBe('QZ_BAD_QUESTION_COUNT')
    expect(blockOf(await start('player1', C21))).toBe('QZ_BAD_QUESTION_COUNT')
  })

  test('TR-13c 승인 5개, 20개 대회는 응시가 된다', async () => {
    expect(blockOf(await start('player1', C5))).toBeNull()
    expect(blockOf(await start('player1', C20))).toBeNull()
    expect((await sheetOf('player1', C20)).questions.length).toBe(20)
  })
})

describe('응시 화면(R-18, R-27, R-28)', () => {
  test('TR-18a 같은 응시의 qz_attempt_sheet는 두 번 불러도 순서가 같다', async () => {
    const a = await sheetOf('player1', C1)
    const b = await sheetOf('player1', C1)
    expect(b.questions).toEqual(a.questions)
    expect(a.questions.length).toBe(10)
  })

  test('TR-27c qz_attempt_sheet 응답에 question_id, correct_choice가 없다', async () => {
    const text = JSON.stringify(await sheetOf('player1', C1))
    for (const k of ['question_id', 'correct_choice', 'approved', 'evidence', 'criterion']) expect(text).not.toContain(k)
  })

  test('TR-27a 응시자1과 응시자2의 문항 순서나 선택지 순서가 다르다', async () => {
    const a = await sheetOf('player1', C1)
    const b = await sheetOf('player2', C1)
    expect(new Set(a.questions.map((q) => q.body))).toEqual(new Set(b.questions.map((q) => q.body)))
    expect(JSON.stringify(a.questions.map((q) => [q.body, q.choices]))).not.toBe(
      JSON.stringify(b.questions.map((q) => [q.body, q.choices])),
    )
  })

  test('TR-28b qz_record_leave 두 번은 1, 2이고 화면 정보에도 2', async () => {
    expect((await leave('player1', C1)).json).toBe(1)
    expect((await leave('player1', C1)).json).toBe(2)
    expect((await sheetOf('player1', C1)).leave_count).toBe(2)
  })

  test('TR-28a 응시자1은 leave_count를 update할 수 없다(42501)', async () => {
    const r = await rest(`/qz_attempts?contest_id=eq.${C1}`, { token: await token('player1'), method: 'PATCH', body: { leave_count: 0 } })
    expect(blockOf(r)).toBe('42501')
  })

  test('TR-28d 응시가 없는 응시자2의 qz_record_leave는 QZ_NO_ATTEMPT이고 응시자1 횟수는 그대로', async () => {
    expect(blockOf(await leave('player2', C5))).toBe('QZ_NO_ATTEMPT')
    expect((await myAttempt('player1', C5)).leave_count).toBe(0)
  })
})

describe('제출(R-17, R-24, R-25, R-27, R-30, R-31, R-32)', () => {
  test('TR-25b 응시자2가 없는 위치 99를 보내면 QZ_BAD_ANSWERS', async () => {
    expect(blockOf(await submit('player2', C1, { '99': 1 }))).toBe('QZ_BAD_ANSWERS')
  })

  test('TR-25c·TR-24b·TR-30h 응시자3의 잘못된 답 형식은 모두 QZ_BAD_ANSWERS이고 메시지는 코드뿐', async () => {
    expect(blockOf(await start('player3', C1))).toBeNull()
    const sheet = await sheetOf('player3', C1)
    const bads: unknown[] = [{ '1': 5 }, { '1': '1' }, [1, 2], { '1': 1.5 }, { '01': 1 }, { submitted_at: '2000-01-01T00:00:00Z' }]
    for (const a of bads) {
      const r = await submit('player3', C1, a)
      expect(blockOf(r), JSON.stringify(a)).toBe('QZ_BAD_ANSWERS')
      const text = JSON.stringify(r.json)
      for (const q of sheet.questions) for (const c of q.choices) expect(text).not.toContain(c)
    }
    expect((await myAttempt('player3', C1)).submitted_at).toBeNull()
  })

  test('TR-27b·TR-31a 응시자1이 화면 번호로 정답을 내면 모두 맞고, 저장된 choice는 섞기 전 정답 번호', async () => {
    const sheet = await sheetOf('player1', C1)
    const r = await submit('player1', C1, answers(sheet))
    expect(r.status, JSON.stringify(r.json)).toBe(200)
    expect(r.json).toMatchObject({ score: 10, is_late: false })
    const resp = await rest(`/qz_responses?select=choice&attempt_id=eq.${sheet.attempt_id}`, { token: await token('player1') })
    expect((resp.json as { choice: number }[]).map((x) => x.choice)).toEqual(Array(10).fill(1))
    expect((await myAnswers('player1', C1)).score).toBe(10)
  })

  test('TR-30g·TR-32a 공개 전 qz_my_answers의 행에는 position과 my_choice만 있다', async () => {
    const m = await myAnswers('player1', C1)
    expect(m.revealed).toBe(false)
    expect(m.rows.length).toBe(10)
    for (const row of m.rows) expect(Object.keys(row).sort()).toEqual(['my_choice', 'position'])
    const text = JSON.stringify(m)
    for (const k of ['correct', 'is_correct', 'body']) expect(text).not.toContain(`"${k}"`)
  })

  test('TR-17a 두 번째 제출은 QZ_ALREADY_SUBMITTED이고 점수는 그대로', async () => {
    expect(blockOf(await submit('player1', C1, {}))).toBe('QZ_ALREADY_SUBMITTED')
    expect((await myAnswers('player1', C1)).score).toBe(10)
  })

  test('TR-28c 제출 뒤 qz_record_leave는 QZ_ALREADY_SUBMITTED', async () => {
    expect(blockOf(await leave('player1', C1))).toBe('QZ_ALREADY_SUBMITTED')
  })

  test('TR-17b·TR-25d 응시자2의 동시 제출 두 개 가운데 하나만 되고, 점수는 맞힌 수, 답 행은 문항 수', async () => {
    const sheet = await sheetOf('player2', C1)
    const a = answers(sheet, 3, 2) // 3개 맞힘, 2개 틀림, 5개 안 고름
    const rs = await Promise.all([submit('player2', C1, a), submit('player2', C1, a)])
    expect(rs.filter((r) => r.status === 200).length).toBe(1)
    expect(rs.map(blockOf).filter((b) => b !== null)).toEqual(['QZ_ALREADY_SUBMITTED'])
    expect((await myAttempt('player2', C1)).score).toBe(3)
    const resp = await rest(`/qz_responses?select=choice&attempt_id=eq.${sheet.attempt_id}`, { token: await token('player2') })
    const choices = (resp.json as { choice: number | null }[]).map((x) => x.choice)
    expect(choices.length).toBe(10)
    expect(choices.filter((c) => c === null).length).toBe(5)
  })
})

describe('바꿀 수 없는 것(R-17, R-25, R-40)', () => {
  test('TR-17c 응시자1은 qz_responses를 insert, update, delete할 수 없다', async () => {
    const t = await token('player1')
    const sheet = await sheetOf('player1', C1)
    const ins = await rest('/qz_responses', { token: t, body: { attempt_id: sheet.attempt_id, question_id: UUID0, choice: 1 } })
    const up = await rest(`/qz_responses?attempt_id=eq.${sheet.attempt_id}`, { token: t, method: 'PATCH', body: { choice: 2 } })
    const del = await rest(`/qz_responses?attempt_id=eq.${sheet.attempt_id}`, { token: t, method: 'DELETE' })
    expect([blockOf(ins), blockOf(up), blockOf(del)]).toEqual(['42501', '42501', '42501'])
  })

  test('TR-25a·TR-40a 응시자1은 자기 score, role을 update할 수 없다', async () => {
    const { token: t, userId } = await signIn('player1')
    expect(blockOf(await rest(`/qz_attempts?contest_id=eq.${C1}`, { token: t, method: 'PATCH', body: { score: 99 } }))).toBe('42501')
    expect(blockOf(await rest(`/qz_profiles?user_id=eq.${userId}`, { token: t, method: 'PATCH', body: { role: 'setter' } }))).toBe('42501')
  })

  test('TR-40b 응시자2는 응시자1의 응시 행을 바꿀 수 없다(0행 또는 42501)', async () => {
    const p1 = await signIn('player1')
    const r = await rest(`/qz_attempts?player_id=eq.${p1.userId}&select=id`, {
      token: await token('player2'),
      method: 'PATCH',
      body: { score: 0 },
      prefer: 'return=representation',
    })
    expect(blockOf(r) === '42501' || (r.status === 200 && Array.isArray(r.json) && r.json.length === 0), JSON.stringify(r)).toBe(true)
    expect((await myAttempt('player1', C1)).score).toBe(10)
  })

  test('TR-30f 관계 끌어오기 select=*,qz_questions(*)로 숨긴 열을 읽을 수 없다', async () => {
    const r = await rest('/qz_responses?select=*,qz_questions(*)', { token: await token('player1') })
    const blocked = blockOf(r) !== null || (r.json as { qz_questions: unknown }[]).every((x) => x.qz_questions === null)
    expect(blocked, JSON.stringify(r.json).slice(0, 300)).toBe(true)
    expect(JSON.stringify(r.json)).not.toContain('correct_choice')
  })
})

describe('남의 기록과 순위표(R-26, R-29, R-34~R-37, R-39, S-04)', () => {
  test('TR-34a·TR-35a 응시자2는 자기 응시와 자기 답만 본다', async () => {
    const p2 = await signIn('player2')
    const at = (await rest('/qz_attempts?select=*', { token: p2.token })).json as AttemptRow[]
    expect(at.length).toBeGreaterThan(0)
    expect(at.every((a) => a.player_id === p2.userId)).toBe(true)
    const mine = new Set(at.map((a) => a.id))
    const resp = (await rest('/qz_responses?select=attempt_id', { token: p2.token })).json as { attempt_id: string }[]
    expect(resp.every((x) => mine.has(x.attempt_id))).toBe(true)
    const scores = await rest(`/qz_attempts?contest_id=eq.${C1}&select=score`, { token: p2.token })
    expect(scores.json).toEqual([{ score: 3 }])
  })

  test('TR-35b·TR-36b·TR-37a·TR-39a anon 순위표: 제출한 응시만, 네 열만', async () => {
    const r = await rpc('qz_leaderboard', { p_contest_id: C1 })
    expect(r.status).toBe(200)
    const rows = r.json as Record<string, unknown>[]
    for (const row of rows) expect(Object.keys(row).sort()).toEqual(['elapsed', 'name', 'rank', 'score'])
    expect(rows.map((x) => [x.rank, x.name, x.score])).toEqual([
      [1, '응시자1', 10],
      [2, '응시자2', 3],
    ])
  })

  test('TR-26a 순위표의 elapsed는 자기 응시 행의 floor(submitted_at - started_at 초)', async () => {
    const a = await myAttempt('player1', C1)
    const rows = (await rpc('qz_leaderboard', { p_contest_id: C1 })).json as { name: string; elapsed: number }[]
    const expected = Math.floor((new Date(a.submitted_at!).getTime() - new Date(a.started_at).getTime()) / 1000)
    expect(rows.find((x) => x.name === '응시자1')?.elapsed).toBe(expected)
  })

  test('TR-29a 출제자1의 qz_contest_attempts: 응시마다 leave_count, 이메일·ID 없음', async () => {
    const r = await rpc('qz_contest_attempts', { p_contest_id: C1 }, await token('setter1'))
    const rows = r.json as Record<string, unknown>[]
    expect(rows.length).toBe(3)
    for (const row of rows) {
      expect(Object.keys(row).sort()).toEqual(['display_name', 'is_late', 'leave_count', 'score', 'started_at', 'submitted_at'])
      expect(typeof row.leave_count).toBe('number')
    }
    expect(rows.find((x) => x.display_name === '응시자1')?.leave_count).toBe(2)
  })

  test('TR-29b 출제자2와 응시자1의 qz_contest_attempts(출제자1 대회)는 QZ_NOT_OWNER', async () => {
    expect(blockOf(await rpc('qz_contest_attempts', { p_contest_id: C1 }, await token('setter2')))).toBe('QZ_NOT_OWNER')
    expect(blockOf(await rpc('qz_contest_attempts', { p_contest_id: C1 }, await token('player1')))).toBe('QZ_NOT_OWNER')
  })

  test('TS-04a 순위표와 응시 목록에 @와 사용자 ID가 없다', async () => {
    const ids = await Promise.all(['player1', 'player2', 'player3'].map(async (k) => (await signIn(k as 'player1')).userId))
    const texts = [
      JSON.stringify((await rpc('qz_leaderboard', { p_contest_id: C1 })).json),
      JSON.stringify((await rpc('qz_contest_attempts', { p_contest_id: C1 }, await token('setter1'))).json),
    ]
    for (const t of texts) {
      expect(t).not.toContain('@')
      for (const id of ids) expect(t).not.toContain(id)
    }
  })

  test('TR-38a 같은 점수·같은 초는 같은 순위, 다음은 건너뛴다(1, 1, 3)', async (ctx) => {
    const players = ['player1', 'player2', 'player3'] as const
    await Promise.all(players.map((p) => start(p, C2)))
    const sheets: Sheet[] = await Promise.all(players.map((p) => sheetOf(p, C2)))
    await Promise.all([submit('player1', C2, answers(sheets[0])), submit('player2', C2, answers(sheets[1]))])
    await submit('player3', C2, answers(sheets[2], 1))
    const rows = (await rpc('qz_leaderboard', { p_contest_id: C2 })).json as { rank: number; name: string; elapsed: number }[]
    const e1 = rows.find((x) => x.name === '응시자1')?.elapsed
    const e2 = rows.find((x) => x.name === '응시자2')?.elapsed
    if (e1 !== e2) {
      console.warn(`TR-38a: 응시자1·2의 elapsed가 다름(${e1}, ${e2}). 초 경계에 걸린 회차라 건너뜀`)
      return ctx.skip()
    }
    expect(rows.map((x) => x.rank)).toEqual([1, 1, 3])
    expect(rows[2].name).toBe('응시자3')
  })
})
