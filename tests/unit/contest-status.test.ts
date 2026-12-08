import { expect, test } from 'vitest'
import { contestStatus } from '@/lib/contest-status'

const c = { starts_at: '2026-12-15T09:00:00+09:00', ends_at: '2026-12-15T09:30:00+09:00' }

test.each([
  ['2026-12-15T08:59:59+09:00', '시작 전'],
  ['2026-12-15T09:00:00+09:00', '진행 중'],
  ['2026-12-15T09:29:59+09:00', '진행 중'],
  ['2026-12-15T09:30:00+09:00', '끝남'],
])('DB 시각 %s → %s', (now, expected) => {
  expect(contestStatus(c, new Date(now))).toBe(expected)
})
