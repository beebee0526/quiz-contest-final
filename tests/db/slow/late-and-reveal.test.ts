import { beforeAll, describe, expect, test } from 'vitest'
import { blockOf, rest, rpc } from '../../helpers/clients'
import { addApproved, makeContest, waitUntilDb } from '../../helpers/fixtures'
import { answers, myAnswers, myAttempt, sheetOf, startSoon, token } from '../../helpers/attempts'

// 지각(300초 초과), 종료 뒤 제출, 정답 공개 시각 앞뒤. 6분 대회 하나에 응시자 셋(DESIGN 9.1절 slow).
// 때: T0 시작. 응시자1·2 바로 시작. 응시자3은 종료 2분 전(T0+240초) 시작.
//     응시자2는 시작 290초 뒤 제출, 응시자1은 시작 302초 뒤 제출(지각), 응시자3은 시작 180초 뒤(종료 뒤) 제출.
//     공개 시각 = 종료 + 300초 = T0+660초.

const SEC = 1000
const start = async (key: 'player1' | 'player2' | 'player3', c: string) => rpc('qz_start_attempt', { p_contest_id: c }, await token(key))
const submit = async (key: 'player1' | 'player2' | 'player3', c: string, a: unknown) =>
  rpc('qz_submit_attempt', { p_contest_id: c, p_answers: a }, await token(key))

let C = '' // 응시자 셋의 6분 대회
let CE = '' // 아무도 시작하지 않는 6분 대회(종료 뒤 시작 시험용)
let T0 = new Date()

beforeAll(async () => {
  C = await makeContest('setter1', { startsInSec: 3600, minutes: 6 })
  CE = await makeContest('setter1', { startsInSec: 3600, minutes: 6 })
  await addApproved('setter1', C, 5)
  await addApproved('setter1', CE, 5)
  T0 = await startSoon([{ setter: 'setter1', id: C }, { setter: 'setter1', id: CE }], 8, 6)
  expect(blockOf(await start('player1', C))).toBeNull()
  expect(blockOf(await start('player2', C))).toBeNull()
})

describe('지각과 공개(R-12, R-20~R-23, R-30, R-33, R-34, R-36)', () => {
  test('TR-20b 응시자2가 시작 290초쯤 모두 맞힌 답을 내면 is_late = false, 점수 5', async () => {
    const a = await myAttempt('player2', C)
    await waitUntilDb(new Date(new Date(a.started_at).getTime() + 290 * SEC))
    const r = await submit('player2', C, answers(await sheetOf('player2', C)))
    expect(r.json).toMatchObject({ is_late: false, score: 5 })
  })

  test('TR-22a 시작 301초 뒤에도 미제출이면 qz_attempt_sheet가 문항을 그대로 준다', async () => {
    const a = await myAttempt('player1', C)
    await waitUntilDb(new Date(new Date(a.started_at).getTime() + 302 * SEC))
    const s = await sheetOf('player1', C)
    expect(s.submitted).toBe(false)
    expect(s.questions.length).toBe(5)
  })

  test('TR-20a·TR-21a 시작 301초 뒤 모두 맞힌 답은 받아 주고 is_late = true, score = 0', async () => {
    const r = await submit('player1', C, answers(await sheetOf('player1', C)))
    expect(r.status, JSON.stringify(r.json)).toBe(200)
    expect(r.json).toMatchObject({ is_late: true, score: 0 })
    const a = await myAttempt('player1', C)
    expect(a.submitted_at).not.toBeNull()
    expect(a.is_late).toBe(true)
  })

  test('TR-36a 순위표에 응시자2만 있고 지각한 응시자1은 없다', async () => {
    const rows = (await rpc('qz_leaderboard', { p_contest_id: C })).json as { name: string }[]
    expect(rows.map((x) => x.name)).toEqual(['응시자2'])
  })

  test('TR-23a 종료 2분 전 시작해 종료 뒤(시작 3분 뒤) 내면 is_late = false, 점수 계산', async () => {
    await waitUntilDb(new Date(T0.getTime() + 240 * SEC))
    expect(blockOf(await start('player3', C))).toBeNull()
    const a = await myAttempt('player3', C)
    await waitUntilDb(new Date(new Date(a.started_at).getTime() + 180 * SEC))
    expect(Date.now()).toBeGreaterThan(T0.getTime() + 360 * SEC - 5 * SEC)
    const r = await submit('player3', C, answers(await sheetOf('player3', C), 4))
    expect(r.json).toMatchObject({ is_late: false, score: 4 })
  })

  test('TR-12b 끝난 대회의 응시 시작은 QZ_ENDED', async () => {
    expect(blockOf(await start('player1', CE))).toBe('QZ_ENDED')
  })

  test('TR-30g 공개 전(종료 뒤 5분 안) qz_my_answers에 correct_choice와 body가 없다', async () => {
    const m = await myAnswers('player3', C)
    expect(m.revealed).toBe(false)
    for (const row of m.rows) expect(Object.keys(row).sort()).toEqual(['my_choice', 'position'])
  })

  test('TR-33a 공개 시각(종료 + 5분) 뒤 qz_my_answers의 행마다 정답 선택지 글자와 본문', async () => {
    await waitUntilDb(new Date(T0.getTime() + 661 * SEC))
    const m = await myAnswers('player1', C)
    expect(m.revealed).toBe(true)
    expect(m.rows.length).toBe(5)
    for (const row of m.rows) {
      expect(String(row.correct_choice)).toMatch(/^가/)
      expect(String(row.body)).toMatch(/^시험 문항 /)
      expect(row.my_choice).toBe(row.correct_choice)
    }
  })

  test('TR-34b 공개 뒤에도 응시자2는 자기 응시와 답만 본다', async () => {
    const t = await token('player2')
    const at = (await rest(`/qz_attempts?select=player_id&contest_id=eq.${C}`, { token: t })).json as unknown[]
    expect(at.length).toBe(1)
    const resp = (await rest('/qz_responses?select=attempt_id', { token: t })).json as { attempt_id: string }[]
    const mine = (await myAttempt('player2', C)).id
    expect(resp.filter((x) => x.attempt_id === mine).length).toBe(5)
    const p1 = (await myAttempt('player1', C)).id
    expect(resp.some((x) => x.attempt_id === p1)).toBe(false)
  })
})
