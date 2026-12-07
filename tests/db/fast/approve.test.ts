import { beforeAll, describe, expect, test } from 'vitest'
import { blockOf, rest, rpc, signIn } from '../../helpers/clients'
import { addApproved, addQuestion, DEFAULT_EVIDENCE, DEFAULT_SOURCE, makeContest, saveSource, type QuestionInput } from '../../helpers/fixtures'

// 승인 검사(R-08, R-45~R-48), 출제자 문항 읽기(R-30). DESIGN 4.5절.

type SetterRow = { id: string; approved: boolean; correct_choice: number; criterion: string; evidence: string; evidence_source: string }

let s1 = ''
let s2 = ''
let contestId = ''

const approve = (id: string, token = s1) => rpc('qz_approve_question', { p_question_id: id }, token)
const unapprove = (id: string, token = s1) => rpc('qz_unapprove_question', { p_question_id: id }, token)
/** 문항을 넣고 승인해 본다. 막힌 까닭(또는 null)을 돌려준다. */
const tryApprove = async (q: Partial<QuestionInput>) => blockOf(await approve(await addQuestion('setter1', contestId, q)))

beforeAll(async () => {
  s1 = (await signIn('setter1')).token
  s2 = (await signIn('setter2')).token
  contestId = await makeContest('setter1', { startsInSec: 3600, minutes: 30 })
  await saveSource('setter1', contestId, DEFAULT_SOURCE)
})

describe('R-08 승인', () => {
  test('TR-08c 규칙을 지킨 초안을 승인하면 qz_setter_questions에서 approved = true', async () => {
    const id = await addQuestion('setter1', contestId)
    const r = await approve(id)
    expect(blockOf(r), JSON.stringify(r.json)).toBeNull()
    const rows = (await rpc('qz_setter_questions', { p_contest_id: contestId }, s1)).json as SetterRow[]
    expect(rows.find((q) => q.id === id)?.approved).toBe(true)
  })

  test('TR-08d 승인한 문항의 body update는 QZ_APPROVED_LOCKED', async () => {
    const [id] = await addApproved('setter1', contestId, 1)
    expect(blockOf(await rest(`/qz_questions?id=eq.${id}`, { token: s1, method: 'PATCH', body: { body: '바꿈' } }))).toBe('QZ_APPROVED_LOCKED')
  })

  test('TR-08e 승인 취소 뒤 body update, 다시 승인은 된다', async () => {
    const [id] = await addApproved('setter1', contestId, 1)
    expect(blockOf(await unapprove(id))).toBeNull()
    const up = await rest(`/qz_questions?id=eq.${id}&select=body`, {
      token: s1,
      method: 'PATCH',
      body: { body: '취소 뒤 고친 본문' },
      prefer: 'return=representation',
    })
    expect(up.json).toEqual([{ body: '취소 뒤 고친 본문' }])
    expect(blockOf(await approve(id))).toBeNull()
  })

  test('TR-08 이미 승인한 문항은 QZ_ALREADY_APPROVED, 승인 안 한 문항의 취소는 QZ_NOT_APPROVED', async () => {
    const [a] = await addApproved('setter1', contestId, 1)
    const b = await addQuestion('setter1', contestId)
    expect(blockOf(await approve(a))).toBe('QZ_ALREADY_APPROVED')
    expect(blockOf(await unapprove(b))).toBe('QZ_NOT_APPROVED')
  })

  test('TR-07 출제자2는 출제자1 문항을 승인·승인 취소할 수 없다(QZ_NOT_OWNER)', async () => {
    const id = await addQuestion('setter1', contestId)
    expect(blockOf(await approve(id, s2))).toBe('QZ_NOT_OWNER')
    expect(blockOf(await unapprove(id, s2))).toBe('QZ_NOT_OWNER')
  })

  test('TR-13d 21번째 문항도 승인된다(승인 수 상한 없음, C-15)', async () => {
    const c = await makeContest('setter1', { startsInSec: 3600, minutes: 30 })
    const ids = await addApproved('setter1', c, 21)
    expect(ids.length).toBe(21)
    const rows = (await rpc('qz_setter_questions', { p_contest_id: c }, s1)).json as SetterRow[]
    expect(rows.filter((q) => q.approved).length).toBe(21)
  })
})

describe('R-30 출제자 문항 읽기', () => {
  test('TR-30c 출제자1은 qz_setter_questions로 정답·기준·근거·출처를 읽는다', async () => {
    const id = await addQuestion('setter1', contestId, { correct_choice: 3, criterion: '기준 글' })
    const rows = (await rpc('qz_setter_questions', { p_contest_id: contestId }, s1)).json as SetterRow[]
    expect(rows.find((q) => q.id === id)).toMatchObject({
      correct_choice: 3,
      criterion: '기준 글',
      evidence: DEFAULT_EVIDENCE,
      evidence_source: '시험용 자료',
    })
  })

  test('TR-30d 출제자2의 qz_setter_questions(출제자1 대회)는 QZ_NOT_OWNER', async () => {
    expect(blockOf(await rpc('qz_setter_questions', { p_contest_id: contestId }, s2))).toBe('QZ_NOT_OWNER')
  })
})

describe('R-45 판단 기준', () => {
  test('TR-45a 본문에 「가장」이 있고 기준이 공백뿐이면 QZ_NO_CRITERION', async () => {
    expect(await tryApprove({ body: '가장 큰 것은?', criterion: '   ' })).toBe('QZ_NO_CRITERION')
  })

  test('TR-45b 선택지 하나에만 「최소」가 있고 기준이 빈 글이면 QZ_NO_CRITERION', async () => {
    expect(await tryApprove({ choices: ['최소 값', '나', '다', '라'], criterion: '' })).toBe('QZ_NO_CRITERION')
  })

  test('TR-45c 여섯 낱말 각각, 기준이 있으면 승인된다', async () => {
    for (const w of ['가장', '최초', '최고', '제일', '최대', '최소']) {
      expect(await tryApprove({ body: `${w} 알맞은 것은?`, criterion: '자료의 표 기준' }), w).toBeNull()
    }
  })

  test('TR-45d 승인 뒤 본문에 「최초」를 더하면 QZ_APPROVED_LOCKED', async () => {
    const [id] = await addApproved('setter1', contestId, 1)
    const r = await rest(`/qz_questions?id=eq.${id}`, { token: s1, method: 'PATCH', body: { body: '최초의 것은?' } })
    expect(blockOf(r)).toBe('QZ_APPROVED_LOCKED')
  })
})

describe('R-46, R-47 근거', () => {
  test('TR-46a 근거가 빈 글이면 QZ_NO_EVIDENCE', async () => {
    expect(await tryApprove({ evidence: '  ' })).toBe('QZ_NO_EVIDENCE')
  })

  test('TR-46b 자료에 없는 근거는 QZ_EVIDENCE_NOT_IN_SOURCE', async () => {
    expect(await tryApprove({ evidence: '자료에 없는 문장이다.' })).toBe('QZ_EVIDENCE_NOT_IN_SOURCE')
  })

  test('TR-46c 자료 없이 근거만 있으면 QZ_EVIDENCE_NOT_IN_SOURCE', async () => {
    const c = await makeContest('setter1', { startsInSec: 3600, minutes: 30 })
    const id = await addQuestion('setter1', c)
    expect(blockOf(await approve(id))).toBe('QZ_EVIDENCE_NOT_IN_SOURCE')
  })

  test('TR-46d 자료와 줄바꿈·앞뒤 공백만 다른 근거는 승인된다(C-06)', async () => {
    await saveSource('setter1', contestId, `${DEFAULT_SOURCE}\n줄이\n  나뉜 근거   문장.`)
    expect(await tryApprove({ evidence: '  줄이 나뉜\n근거 문장.\n' })).toBeNull()
  })

  test('TR-46e 자료와 문장 부호 하나가 다른 근거는 QZ_EVIDENCE_NOT_IN_SOURCE', async () => {
    expect(await tryApprove({ evidence: DEFAULT_EVIDENCE.replace('.', '!') })).toBe('QZ_EVIDENCE_NOT_IN_SOURCE')
  })

  test('TR-46f 승인 뒤 자료에서 그 근거를 지우면 QZ_SOURCE_BREAKS_EVIDENCE', async () => {
    const c = await makeContest('setter1', { startsInSec: 3600, minutes: 30 })
    await addApproved('setter1', c, 1)
    const r = await rest(`/qz_contest_sources?contest_id=eq.${c}`, { token: s1, method: 'PATCH', body: { body: '근거가 빠진 자료' } })
    expect(blockOf(r)).toBe('QZ_SOURCE_BREAKS_EVIDENCE')
  })

  test('TR-47a 출처가 빈 글이거나 공백뿐이면 QZ_NO_EVIDENCE_SOURCE', async () => {
    expect(await tryApprove({ evidence_source: '' })).toBe('QZ_NO_EVIDENCE_SOURCE')
    expect(await tryApprove({ evidence_source: '   ' })).toBe('QZ_NO_EVIDENCE_SOURCE')
  })
})

describe('R-48 선택지', () => {
  test('TR-48a 「서울」과 「서울 」은 같은 선택지(QZ_DUP_CHOICE)', async () => {
    expect(await tryApprove({ choices: ['서울', '서울 ', '부산', '대구'] })).toBe('QZ_DUP_CHOICE')
  })

  test('TR-48b 빈 선택지는 QZ_BLANK_CHOICE', async () => {
    expect(await tryApprove({ choices: ['서울', ' ', '부산', '대구'] })).toBe('QZ_BLANK_CHOICE')
  })

  test('TR-48c 모두 다른 선택지는 승인된다', async () => {
    expect(await tryApprove({ choices: ['서울', '부산', '대구', '광주'] })).toBeNull()
  })
})
