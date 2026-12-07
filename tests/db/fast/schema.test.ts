import { describe, expect, test } from 'vitest'
import { blockOf, rest, signIn } from '../../helpers/clients'

describe('스키마와 기본 권한 거두기(PLAN 과제 2.2)', () => {
  test('R-02 anon은 qz_questions를 읽을 수 없다', async () => {
    const r = await rest('/qz_questions?select=id')
    const blocked = r.status === 401 || r.status === 403 || (Array.isArray(r.json) && r.json.length === 0)
    expect(blocked, JSON.stringify(r)).toBe(true)
  })

  // 계획은 qz_contests insert였으나, 과제 2.3에서 그 권한을 주므로 끝까지 막혀 있어야 할 qz_attempts로 본다
  test('S-02 authenticated(setter1)도 qz_attempts에 직접 insert할 수 없다', async () => {
    const { token, userId } = await signIn('setter1')
    const r = await rest('/qz_attempts', {
      token,
      body: { contest_id: '00000000-0000-0000-0000-000000000000', player_id: userId },
    })
    expect(blockOf(r)).toBe('42501')
  })
})
