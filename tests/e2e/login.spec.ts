import { expect, test } from '@playwright/test'
import { emailOf, login } from './helpers'

// DESIGN 5.1절 머리, 5.2절 `/`, 6.1·6.2·6.5절

test('setter1로 로그인하면 logout이 보이고 login-email이 사라진다', async ({ page }) => {
  await login(page, 'setter1')
  await expect(page.getByTestId('login-email')).toHaveCount(0)
  await expect(page.locator('header')).toContainText('출제자')
})

test("틀린 비밀번호는 result가 '막힘'으로 시작", async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('login-email').fill(emailOf('setter1'))
  await page.getByTestId('login-password').fill('x'.repeat(12))
  await page.getByTestId('login-submit').click()
  await expect(page.getByTestId('result')).toHaveText('막힘: 이메일이나 비밀번호가 맞지 않습니다')
  await expect(page.getByTestId('result')).toHaveCount(1)
  await expect(page.getByTestId('logout')).toHaveCount(0)
})

test('logout을 누르면 다시 login-email이 보인다', async ({ page }) => {
  await login(page, 'player1')
  await page.getByTestId('logout').click()
  await expect(page.getByTestId('login-email')).toBeVisible()
  await expect(page.getByTestId('logout')).toHaveCount(0)
})

test('login-github를 누르면 github.com으로 간다', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('login-github').click()
  await page.waitForURL(/github\.com/)
})

test('로그인하지 않은 첫 화면에는 result가 없다', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('login-email')).toBeVisible()
  await expect(page.getByTestId('result')).toHaveCount(0)
})

test('역할이 있으면 onboarding은 첫 화면으로', async ({ page }) => {
  await login(page, 'setter1')
  await page.goto('/onboarding')
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByTestId('logout')).toBeVisible()
})

test('로그인하지 않고 onboarding에 가면 첫 화면으로', async ({ page }) => {
  await page.goto('/onboarding')
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByTestId('login-email')).toBeVisible()
})
