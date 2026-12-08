import { expect, test } from 'vitest'
import { toBlocked } from '@/lib/db-errors'

// DESIGN 4.8절 표(R-41, S-10)
const TABLE: [string, string][] = [
  ['QZ_LOGIN', '로그인이 필요합니다'],
  ['QZ_BAD_ROLE', '역할은 출제자나 응시자만 고를 수 있습니다'],
  ['QZ_BAD_NAME', '표시 이름은 1~30자여야 합니다'],
  ['QZ_ROLE_SET', '역할은 이미 정해져 바꿀 수 없습니다'],
  ['QZ_NOT_SETTER', '출제자만 할 수 있습니다'],
  ['QZ_NOT_PLAYER', '응시자만 응시할 수 있습니다'],
  ['QZ_NOT_OWNER', '이 대회의 출제자만 할 수 있습니다'],
  ['QZ_NO_CONTEST', '대회를 찾을 수 없습니다'],
  ['QZ_OWN_CONTEST', '자기가 만든 대회에는 응시할 수 없습니다'],
  ['QZ_START_IN_PAST', '시작 시각은 지금 이후여야 합니다'],
  ['QZ_STARTED', '대회가 시작되어 바꿀 수 없습니다'],
  ['QZ_IMMUTABLE', '바꿀 수 없는 값입니다'],
  ['QZ_ALREADY_APPROVED', '이미 승인한 문항입니다'],
  ['QZ_NOT_APPROVED', '승인하지 않은 문항입니다'],
  ['QZ_APPROVED_LOCKED', '승인한 문항은 승인을 취소한 뒤 고칠 수 있습니다'],
  ['QZ_BLANK_CHOICE', '빈 선택지가 있습니다'],
  ['QZ_DUP_CHOICE', '선택지 4개가 서로 달라야 합니다'],
  ['QZ_NO_EVIDENCE', '근거 문장을 넣어야 합니다'],
  ['QZ_NO_EVIDENCE_SOURCE', '근거의 출처를 넣어야 합니다'],
  ['QZ_NO_CRITERION', '최상급 표현이 있어 판단 기준을 넣어야 합니다'],
  ['QZ_EVIDENCE_NOT_IN_SOURCE', '근거 문장이 저장한 자료에 없습니다'],
  ['QZ_SOURCE_BREAKS_EVIDENCE', '승인한 문항의 근거 문장이 새 자료에 없습니다'],
  ['QZ_AI_QUOTA', 'AI 초안은 10분에 5번까지 만들 수 있습니다'],
  ['QZ_NOT_STARTED', '아직 응시 기간이 아닙니다'],
  ['QZ_ENDED', '응시 기간이 끝났습니다'],
  ['QZ_ALREADY_ATTEMPTED', '이미 응시한 대회입니다'],
  ['QZ_BAD_QUESTION_COUNT', '승인 문항이 5~20개일 때만 응시할 수 있습니다'],
  ['QZ_NO_ATTEMPT', '응시 기록이 없습니다'],
  ['QZ_ALREADY_SUBMITTED', '이미 냈습니다'],
  ['QZ_NOT_SUBMITTED', '아직 내지 않았습니다'],
  ['QZ_BAD_ANSWERS', '답안 형식이 맞지 않습니다'],
]

test.each(TABLE)('%s → 막힘: %s', (code, text) => {
  expect(toBlocked({ code: 'P0001', message: code })).toBe(`막힘: ${text}`)
})

test('대회 길이 CHECK는 제약 이름으로 문구를 고른다', () => {
  const err = { code: '23514', message: 'new row for relation "qz_contests" violates check constraint "qz_contests_length_chk"' }
  expect(toBlocked(err)).toBe('막힘: 대회 길이는 6분 이상 24시간 이하여야 합니다')
})

test('선택지 CHECK', () => {
  const err = { code: '23514', message: 'new row for relation "qz_questions" violates check constraint "qz_questions_choices_chk"' }
  expect(toBlocked(err)).toBe('막힘: 선택지는 4개이고 각각 200자 이하여야 합니다')
})

test('42501은 막힘: 권한이 없습니다', () => {
  expect(toBlocked({ code: '42501', message: 'permission denied for table qz_attempts' })).toBe('막힘: 권한이 없습니다')
})

test('RLS 위반 메시지도 막힘: 권한이 없습니다', () => {
  const err = { code: '42501', message: 'new row violates row-level security policy for table "qz_contests"' }
  expect(toBlocked(err)).toBe('막힘: 권한이 없습니다')
  expect(toBlocked({ message: 'new row violates row-level security policy' })).toBe('막힘: 권한이 없습니다')
})

test('모르는 오류, 빈 오류는 막힘: 요청을 처리하지 못했습니다', () => {
  expect(toBlocked({ code: 'XX000', message: 'boom' })).toBe('막힘: 요청을 처리하지 못했습니다')
  expect(toBlocked({ code: 'P0001', message: 'QZ_NO_SUCH_CODE' })).toBe('막힘: 요청을 처리하지 못했습니다')
  expect(toBlocked(null)).toBe('막힘: 요청을 처리하지 못했습니다')
  expect(toBlocked(undefined)).toBe('막힘: 요청을 처리하지 못했습니다')
})

test('결과 글에 원래 message가 들어가지 않는다(S-10)', () => {
  const secret = '정답은 서울입니다'
  for (const code of ['P0001', '23514', '42501', 'XX000', undefined]) {
    const out = toBlocked({ code, message: `QZ_STARTED ${secret}`, details: secret })
    expect(out.startsWith('막힘: ')).toBe(true)
    expect(out).not.toContain(secret)
  }
})
