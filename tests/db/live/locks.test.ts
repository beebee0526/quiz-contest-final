import { beforeAll, describe, expect, test } from 'vitest'
import { blockOf, rest, signIn } from '../../helpers/clients'
import { addQuestion, makeContest, questionInput, saveSource, waitUntilDb } from '../../helpers/fixtures'

// R-14: 대회가 시작되면 대회·문항·자료를 바꿀 수 없다(DESIGN 4.7절의 QZ_STARTED).

let s1 = ''
let contestId = ''
let questionId = ''

beforeAll(async () => {
  s1 = (await signIn('setter1')).token
  contestId = await makeContest('setter1', { startsInSec: 15, minutes: 6 })
  await saveSource('setter1', contestId, '시작 전에 저장한 자료')
  questionId = await addQuestion('setter1', contestId)
  const r = await rest(`/qz_contests?select=starts_at&id=eq.${contestId}`, { token: s1 })
  await waitUntilDb(new Date((r.json as { starts_at: string }[])[0].starts_at))
})

describe('R-14 시작 뒤 잠금', () => {
  test('TR-14a 시작 뒤 문항 insert, update, delete는 모두 QZ_STARTED', async () => {
    const ins = await rest('/qz_questions', { token: s1, body: { contest_id: contestId, ...questionInput() } })
    const up = await rest(`/qz_questions?id=eq.${questionId}&select=id`, { token: s1, method: 'PATCH', body: { body: '바꿈' } })
    const del = await rest(`/qz_questions?id=eq.${questionId}&select=id`, { token: s1, method: 'DELETE' })
    expect([blockOf(ins), blockOf(up), blockOf(del)]).toEqual(['QZ_STARTED', 'QZ_STARTED', 'QZ_STARTED'])
  })

  test('TR-14c 시작 뒤 starts_at을 미래로, ends_at을 다르게 update하면 QZ_STARTED', async () => {
    const later = new Date(Date.now() + 3_600_000)
    const a = await rest(`/qz_contests?id=eq.${contestId}`, {
      token: s1,
      method: 'PATCH',
      body: { starts_at: later.toISOString(), ends_at: new Date(later.getTime() + 1_800_000).toISOString() },
    })
    const b = await rest(`/qz_contests?id=eq.${contestId}`, {
      token: s1,
      method: 'PATCH',
      body: { ends_at: new Date(Date.now() + 7_200_000).toISOString() },
    })
    expect([blockOf(a), blockOf(b)]).toEqual(['QZ_STARTED', 'QZ_STARTED'])
  })

  test('TR-14d 시작 뒤 대회 delete는 42501', async () => {
    expect(blockOf(await rest(`/qz_contests?id=eq.${contestId}`, { token: s1, method: 'DELETE' }))).toBe('42501')
  })

  test('TR-14e 시작 뒤 자료 update는 QZ_STARTED', async () => {
    const r = await rest(`/qz_contest_sources?contest_id=eq.${contestId}`, { token: s1, method: 'PATCH', body: { body: '바꾼 자료' } })
    expect(blockOf(r)).toBe('QZ_STARTED')
  })

  test('TR-14 정상: 시작 뒤에도 문항과 자료는 그대로 읽힌다', async () => {
    const q = await rest(`/qz_questions?select=id&id=eq.${questionId}`, { token: s1 })
    const src = await rest(`/qz_contest_sources?select=body&contest_id=eq.${contestId}`, { token: s1 })
    expect(q.json).toEqual([{ id: questionId }])
    expect(src.json).toEqual([{ body: '시작 전에 저장한 자료' }])
  })
})
