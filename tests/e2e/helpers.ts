import { expect, type Page } from '@playwright/test'
import type { AccountKey } from '../helpers/clients'

// 값은 playwright.config.ts가 .env.test.local에서 읽어 둔다. 비밀번호는 출력하지 않는다.
function need(name: string): string {
  const v = process.env[name]
  if (!v) throw new Error(`.env.test.local에 ${name} 값이 없습니다`)
  return v
}

export function emailOf(key: AccountKey): string {
  return need(`QZ_${key.toUpperCase()}_EMAIL`)
}

/** 첫 화면 양식으로 로그인하고 logout 단추가 보일 때까지 기다린다. */
export async function login(page: Page, key: AccountKey): Promise<void> {
  await page.goto('/')
  await page.getByTestId('login-email').fill(emailOf(key))
  await page.getByTestId('login-password').fill(need(`QZ_${key.toUpperCase()}_PASSWORD`))
  await page.getByTestId('login-submit').click()
  await expect(page.getByTestId('logout')).toBeVisible()
}
