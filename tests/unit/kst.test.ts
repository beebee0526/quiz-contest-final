import { expect, test } from 'vitest'
import { formatKst, KstInputError, parseKstInput } from '@/lib/kst'

// DESIGN 7.1절 표(T-07, C-13). 서버 시간대를 바꿔 돌려도 결과가 같아야 한다(7.3절)
test.each([
  ['2026-12-15T09:00', '2026-12-15T09:00:00+09:00'],
  ['2026-12-15T09:00:00', '2026-12-15T09:00:00+09:00'],
  ['2026-12-15T09:00:00+09:00', '2026-12-15T09:00:00+09:00'],
  ['2026-12-15T00:00:00Z', '2026-12-15T00:00:00Z'],
  [' 2026-12-15T09:00 ', '2026-12-15T09:00:00+09:00'],
])('parseKstInput(%j) → %j', (input, expected) => {
  expect(parseKstInput(input)).toBe(expected)
})

test.each(['2026-02-30T09:00', '2026-12-15 09:00', '2026-12-15T25:00', '2026-12-15T09:60', '2026-13-01T09:00', ''])(
  'parseKstInput(%j)는 KstInputError',
  (input) => {
    expect(() => parseKstInput(input)).toThrow(KstInputError)
  },
)

test('KstInputError의 글은 막힘으로 시작', () => {
  expect(() => parseKstInput('x')).toThrow('막힘: 시각 형식이 맞지 않습니다')
})

test('formatKst는 한국 시각으로 보인다', () => {
  expect(formatKst('2026-12-15T00:00:00Z')).toBe('2026-12-15 09:00')
  expect(formatKst('2026-12-15T09:00:00+09:00')).toBe('2026-12-15 09:00')
  expect(formatKst('2026-12-15T15:30:00Z')).toBe('2026-12-16 00:30')
})

test('process.env.TZ 확인용 출력', () => {
  console.log(`TZ=${process.env.TZ ?? '(없음)'} offset=${new Date('2026-12-15T00:00:00Z').getTimezoneOffset()}`)
})
