import { beforeAll, describe, expect, test } from 'vitest'
import { blockOf, rest, signIn, type RestResult } from '../../helpers/clients'
import { addQuestion, makeContest, questionInput } from '../../helpers/fixtures'

// 열 권한(DESIGN 4.3절)과 RLS 정책(4.4절). TEST-PLAN의 DB fast 행.

const TABLES = [
  'qz_profiles',
  'qz_contests',
  'qz_contest_sources',
  'qz_questions',
  'qz_attempts',
  'qz_attempt_items',
  'qz_responses',
  'qz_ai_requests',
]
const HIDDEN_COLS = ['correct_choice', 'criterion', 'evidence', 'evidence_source']

/** RLS에 걸린 insert(new row violates row-level security policy). */
const isRls = (r: RestResult) =>
  r.status === 403 && JSON.stringify(r.json).includes('row-level security')

let s1 = '' // 출제자1 토큰
let s2 = ''
let p1 = ''
let s1Id = ''
let s2Id = ''
let contestId = '' // 출제자1의 시작 전 대회
let otherContestId = '' // 출제자1의 다른 대회
let questionId = '' // 출제자1의 문항

beforeAll(async () => {
  const a = await signIn('setter1')
  const b = await signIn('setter2')
  s1 = a.token
  s1Id = a.userId
  s2 = b.token
  s2Id = b.userId
  p1 = (await signIn('player1')).token
  contestId = await makeContest('setter1', { startsInSec: 3600, minutes: 30 })
  otherContestId = await makeContest('setter1', { startsInSec: 3600, minutes: 30 })
  questionId = await addQuestion('setter1', contestId)
})

describe('R-02 외부인(anon)', () => {
  test('TR-02a anon은 qz_contests 말고는 select=*가 모두 42501', async () => {
    for (const t of TABLES.filter((t) => t !== 'qz_contests')) {
      expect(blockOf(await rest(`/${t}?select=*`)), t).toBe('42501')
    }
  })

  test('TR-02b anon은 qz_contests의 공개 4열을 읽는다(정상)', async () => {
    const r = await rest(`/qz_contests?select=id,title,starts_at,ends_at&id=eq.${contestId}`)
    expect(r.status).toBe(200)
    expect((r.json as unknown[]).length).toBe(1)
  })

  test('TR-02c anon은 qz_contests의 setter_id를 읽을 수 없다', async () => {
    expect(blockOf(await rest('/qz_contests?select=setter_id'))).toBe('42501')
  })

  test('TS-02b anon은 어떤 qz_ 테이블에도 insert할 수 없다', async () => {
    for (const t of TABLES) {
      expect(blockOf(await rest(`/${t}`, { body: {} })), t).toBe('42501')
    }
  })
})

describe('R-01, R-06 대회 만들기', () => {
  test('TR-06a 출제자1의 대회 insert는 되고 setter_id는 출제자1', async () => {
    const r = await rest('/qz_contests?select=id,setter_id', {
      token: s1,
      body: { title: '[시험] TR-06a', starts_at: new Date(Date.now() + 3_600_000).toISOString(), ends_at: new Date(Date.now() + 5_400_000).toISOString() },
      prefer: 'return=representation',
    })
    expect(r.status).toBe(201)
    expect((r.json as { setter_id: string }[])[0].setter_id).toBe(s1Id)
  })

  test('TR-06b setter_id를 출제자2로 넣으면 42501(열 권한)', async () => {
    const r = await rest('/qz_contests', {
      token: s1,
      body: { title: '[시험] TR-06b', setter_id: s2Id, starts_at: new Date(Date.now() + 3_600_000).toISOString(), ends_at: new Date(Date.now() + 5_400_000).toISOString() },
    })
    expect(blockOf(r)).toBe('42501')
  })

  test('TR-01a 응시자1은 qz_contests에 insert할 수 없다(RLS)', async () => {
    const r = await rest('/qz_contests', {
      token: p1,
      body: { title: '[시험] TR-01a', starts_at: new Date(Date.now() + 3_600_000).toISOString(), ends_at: new Date(Date.now() + 5_400_000).toISOString() },
    })
    expect(isRls(r), JSON.stringify(r)).toBe(true)
  })

  test('TR-06e 역할 없는 계정(norole1)은 qz_contests에 insert할 수 없다(RLS)', async (ctx) => {
    const n1 = await signIn('norole1')
    const prof = await rest('/qz_profiles?select=role', { token: n1.token })
    if ((prof.json as unknown[]).length > 0) {
      console.warn('norole 계정의 qz_profiles 행을 지운 뒤 다시 돌리세요')
      ctx.skip()
    }
    const r = await rest('/qz_contests', {
      token: n1.token,
      body: { title: '[시험] TR-06e', starts_at: new Date(Date.now() + 3_600_000).toISOString(), ends_at: new Date(Date.now() + 5_400_000).toISOString() },
    })
    expect(isRls(r), JSON.stringify(r)).toBe(true)
  })

  test('TR-06c 선택지 3개·5개 문항은 CHECK qz_questions_choices_chk', async () => {
    for (const choices of [['a', 'b', 'c'], ['a', 'b', 'c', 'd', 'e']]) {
      const r = await rest('/qz_questions', { token: s1, body: { contest_id: contestId, ...questionInput({ choices }) } })
      expect(blockOf(r)).toBe('23514')
      expect(JSON.stringify(r.json)).toContain('qz_questions_choices_chk')
    }
  })

  test('TR-06d correct_choice 0, 5는 CHECK', async () => {
    for (const correct_choice of [0, 5]) {
      const r = await rest('/qz_questions', { token: s1, body: { contest_id: contestId, ...questionInput({ correct_choice }) } })
      expect(blockOf(r)).toBe('23514')
      expect(JSON.stringify(r.json)).toContain('qz_questions_correct_choice_chk')
    }
  })
})

describe('R-01, R-07 남의 대회 문항', () => {
  test('TR-01b 응시자1은 출제자1 대회에 문항을 넣을 수 없다(RLS)', async () => {
    const r = await rest('/qz_questions', { token: p1, body: { contest_id: contestId, ...questionInput() } })
    expect(isRls(r), JSON.stringify(r)).toBe(true)
  })

  test('TR-07a 출제자2는 출제자1 대회에 문항을 넣을 수 없다(RLS)', async () => {
    const r = await rest('/qz_questions', { token: s2, body: { contest_id: contestId, ...questionInput() } })
    expect(isRls(r), JSON.stringify(r)).toBe(true)
  })

  test('TR-07b 출제자2의 출제자1 문항 update·delete는 0행이고 문항은 그대로', async () => {
    const before = await rest(`/qz_questions?select=body&id=eq.${questionId}`, { token: s1 })
    // 돌려받는 열은 select=id로 좁힌다. 지정하지 않으면 숨긴 열까지 읽으려다 42501이 난다(DESIGN 4.3절)
    const up = await rest(`/qz_questions?id=eq.${questionId}&select=id`, {
      token: s2,
      method: 'PATCH',
      body: { body: '바꿈' },
      prefer: 'return=representation',
    })
    expect(up.status).toBe(200)
    expect(up.json).toEqual([])
    const del = await rest(`/qz_questions?id=eq.${questionId}&select=id`, { token: s2, method: 'DELETE', prefer: 'return=representation' })
    expect(del.status).toBe(200)
    expect(del.json).toEqual([])
    const after = await rest(`/qz_questions?select=body&id=eq.${questionId}`, { token: s1 })
    expect(after.json).toEqual(before.json)
    expect((after.json as unknown[]).length).toBe(1)
  })

  test('TR-07c 자기 문항의 contest_id를 다른 대회로 update하면 42501', async () => {
    const r = await rest(`/qz_questions?id=eq.${questionId}`, { token: s1, method: 'PATCH', body: { contest_id: otherContestId } })
    expect(blockOf(r)).toBe('42501')
  })

  test('TR-07d 자기 대회의 setter_id를 출제자2로 update하면 42501', async () => {
    const r = await rest(`/qz_contests?id=eq.${contestId}`, { token: s1, method: 'PATCH', body: { setter_id: s2Id } })
    expect(blockOf(r)).toBe('42501')
  })

  test('TR-07 정상: 출제자1은 자기 문항 본문을 고칠 수 있다', async () => {
    const r = await rest(`/qz_questions?id=eq.${questionId}&select=body`, {
      token: s1,
      method: 'PATCH',
      body: { body: '출제자1이 고친 본문' },
      prefer: 'return=representation',
    })
    expect(r.json).toEqual([{ body: '출제자1이 고친 본문' }])
  })
})

describe('R-30 숨긴 열과 자료', () => {
  test('TR-30a anon, 응시자1, 출제자2는 숨긴 열 4개를 select할 수 없다', async () => {
    for (const token of [undefined, p1, s2]) {
      for (const col of HIDDEN_COLS) {
        expect(blockOf(await rest(`/qz_questions?select=${col}`, { token })), col).toBe('42501')
      }
    }
  })

  test('TR-30b 출제자1도 자기 문항의 correct_choice를 직접 select할 수 없다', async () => {
    expect(blockOf(await rest(`/qz_questions?select=correct_choice&id=eq.${questionId}`, { token: s1 }))).toBe('42501')
  })

  test('TR-30e 응시자1, 출제자2에게 출제자1 대회의 자료는 빈 결과', async () => {
    const own = await rest('/qz_contest_sources?on_conflict=contest_id', {
      token: s1,
      body: { contest_id: contestId, body: '출제자1의 자료' },
      prefer: 'resolution=merge-duplicates,return=minimal',
    })
    expect(own.status).toBe(201)
    for (const token of [p1, s2]) {
      const r = await rest(`/qz_contest_sources?select=body&contest_id=eq.${contestId}`, { token })
      expect(r.status).toBe(200)
      expect(r.json).toEqual([])
    }
    const mine = await rest(`/qz_contest_sources?select=body&contest_id=eq.${contestId}`, { token: s1 })
    expect(mine.json).toEqual([{ body: '출제자1의 자료' }])
  })
})

describe('R-37, 직접 쓰기 막힘', () => {
  test('TR-37b 응시자1의 qz_profiles select=*는 자기 행 1개', async () => {
    const r = await rest('/qz_profiles?select=*', { token: p1 })
    expect(r.status).toBe(200)
    expect(r.json).toEqual([expect.objectContaining({ display_name: '응시자1', role: 'player' })])
  })

  test('TR-05b·TR-12c 출제자1, 응시자1은 qz_attempts에 직접 insert할 수 없다', async () => {
    for (const token of [s1, p1]) {
      const r = await rest('/qz_attempts', { token, body: { contest_id: contestId, player_id: s1Id, started_at: new Date().toISOString() } })
      expect(blockOf(r)).toBe('42501')
    }
  })

  test('TR-19b 응시자1은 qz_attempts의 started_at·submitted_at을 update할 수 없다', async () => {
    for (const body of [{ started_at: new Date().toISOString() }, { submitted_at: new Date().toISOString() }]) {
      expect(blockOf(await rest(`/qz_attempts?contest_id=eq.${contestId}`, { token: p1, method: 'PATCH', body }))).toBe('42501')
    }
  })

  test('TR-43g 출제자1은 qz_ai_requests를 select·insert할 수 없다', async () => {
    expect(blockOf(await rest('/qz_ai_requests?select=*', { token: s1 }))).toBe('42501')
    expect(blockOf(await rest('/qz_ai_requests', { token: s1, body: { user_id: s1Id, contest_id: contestId } }))).toBe('42501')
  })
})
