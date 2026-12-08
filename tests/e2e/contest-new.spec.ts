import { expect, test, type Page } from '@playwright/test'
import { ok, rest, signIn } from '../helpers/clients'
import { dbNow, tail } from '../helpers/fixtures'
import { login } from './helpers'

// DESIGN 5.2절 `/`, `/contests/new`, 7장(T-07)

/** Date → datetime-local 칸에 넣을 한국 시각 'YYYY-MM-DDTHH:MM' */
function kstLocal(d: Date): string {
  return new Date(d.getTime() + 9 * 3600_000).toISOString().slice(0, 16)
}

/** contest-new에서 칸을 채운다. 시각은 DB 시각 기준이다. */
async function fillContest(page: Page, opts: { title: string; startsInMin: number; minutes: number }) {
  const now = await dbNow()
  const starts = kstLocal(new Date(now.getTime() + opts.startsInMin * 60_000))
  const ends = kstLocal(new Date(now.getTime() + (opts.startsInMin + opts.minutes) * 60_000))
  await page.getByTestId('contest-title').fill(opts.title)
  await page.getByTestId('contest-starts').fill(starts)
  await page.getByTestId('contest-ends').fill(ends)
  return { starts, ends }
}

test('setter1이 contest-new → 칸 채움 → contest-save 하면 대회 화면이 열리고 첫 화면 목록에 contest-link가 생긴다', async ({ page }) => {
  await login(page, 'setter1')
  await page.getByTestId('contest-new').click()
  await expect(page).toHaveURL(/\/contests\/new$/)
  const title = `[시험] 개최 ${tail()}`
  await fillContest(page, { title, startsInMin: 10, minutes: 30 })
  await page.getByTestId('contest-save').click()
  await expect(page).toHaveURL(/\/contests\/[0-9a-f-]{36}$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
  await page.goto('/')
  await expect(page.getByTestId('contest-link').filter({ hasText: title })).toHaveCount(1)
})

test('T-07 contest-starts에 넣은 한국 시각이 대회 화면에 같은 시각으로 보이고, DB의 starts_at이 그 한국 시각', async ({ page }) => {
  await login(page, 'setter1')
  await page.goto('/contests/new')
  const { starts, ends } = await fillContest(page, { title: `[시험] 시각 ${tail()}`, startsInMin: 15, minutes: 20 })
  await page.getByTestId('contest-save').click()
  await expect(page).toHaveURL(/\/contests\/[0-9a-f-]{36}$/)
  await expect(page.locator('main')).toContainText(starts.replace('T', ' '))
  await expect(page.locator('main')).toContainText(ends.replace('T', ' '))
  await expect(page.locator('main')).toContainText('한국 시각')

  const id = page.url().split('/').pop()
  const { token } = await signIn('setter1')
  const [row] = ok<{ starts_at: string }[]>(await rest(`/qz_contests?id=eq.${id}&select=starts_at`, { token }), '대회 읽기')
  expect(new Date(row.starts_at).getTime()).toBe(Date.parse(`${starts}:00+09:00`))
})

test("길이 5분이면 result가 '막힘'", async ({ page }) => {
  await login(page, 'setter1')
  await page.goto('/contests/new')
  await fillContest(page, { title: `[시험] 짧음 ${tail()}`, startsInMin: 10, minutes: 5 })
  await page.getByTestId('contest-save').click()
  await expect(page.getByTestId('result')).toHaveText('막힘: 대회 길이는 6분 이상 24시간 이하여야 합니다')
  await expect(page).toHaveURL(/\/contests\/new$/)
  // 막힌 뒤에도 넣은 값이 남아 고쳐서 다시 낼 수 있다
  await expect(page.getByTestId('contest-title')).toHaveValue(/^\[시험\] 짧음 /)
})

test("지난 시각이면 result가 '막힘'", async ({ page }) => {
  await login(page, 'setter1')
  await page.goto('/contests/new')
  await fillContest(page, { title: `[시험] 지난 ${tail()}`, startsInMin: -10, minutes: 30 })
  await page.getByTestId('contest-save').click()
  await expect(page.getByTestId('result')).toHaveText(/^막힘: /)
  await expect(page).toHaveURL(/\/contests\/new$/)
})

test('player1에게는 contest-new가 없다', async ({ page }) => {
  await login(page, 'player1')
  await expect(page.getByTestId('contest-new')).toHaveCount(0)
  await page.goto('/contests/new')
  await expect(page.getByTestId('contest-title')).toHaveCount(0)
  await expect(page.locator('main')).toContainText('출제자만 대회를 열 수 있습니다')
})

test('외부인에게도 contest-link가 보인다', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('login-email')).toBeVisible()
  await expect(page.getByTestId('contest-link').first()).toBeVisible()
  await expect(page.getByTestId('contest-new')).toHaveCount(0)
})
