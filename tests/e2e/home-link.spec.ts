import { expect, test, type Page } from '@playwright/test'
import { liveContest, login } from './helpers'

// 모든 화면의 머리글에 첫 화면(/, 대회 목록)으로 가는 링크가 있어야 한다.
// 이 링크에는 data-testid를 붙이지 않으므로 머리글(header) 안의 href="/" 링크로 찾는다.

const homeLink = (page: Page) => page.locator('header a[href="/"]')

/** 화면마다 링크가 있는지 soft로 보고, 결과 줄을 찍는다(한 화면이 실패해도 나머지를 본다). */
async function check(page: Page, name: string) {
  const n = await homeLink(page).count()
  console.log(`[${name}] ${page.url().replace(/^https?:\/\/[^/]+/, '')} 머리글의 첫 화면 링크 ${n}개`)
  await expect.soft(homeLink(page), `${name}: 머리글의 첫 화면 링크`).toBeVisible({ timeout: 5_000 })
}

test('모든 화면의 머리글에 첫 화면(/)으로 가는 링크가 있다', async ({ page, browser }) => {
  test.setTimeout(300_000)
  const id = await liveContest()

  // 로그인 전
  const anon = await browser.newPage()
  await anon.goto('/')
  await check(anon, '첫 화면(로그인 전)')
  await anon.goto(`/contests/${id}`)
  await check(anon, '대회 화면(로그인 전)')
  await anon.goto(`/contests/${id}/leaderboard`)
  await check(anon, '순위표(로그인 전)')
  await anon.close()

  // 응시자
  await login(page, 'player2')
  await check(page, '첫 화면(응시자)')
  await page.goto(`/contests/${id}`)
  await check(page, '대회 화면(응시자, 응시 전)')
  await page.getByTestId('start-attempt').click()
  await expect(page).toHaveURL(new RegExp(`/contests/${id}/attempt$`))
  await expect(page.getByTestId('attempt-question')).toHaveCount(5)
  await check(page, '응시 화면')
  for (let i = 0; i < 5; i++) {
    await page.getByTestId('attempt-question').nth(i).getByTestId('answer-choice').first().click()
  }
  await page.getByTestId('submit-answers').click()
  await expect(page.getByTestId('result')).toHaveText(/^제출/)
  await check(page, '제출 직후 화면')
  await page.goto(`/contests/${id}`)
  await check(page, '대회 화면(응시자, 제출 뒤)')
  await page.getByTestId('my-answers-link').click()
  await expect(page.getByTestId('my-answers')).toBeVisible()
  await check(page, '내 답안')
  await page.goto(`/contests/${id}/leaderboard`)
  await check(page, '순위표(응시자)')

  // 출제자
  await login(page, 'setter1')
  await check(page, '첫 화면(출제자)')
  await page.goto('/contests/new')
  await check(page, '대회 개최 화면')
  await page.goto(`/contests/${id}`)
  await check(page, '대회 화면(출제자)')
  await page.goto(`/contests/${id}/attempts`)
  await expect(page.getByTestId('leave-count').first()).toBeVisible()
  await check(page, '응시 목록')

  // 링크를 누르면 첫 화면(대회 목록)으로 간다
  if (await homeLink(page).count()) {
    await homeLink(page).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByTestId('contest-link').first()).toBeVisible()
    console.log('[응시 목록 → 첫 화면 링크] 누른 뒤 주소', page.url().replace(/^https?:\/\/[^/]+/, ''), '· contest-link 보임')
  }
})
