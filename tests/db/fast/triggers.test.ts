import { beforeAll, describe, expect, test } from 'vitest'
import { blockOf, rest, signIn } from '../../helpers/clients'
import { addQuestion, makeContest, questionInput, saveSource } from '../../helpers/fixtures'

// 트리거(DESIGN 4.7절)와 제약(4.2절). TEST-PLAN의 DB fast 행.

let s1 = ''
let contestId = ''
let otherContestId = ''

const iso = (msFromNow: number) => new Date(Date.now() + msFromNow).toISOString()
const MIN = 60_000

/** 출제자1로 대회 insert(id만 돌려받음). */
const insertContest = (body: Record<string, unknown>) =>
  rest('/qz_contests?select=id', { token: s1, body: { title: '[시험] 트리거', ...body }, prefer: 'return=representation' })

beforeAll(async () => {
  s1 = (await signIn('setter1')).token
  contestId = await makeContest('setter1', { startsInSec: 3600, minutes: 30 })
  otherContestId = await makeContest('setter1', { startsInSec: 3600, minutes: 30 })
})

describe('R-08 승인 열', () => {
  test('TR-08a approved: true를 넣어 insert하면 42501이거나 false로 저장된다', async () => {
    const r = await rest('/qz_questions?select=id,approved', {
      token: s1,
      body: { contest_id: contestId, ...questionInput(), approved: true },
      prefer: 'return=representation',
    })
    if (r.status === 201) expect((r.json as { approved: boolean }[])[0].approved).toBe(false)
    else expect(blockOf(r)).toBe('42501')
  })

  test('TR-08b 초안을 update set approved = true 하면 42501', async () => {
    const id = await addQuestion('setter1', contestId)
    const r = await rest(`/qz_questions?id=eq.${id}`, { token: s1, method: 'PATCH', body: { approved: true } })
    expect(blockOf(r)).toBe('42501')
  })

  test('TR-08f 새로 넣은 문항은 손·ai 모두 approved = false', async () => {
    for (const origin of ['manual', 'ai'] as const) {
      const r = await rest('/qz_questions?select=approved,origin', {
        token: s1,
        body: { contest_id: contestId, ...questionInput({ origin }) },
        prefer: 'return=representation',
      })
      expect(r.json).toEqual([{ approved: false, origin }])
    }
  })
})

describe('R-09, R-10, R-11 대회 시각', () => {
  test('TR-09a starts_at 또는 ends_at이 없으면 23502', async () => {
    expect(blockOf(await insertContest({ ends_at: iso(60 * MIN) }))).toBe('23502')
    expect(blockOf(await insertContest({ starts_at: iso(60 * MIN) }))).toBe('23502')
  })

  test('TR-10a 시작 시각이 1분 전이면 QZ_START_IN_PAST', async () => {
    expect(blockOf(await insertContest({ starts_at: iso(-MIN), ends_at: iso(30 * MIN) }))).toBe('QZ_START_IN_PAST')
  })

  test('TR-10b 시작 시각이 30일 뒤여도 된다(상한 없음)', async () => {
    const r = await insertContest({ starts_at: iso(30 * 24 * 60 * MIN), ends_at: iso(30 * 24 * 60 * MIN + 30 * MIN) })
    expect(r.status).toBe(201)
  })

  test('TR-10c 시작 전 대회의 starts_at을 과거로 update하면 QZ_START_IN_PAST', async () => {
    const r = await rest(`/qz_contests?id=eq.${contestId}`, {
      token: s1,
      method: 'PATCH',
      body: { starts_at: iso(-MIN), ends_at: iso(30 * MIN) },
    })
    expect(blockOf(r)).toBe('QZ_START_IN_PAST')
  })

  test('TR-10 정상: 시작 전 대회의 제목과 시각을 미래로 고칠 수 있다', async () => {
    const r = await rest(`/qz_contests?id=eq.${otherContestId}&select=title`, {
      token: s1,
      method: 'PATCH',
      body: { title: '[시험] 고친 제목', starts_at: iso(120 * MIN), ends_at: iso(150 * MIN) },
      prefer: 'return=representation',
    })
    expect(r.json).toEqual([{ title: '[시험] 고친 제목' }])
  })

  test('TR-11a 길이 5분, 25시간, 음수는 CHECK qz_contests_length_chk', async () => {
    for (const len of [5 * MIN, 25 * 60 * MIN, -10 * MIN]) {
      const r = await insertContest({ starts_at: iso(60 * MIN), ends_at: iso(60 * MIN + len) })
      expect(blockOf(r)).toBe('23514')
      expect(JSON.stringify(r.json)).toContain('qz_contests_length_chk')
    }
  })

  test('TR-11b 길이 정확히 6분, 정확히 24시간은 된다', async () => {
    const start = Date.now() + 60 * MIN
    for (const len of [6 * MIN, 24 * 60 * MIN]) {
      const r = await insertContest({ starts_at: new Date(start).toISOString(), ends_at: new Date(start + len).toISOString() })
      expect(r.status, JSON.stringify(r.json)).toBe(201)
    }
  })
})

describe('S-09 길이 상한', () => {
  test('TS-09a 1001자 본문, 201자 선택지, 20001자 자료, 101자 대회 제목은 모두 CHECK', async () => {
    const body = await rest('/qz_questions', { token: s1, body: { contest_id: contestId, ...questionInput({ body: 'x'.repeat(1001) }) } })
    expect(JSON.stringify(body.json)).toContain('qz_questions_body_chk')
    const choice = await rest('/qz_questions', {
      token: s1,
      body: { contest_id: contestId, ...questionInput({ choices: ['y'.repeat(201), 'b', 'c', 'd'] }) },
    })
    expect(JSON.stringify(choice.json)).toContain('qz_questions_choices_chk')
    const src = await rest('/qz_contest_sources?on_conflict=contest_id', {
      token: s1,
      body: { contest_id: otherContestId, body: 'z'.repeat(20001) },
      prefer: 'resolution=merge-duplicates',
    })
    expect(JSON.stringify(src.json)).toContain('qz_contest_sources_body_chk')
    const title = await insertContest({ title: 't'.repeat(101), starts_at: iso(60 * MIN), ends_at: iso(90 * MIN) })
    expect(JSON.stringify(title.json)).toContain('qz_contests_title_chk')
    for (const r of [body, choice, src, title]) expect(blockOf(r)).toBe('23514')
  })
})

describe('D-17 자료의 대회 바꾸기', () => {
  test('TR-07 자료의 contest_id를 내 다른 대회로 바꾸면 QZ_IMMUTABLE', async () => {
    await saveSource('setter1', contestId, '자료 하나')
    const r = await rest(`/qz_contest_sources?contest_id=eq.${contestId}`, {
      token: s1,
      method: 'PATCH',
      body: { contest_id: otherContestId },
    })
    expect(blockOf(r)).toBe('QZ_IMMUTABLE')
  })

  test('TR-07 정상: 자료를 두 번 저장(upsert)하면 마지막 글이 남는다', async () => {
    await saveSource('setter1', contestId, '첫 자료')
    await saveSource('setter1', contestId, '둘째 자료')
    const r = await rest(`/qz_contest_sources?select=body&contest_id=eq.${contestId}`, { token: s1 })
    expect(r.json).toEqual([{ body: '둘째 자료' }])
  })
})
