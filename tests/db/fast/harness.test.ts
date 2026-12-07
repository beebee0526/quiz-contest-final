import { describe, expect, test } from 'vitest'
import { ACCOUNT_KEYS, signIn } from '../../helpers/clients'
import { dbNow } from '../../helpers/fixtures'

describe('DB 시험 도우미(PLAN 과제 2.1)', () => {
  test('계정 7개 모두 로그인된다', async () => {
    for (const key of ACCOUNT_KEYS) {
      const s = await signIn(key)
      expect(s.userId, key).toMatch(/^[0-9a-f-]{36}$/)
      expect(s.token, key).toBeTruthy()
    }
  })

  test('anon으로 qz_server_now가 지금 ±60초', async () => {
    const t = await dbNow()
    expect(Math.abs(t.getTime() - Date.now())).toBeLessThan(60_000)
  })
})
