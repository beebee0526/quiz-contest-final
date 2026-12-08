import { expect, test } from '@playwright/test'
import { answers, sheetOf, token } from '../helpers/attempts'
import { ok, rest, rpc, type AccountKey } from '../helpers/clients'
import { liveContest } from './helpers'

// DESIGN 5.2절 `/contests/[id]/leaderboard`, R-26, R-36~R-39

async function submit(key: AccountKey, id: string, first: number) {
  const t = await token(key)
  ok(await rpc('qz_start_attempt', { p_contest_id: id }, t), '응시 시작')
  ok(await rpc('qz_submit_attempt', { p_contest_id: id, p_answers: answers(await sheetOf(key, id), first) }, t), '제출')
}

async function nameOf(key: AccountKey): Promise<string> {
  const [p] = ok<{ display_name: string }[]>(await rest('/qz_profiles?select=display_name', { token: await token(key) }), '이름')
  return p.display_name
}

async function titleOf(id: string): Promise<string> {
  const [c] = ok<{ title: string }[]>(await rest(`/qz_contests?id=eq.${id}&select=title`), '제목')
  return c.title
}

test('기본 기능 ⑤: 제출한 응시자가 leaderboard-row에 있고 rank·score·elapsed가 숫자만, 점수 높은 순', async ({ page }) => {
  const id = await liveContest()
  await submit('player1', id, 2)
  await submit('player2', id, 4)
  await page.goto(`/contests/${id}/leaderboard`)
  const rows = page.getByTestId('leaderboard-row')
  await expect(rows).toHaveCount(2)
  for (let i = 0; i < 2; i++) {
    for (const t of ['rank', 'score', 'elapsed']) await expect(rows.nth(i).getByTestId(t)).toHaveText(/^\d+$/)
  }
  await expect(rows.nth(0).getByTestId('name')).toHaveText(await nameOf('player2'))
  await expect(rows.nth(0).getByTestId('rank')).toHaveText('1')
  await expect(rows.nth(0).getByTestId('score')).toHaveText('4')
  await expect(rows.nth(1).getByTestId('name')).toHaveText(await nameOf('player1'))
  await expect(rows.nth(1).getByTestId('rank')).toHaveText('2')
  await expect(rows.nth(1).getByTestId('score')).toHaveText('2')
})

test('기본 기능 ⑥: 외부인이 첫 화면 → contest-link → leaderboard-link → leaderboard-row', async ({ page }) => {
  const id = await liveContest()
  await submit('player3', id, 5)
  const title = await titleOf(id)
  await page.goto('/')
  await expect(page.getByTestId('login-email')).toBeVisible()
  await page.getByTestId('contest-link').filter({ hasText: title }).click()
  await expect(page).toHaveURL(new RegExp(`/contests/${id}$`))
  await page.getByTestId('leaderboard-link').click()
  await expect(page).toHaveURL(new RegExp(`/contests/${id}/leaderboard$`))
  await expect(page.getByTestId('leaderboard-row')).toHaveCount(1)
  await expect(page.getByTestId('leaderboard-row').getByTestId('score')).toHaveText('5')
})

test('순위표에 이메일(@)이 없다, 행이 없으면 안내', async ({ page }) => {
  const id = await liveContest()
  await page.goto(`/contests/${id}/leaderboard`)
  await expect(page.getByTestId('leaderboard-row')).toHaveCount(0)
  await expect(page.locator('main')).toContainText('아직 순위가 없습니다')
  await submit('player1', id, 1)
  await page.reload()
  await expect(page.getByTestId('leaderboard-row')).toHaveCount(1)
  expect(await page.locator('main').innerText()).not.toContain('@')
})
