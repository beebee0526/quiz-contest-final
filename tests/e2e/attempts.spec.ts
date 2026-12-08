import { expect, test } from '@playwright/test'
import { answers, sheetOf, token } from '../helpers/attempts'
import { ok, rpc } from '../helpers/clients'
import { liveContest, login } from './helpers'

// DESIGN 5.2절 `/contests/[id]/attempts`, R-28, R-29, C-08

test("출제자 대회 화면에 글자가 '응시 목록'인 링크가 있고, 목록의 응시마다 leave-count(숫자만)", async ({ page }) => {
  const id = await liveContest()
  // player1: 두 번 떠났다가 냄, player2: 떠나지 않고 아직 내지 않음
  const t1 = await token('player1')
  ok(await rpc('qz_start_attempt', { p_contest_id: id }, t1), '응시 시작 1')
  ok(await rpc('qz_record_leave', { p_contest_id: id }, t1), '이탈 1')
  ok(await rpc('qz_record_leave', { p_contest_id: id }, t1), '이탈 2')
  ok(await rpc('qz_submit_attempt', { p_contest_id: id, p_answers: answers(await sheetOf('player1', id), 3) }, t1), '제출 1')
  ok(await rpc('qz_start_attempt', { p_contest_id: id }, await token('player2')), '응시 시작 2')

  await login(page, 'setter1')
  await page.goto(`/contests/${id}`)
  await page.getByRole('link', { name: '응시 목록', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/contests/${id}/attempts$`))
  const counts = page.getByTestId('leave-count')
  await expect(counts).toHaveCount(2)
  for (const t of await counts.allInnerTexts()) expect(t).toMatch(/^\d+$/)
  // 시작한 순서: player1, player2
  await expect(counts.nth(0)).toHaveText('2')
  await expect(counts.nth(1)).toHaveText('0')
  // 이메일과 개별 답안은 보이지 않는다(C-08)
  expect(await page.locator('main').innerText()).not.toContain('@')
})

test("setter2가 setter1 대회의 /attempts를 열면 표 없이 result가 '막힘'", async ({ page }) => {
  const id = await liveContest()
  await login(page, 'setter2')
  await page.goto(`/contests/${id}/attempts`)
  await expect(page.getByTestId('result')).toHaveText('막힘: 이 대회의 출제자만 할 수 있습니다')
  await expect(page.locator('table')).toHaveCount(0)
  await expect(page.getByTestId('leave-count')).toHaveCount(0)
})

test("player1에게는 '응시 목록' 링크가 없다", async ({ page }) => {
  const id = await liveContest()
  await login(page, 'player1')
  await page.goto(`/contests/${id}`)
  await expect(page.getByTestId('leaderboard-link')).toBeVisible()
  await expect(page.getByRole('link', { name: '응시 목록' })).toHaveCount(0)
  await page.goto(`/contests/${id}/attempts`)
  await expect(page.getByTestId('result')).toHaveText(/^막힘: /)
  await expect(page.getByTestId('leave-count')).toHaveCount(0)
})
