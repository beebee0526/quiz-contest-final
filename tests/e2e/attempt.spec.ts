import { expect, test, type Page } from '@playwright/test'
import { myAttempt } from '../helpers/attempts'
import type { AccountKey } from '../helpers/clients'
import { liveContest, login } from './helpers'

// DESIGN 5.2절 응시 화면

/** 응시자로 로그인해 새 대회의 응시를 시작하고 응시 화면에 선다. */
async function startAttemptAs(page: Page, key: AccountKey): Promise<string> {
  const id = await liveContest()
  await login(page, key)
  await page.goto(`/contests/${id}`)
  await page.getByTestId('start-attempt').click()
  await expect(page).toHaveURL(new RegExp(`/contests/${id}/attempt$`))
  await expect(page.getByTestId('attempt-question')).toHaveCount(5)
  return id
}

/** 문항 안에서 글자가 「가」로 시작하는 선택지(정답)를 고른다. */
const correctOf = (page: Page, i: number) =>
  page.getByTestId('attempt-question').nth(i).getByTestId('answer-choice').filter({ hasText: /^\s*가/ })

test("기본 기능 ③: 모든 attempt-question이 한 화면에 있고, 각 안에 answer-choice가 4개, 고르고 submit-answers → result가 '제출'로 시작", async ({ page }) => {
  await startAttemptAs(page, 'player1')
  const qs = page.getByTestId('attempt-question')
  for (let i = 0; i < 5; i++) {
    await expect(qs.nth(i)).toBeVisible()
    await expect(qs.nth(i).getByTestId('answer-choice')).toHaveCount(4)
    await correctOf(page, i).click()
  }
  await page.getByTestId('submit-answers').click()
  await expect(page.getByTestId('result')).toHaveText('제출: 5점')
  // 제출 뒤에는 문항과 제출 단추를 숨긴다
  await expect(page.getByTestId('attempt-question')).toHaveCount(0)
  await expect(page.getByTestId('submit-answers')).toHaveCount(0)
})

test('answer-choice를 누르면 그 선택지가 골라짐', async ({ page }) => {
  await startAttemptAs(page, 'player2')
  const choice = page.getByTestId('attempt-question').first().getByTestId('answer-choice').nth(2)
  await choice.click()
  await expect(choice.locator('input[type=radio]')).toBeChecked()
  const other = page.getByTestId('attempt-question').first().getByTestId('answer-choice').nth(1)
  await other.click()
  await expect(other.locator('input[type=radio]')).toBeChecked()
  await expect(choice.locator('input[type=radio]')).not.toBeChecked()
})

test("submit 두 번 눌러도 result는 '제출'", async ({ page }) => {
  await startAttemptAs(page, 'player3')
  await correctOf(page, 0).click()
  await page.getByTestId('submit-answers').dblclick()
  await expect(page.getByTestId('result')).toHaveText(/^제출/)
  await page.waitForTimeout(1500)
  await expect(page.getByTestId('result')).toHaveText('제출: 1점')
})

test('새로 고침은 이탈로 세지 않고 순서·답을 되살림', async ({ page }) => {
  const id = await startAttemptAs(page, 'player1')
  const bodies = async () => page.getByTestId('attempt-question').locator('.q-body').allInnerTexts()
  const before = await bodies()
  await correctOf(page, 0).click()
  await correctOf(page, 3).click()
  // 실제 브라우저는 새로 고칠 때 beforeunload 뒤에 hidden을 낸다. 헤드리스는 내지 않으므로 직접 보낸다
  await page.evaluate(() => {
    window.dispatchEvent(new Event('beforeunload'))
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.waitForTimeout(1000)
  await page.reload()
  await expect(page.getByTestId('attempt-question')).toHaveCount(5)
  expect(await bodies()).toEqual(before)
  await expect(correctOf(page, 0).locator('input[type=radio]')).toBeChecked()
  await expect(correctOf(page, 3).locator('input[type=radio]')).toBeChecked()
  await expect(page.locator('main')).toContainText('응시 화면을 0번 벗어났습니다')
  expect((await myAttempt('player1', id)).leave_count).toBe(0)
})

/**
 * 다른 탭·창으로 갈 때 브라우저가 내는 신호(hidden과 blur)를 페이지에 보낸다.
 * 헤드리스 Chromium은 bringToFront로 탭을 바꿔도 이 신호를 내지 않으므로(events: [], hasFocus: true 확인) 직접 보낸다.
 */
async function goAway(page: Page) {
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('blur'))
  })
}
async function comeBack(page: Page) {
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('focus'))
  })
}

test('다른 탭으로 가면 이탈 1회(hidden과 blur가 함께 나도 한 번), 돌아왔다 다시 가면 2회', async ({ page }) => {
  const id = await startAttemptAs(page, 'player2')
  await expect(page.locator('main')).toContainText('응시 화면을 0번 벗어났습니다')
  await goAway(page)
  await comeBack(page)
  await expect(page.locator('main')).toContainText('응시 화면을 1번 벗어났습니다')
  expect((await myAttempt('player2', id)).leave_count).toBe(1)
  await goAway(page)
  await comeBack(page)
  await expect(page.locator('main')).toContainText('응시 화면을 2번 벗어났습니다')
  expect((await myAttempt('player2', id)).leave_count).toBe(2)
  // 출제자의 응시 목록에도 같은 횟수가 보인다
  await login(page, 'setter1')
  await page.goto(`/contests/${id}/attempts`)
  await expect(page.getByTestId('leave-count')).toHaveText(['2'])
})

/** 로그인이 풀린 상태(쿠키 없음)에서 제출해 「막힘」을 받고, 화면은 새로 고치지 않은 채 로그인을 되돌린다. */
async function blockedSubmitThenRelogin(page: Page) {
  const saved = await page.context().cookies()
  await page.context().clearCookies()
  await page.getByTestId('submit-answers').click()
  await expect(page.getByTestId('result')).toHaveText(/^막힘/)
  await page.context().addCookies(saved)
}

// REVIEW-1 R-41: 제출이 막힌 뒤에도 submit-answers는 다시 요청을 보낸다.
test('제출이 막힌 뒤 다시 누르면 새 요청이 나가 제출된다', async ({ page }) => {
  await startAttemptAs(page, 'player1')
  await correctOf(page, 0).click()
  await blockedSubmitThenRelogin(page)
  await expect(page.getByTestId('submit-answers')).toBeEnabled()
  const sent = page.waitForRequest((r) => r.method() === 'POST' && !!r.headers()['next-action'], { timeout: 10_000 })
  await page.getByTestId('submit-answers').click()
  await sent
  await expect(page.getByTestId('result')).toHaveText('제출: 1점')
})

// REVIEW-1 R-28: 제출이 막힌 뒤에는 화면 이탈을 다시 센다.
test('제출이 막힌 뒤 화면을 벗어나면 이탈로 센다', async ({ page }) => {
  const id = await startAttemptAs(page, 'player2')
  await blockedSubmitThenRelogin(page)
  await goAway(page)
  await comeBack(page)
  await expect(page.locator('main')).toContainText('응시 화면을 1번 벗어났습니다')
  expect((await myAttempt('player2', id)).leave_count).toBe(1)
})

test('제출 뒤 다시 들어오면 문항과 submit-answers가 없다', async ({ page }) => {
  const id = await startAttemptAs(page, 'player3')
  await page.getByTestId('submit-answers').click()
  await expect(page.getByTestId('result')).toHaveText('제출: 0점')
  await page.goto(`/contests/${id}/attempt`)
  await expect(page.locator('main')).toContainText('이미 냈습니다')
  await expect(page.getByTestId('attempt-question')).toHaveCount(0)
  await expect(page.getByTestId('submit-answers')).toHaveCount(0)
  await page.goto(`/contests/${id}`)
  await expect(page.getByTestId('my-answers-link')).toBeVisible()
})
