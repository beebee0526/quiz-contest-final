import { expect, test } from '@playwright/test'
import { myAttempt } from '../helpers/attempts'
import { makeContest } from '../helpers/fixtures'
import { liveContest, login } from './helpers'

// DESIGN 5.2절 응시자 표, 5.3절

test('진행 중 대회에서 player1에게 start-attempt가 보이고, 누르면 응시 화면', async ({ page }) => {
  const id = await liveContest()
  await login(page, 'player1')
  await page.goto(`/contests/${id}`)
  await page.getByTestId('start-attempt').click()
  await expect(page).toHaveURL(new RegExp(`/contests/${id}/attempt$`))
})

test('start-attempt 두 번 눌러도 응시 화면이 열림', async ({ page }) => {
  const id = await liveContest()
  await login(page, 'player2')
  await page.goto(`/contests/${id}`)
  await page.getByTestId('start-attempt').dblclick()
  await expect(page).toHaveURL(new RegExp(`/contests/${id}/attempt$`))
  expect((await myAttempt('player2', id)).contest_id).toBe(id)
})

test("응시한 뒤 대회 화면에는 start-attempt가 없고 '이어 풀기' 링크가 있다", async ({ page }) => {
  const id = await liveContest()
  await login(page, 'player3')
  await page.goto(`/contests/${id}`)
  await page.getByTestId('start-attempt').click()
  await expect(page).toHaveURL(new RegExp(`/contests/${id}/attempt$`))
  await page.goto(`/contests/${id}`)
  await expect(page.getByTestId('start-attempt')).toHaveCount(0)
  const resume = page.getByRole('link', { name: '이어 풀기' })
  await expect(resume).toHaveAttribute('href', `/contests/${id}/attempt`)
  // 이어 풀기에는 표지를 붙이지 않는다(R-18)
  expect(await resume.getAttribute('data-testid')).toBeNull()
})

test('setter1에게는 start-attempt가 없다', async ({ page }) => {
  const id = await liveContest()
  await login(page, 'setter1')
  await page.goto(`/contests/${id}`)
  await expect(page.getByTestId('leaderboard-link')).toBeVisible()
  await expect(page.getByTestId('start-attempt')).toHaveCount(0)
  await login(page, 'setter2')
  await page.goto(`/contests/${id}`)
  await expect(page.getByTestId('leaderboard-link')).toBeVisible()
  await expect(page.getByTestId('start-attempt')).toHaveCount(0)
})

test("승인 문항 4개 대회에서 start-attempt를 누르면 result가 '막힘'", async ({ page }) => {
  const id = await liveContest({ approved: 4 })
  await login(page, 'player1')
  await page.goto(`/contests/${id}`)
  await page.getByTestId('start-attempt').click()
  await expect(page.getByTestId('result')).toHaveText('막힘: 승인 문항이 5~20개일 때만 응시할 수 있습니다')
  await expect(page).toHaveURL(new RegExp(`/contests/${id}$`))
})

test("시작 전 대회의 응시자에게는 start-attempt 없이 '응시 기간이 아닙니다'", async ({ page }) => {
  const id = await makeContest('setter1', { startsInSec: 600, minutes: 30 })
  await login(page, 'player1')
  await page.goto(`/contests/${id}`)
  await expect(page.getByTestId('leaderboard-link')).toBeVisible()
  await expect(page.getByTestId('start-attempt')).toHaveCount(0)
  await expect(page.locator('main')).toContainText('응시 기간이 아닙니다')
})

test('외부인에게는 start-attempt가 없다', async ({ page }) => {
  const id = await liveContest()
  await page.goto(`/contests/${id}`)
  await expect(page.getByTestId('leaderboard-link')).toBeVisible()
  await expect(page.getByTestId('start-attempt')).toHaveCount(0)
})
