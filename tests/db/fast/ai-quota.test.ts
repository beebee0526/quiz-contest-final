import { describe, expect, test } from 'vitest'
import { blockOf, rpc, signIn } from '../../helpers/clients'
import { makeContest } from '../../helpers/fixtures'

// R-43 qz_ai_take_quota(DESIGN 4.5절): 출제자, 자기 대회, 시작 전, 10분에 5번.
// 횟수 시험은 출제자2로 한다. 출제자1은 화면 시험의 AI 초안(기본 기능 ⑧)에 쓰기 때문이다.

describe('R-43 AI 초안 횟수', () => {
  test('TR-43b 응시자1은 QZ_NOT_SETTER', async () => {
    const c = await makeContest('setter1', { startsInSec: 3600, minutes: 30 })
    const { token } = await signIn('player1')
    expect(blockOf(await rpc('qz_ai_take_quota', { p_contest_id: c }, token))).toBe('QZ_NOT_SETTER')
  })

  test('TR-43c 출제자2가 출제자1 대회로 부르면 QZ_NOT_OWNER', async () => {
    const c = await makeContest('setter1', { startsInSec: 3600, minutes: 30 })
    const { token } = await signIn('setter2')
    expect(blockOf(await rpc('qz_ai_take_quota', { p_contest_id: c }, token))).toBe('QZ_NOT_OWNER')
  })

  test('TR-43f 최근 10분 안의 6번째 호출은 QZ_AI_QUOTA', async () => {
    const c = await makeContest('setter2', { startsInSec: 3600, minutes: 30 })
    const { token } = await signIn('setter2')
    const results: (string | null)[] = []
    for (let i = 0; i < 6; i++) results.push(blockOf(await rpc('qz_ai_take_quota', { p_contest_id: c }, token)))
    // 10분 안에 이 시험을 다시 돌리면 앞의 성공 수가 5보다 적다. 성공 뒤에 막힘만 이어지는지, 마지막이 막힘인지 본다
    const firstBlock = results.indexOf('QZ_AI_QUOTA')
    expect(firstBlock, JSON.stringify(results)).toBeGreaterThanOrEqual(0)
    expect(results.slice(0, firstBlock).every((r) => r === null), JSON.stringify(results)).toBe(true)
    expect(results.slice(firstBlock).every((r) => r === 'QZ_AI_QUOTA'), JSON.stringify(results)).toBe(true)
    expect(firstBlock).toBeLessThanOrEqual(5)
    console.info(`TR-43f 결과: ${JSON.stringify(results)}`)
  })
})
