import { expect, test } from '@playwright/test'

test('로그인 안 한 첫 화면에 build-sha와 submitter가 보인다(공고 2.6.9항)', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('build-sha')).toHaveText(/^([0-9a-f]{7}|local)$/)
  await expect(page.getByTestId('submitter')).toHaveText('1949 송은비')
})
