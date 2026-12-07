import { describe, expect, test } from 'vitest'
import { blockOf, rest, rpc, signIn, type AccountKey } from '../../helpers/clients'

// 역할(R-03, R-04)과 anon의 함수 호출(R-02, S-03). DESIGN 4.5절 qz_set_role.

const UUID0 = '00000000-0000-0000-0000-000000000000'

/** norole 계정에 이미 역할이 있으면 안내하고 true. */
async function alreadyHasRole(key: AccountKey): Promise<boolean> {
  const { token } = await signIn(key)
  const r = await rest('/qz_profiles?select=role', { token })
  if ((r.json as unknown[]).length > 0) {
    console.warn(`${key}: norole 계정의 qz_profiles 행을 지운 뒤 다시 돌리세요`)
    return true
  }
  return false
}

describe('R-02, S-03 anon의 함수 호출', () => {
  test('TR-02d anon은 로그인이 필요한 함수를 하나도 실행할 수 없다', async () => {
    const calls: [string, Record<string, unknown>][] = [
      ['qz_set_role', { p_role: 'player', p_display_name: 'x' }],
      ['qz_start_attempt', { p_contest_id: UUID0 }],
      ['qz_submit_attempt', { p_contest_id: UUID0, p_answers: {} }],
      ['qz_approve_question', { p_question_id: UUID0 }],
      ['qz_my_answers', { p_contest_id: UUID0 }],
      ['qz_contest_attempts', { p_contest_id: UUID0 }],
      ['qz_setter_questions', { p_contest_id: UUID0 }],
      ['qz_ai_take_quota', { p_contest_id: UUID0 }],
    ]
    for (const [name, args] of calls) {
      const r = await rpc(name, args)
      expect([401, 403, 404], `${name} ${JSON.stringify(r.json)}`).toContain(r.status)
    }
  })

  test('TS-03c 내부 함수(norm_ws, time_limit)는 anon·응시자1 모두 404', async () => {
    const p1 = (await signIn('player1')).token
    for (const token of [undefined, p1]) {
      expect((await rpc('norm_ws', { t: 'a' }, token)).status).toBe(404)
      expect((await rpc('time_limit', {}, token)).status).toBe(404)
    }
  })
})

describe('R-03, R-04 역할', () => {
  test('TR-04d 출제자1과 응시자1의 프로필은 PRD 9.3절과 같다', async () => {
    const s1 = await rest('/qz_profiles?select=display_name,role', { token: (await signIn('setter1')).token })
    const p1 = await rest('/qz_profiles?select=display_name,role', { token: (await signIn('player1')).token })
    expect(s1.json).toEqual([{ display_name: '출제자1', role: 'setter' }])
    expect(p1.json).toEqual([{ display_name: '응시자1', role: 'player' }])
  })

  test('TR-04a 역할 없는 norole1의 admin 역할 요청은 QZ_BAD_ROLE이고 역할은 그대로 없다', async (ctx) => {
    if (await alreadyHasRole('norole1')) return ctx.skip()
    const { token } = await signIn('norole1')
    expect(blockOf(await rpc('qz_set_role', { p_role: 'admin', p_display_name: '시험계정1' }, token))).toBe('QZ_BAD_ROLE')
    expect(blockOf(await rpc('qz_set_role', { p_role: 'player', p_display_name: '   ' }, token))).toBe('QZ_BAD_NAME')
    expect((await rest('/qz_profiles?select=role', { token })).json).toEqual([])
  })

  test('TR-03a norole1이 역할을 정하면 다시 정할 수 없다', async (ctx) => {
    if (await alreadyHasRole('norole1')) return ctx.skip()
    const { token } = await signIn('norole1')
    const first = await rpc('qz_set_role', { p_role: 'player', p_display_name: '시험계정1' }, token)
    expect(first.status).toBe(200)
    expect(first.json).toBe('player')
    expect(blockOf(await rpc('qz_set_role', { p_role: 'setter', p_display_name: '시험계정1' }, token))).toBe('QZ_ROLE_SET')
    expect((await rest('/qz_profiles?select=role', { token })).json).toEqual([{ role: 'player' }])
  })

  test('TR-03b norole2의 동시 요청 두 개 가운데 하나만 성공한다', async (ctx) => {
    if (await alreadyHasRole('norole2')) return ctx.skip()
    const { token } = await signIn('norole2')
    const rs = await Promise.all([
      rpc('qz_set_role', { p_role: 'setter', p_display_name: '시험계정2' }, token),
      rpc('qz_set_role', { p_role: 'player', p_display_name: '시험계정2' }, token),
    ])
    const okOnes = rs.filter((r) => r.status === 200)
    expect(okOnes.length).toBe(1)
    expect(rs.map(blockOf).filter((b) => b !== null)).toEqual(['QZ_ROLE_SET'])
    expect((await rest('/qz_profiles?select=role', { token })).json).toEqual([{ role: okOnes[0].json }])
  })

  test('TR-03c 응시자1은 자기 역할을 update할 수 없다(42501)', async () => {
    const { token, userId } = await signIn('player1')
    expect(blockOf(await rest(`/qz_profiles?user_id=eq.${userId}`, { token, method: 'PATCH', body: { role: 'setter' } }))).toBe('42501')
  })

  test('TR-03d 응시자1은 자기 프로필을 delete할 수 없다(42501)', async () => {
    const { token, userId } = await signIn('player1')
    expect(blockOf(await rest(`/qz_profiles?user_id=eq.${userId}`, { token, method: 'DELETE' }))).toBe('42501')
  })

  test('TR-03e 응시자1의 qz_set_role(setter)는 QZ_ROLE_SET', async () => {
    const { token } = await signIn('player1')
    expect(blockOf(await rpc('qz_set_role', { p_role: 'setter', p_display_name: '응시자1' }, token))).toBe('QZ_ROLE_SET')
  })

  test('TR-04b 응시자1은 응시자2의 프로필을 insert할 수 없다(42501)', async () => {
    const { token } = await signIn('player1')
    const p2 = await signIn('player2')
    const r = await rest('/qz_profiles', { token, body: { user_id: p2.userId, display_name: '가짜', role: 'setter' } })
    expect(blockOf(r)).toBe('42501')
  })
})
