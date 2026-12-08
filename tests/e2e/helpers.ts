import { expect, type Page } from '@playwright/test'
import { startSoon } from '../helpers/attempts'
import type { AccountKey } from '../helpers/clients'
import { addApproved, makeContest } from '../helpers/fixtures'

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
  // 이미 누가 로그인해 있으면 먼저 로그아웃한다
  if (await page.getByTestId('logout').count()) {
    await page.getByTestId('logout').click()
    await expect(page.getByTestId('login-email')).toBeVisible()
  }
  await page.getByTestId('login-email').fill(emailOf(key))
  await page.getByTestId('login-password').fill(need(`QZ_${key.toUpperCase()}_PASSWORD`))
  await page.getByTestId('login-submit').click()
  await expect(page.getByTestId('logout')).toBeVisible()
}

/**
 * 진행 중인 대회를 만든다: setter가 시작 전 대회에 승인 문항 n개를 넣고, 시작을 2초 뒤로 옮겨 시작할 때까지 기다린다.
 * 응시는 대회마다 한 번이라 시험마다 새 대회를 쓴다.
 */
export async function liveContest(opts: { approved?: number; minutes?: number; setter?: AccountKey } = {}): Promise<string> {
  const setter = opts.setter ?? 'setter1'
  const id = await makeContest(setter, { startsInSec: 600, minutes: 30 })
  await addApproved(setter, id, opts.approved ?? 5)
  await startSoon([{ setter, id }], 2, opts.minutes ?? 10)
  return id
}
