import { expect, test, type Page } from '@playwright/test'
import { answers, sheetOf, token } from '../helpers/attempts'
import { ok, rpc, type AccountKey } from '../helpers/clients'
import { liveContest, login } from './helpers'

// DESIGN 5.2절 `/contests/[id]/my-answers`, R-32, C-09

/** 응시를 시작하고 처음 first개는 맞히고 그다음 wrong개는 틀리게, 나머지는 고르지 않고 낸다(DB 함수로). */
async function submitted(key: AccountKey, first: number, wrong: number): Promise<string> {
  const id = await liveContest()
  const t = await token(key)
  ok(await rpc('qz_start_attempt', { p_contest_id: id }, t), '응시 시작')
  const sheet = await sheetOf(key, id)
  ok(await rpc('qz_submit_attempt', { p_contest_id: id, p_answers: answers(sheet, first, wrong) }, t), '제출')
  return id
}

async function openMyAnswers(page: Page, key: AccountKey, id: string) {
  await login(page, key)
  await page.goto(`/contests/${id}`)
  await page.getByTestId('my-answers-link').click()
  await expect(page).toHaveURL(new RegExp(`/contests/${id}/my-answers$`))
}

test('기본 기능 ④: 제출 뒤 대회 화면의 my-answers-link → my-answers 안에 my-score(숫자만), 문항마다 my-answer-row', async ({ page }) => {
  const id = await submitted('player1', 3, 1)
  await openMyAnswers(page, 'player1', id)
  const area = page.getByTestId('my-answers')
  await expect(area.getByTestId('my-score')).toHaveText('3')
  await expect(area.getByTestId('my-answer-row')).toHaveCount(5)
})

test("R-32: 공개 전 my-answer-row 안에 '정답', '오답', '맞음', '틀림', '✓'가 없고 correct-choice가 없다", async ({ page }) => {
  const id = await submitted('player2', 2, 2)
  await openMyAnswers(page, 'player2', id)
  const rows = page.getByTestId('my-answer-row')
  await expect(rows).toHaveCount(5)
  for (const text of await rows.allInnerTexts()) {
    for (const banned of ['정답', '오답', '맞음', '틀림', '✓', '✔', '○', '×']) expect(text).not.toContain(banned)
  }
  await expect(page.getByTestId('correct-choice')).toHaveCount(0)
})

test('my-choice는 번호가 아니라 선택지 글자, 고르지 않은 문항은 (고르지 않음)', async ({ page }) => {
  const id = await submitted('player3', 2, 1)
  await openMyAnswers(page, 'player3', id)
  const choices = await page.getByTestId('my-choice').allInnerTexts()
  expect(choices).toHaveLength(5)
  // 맞힌 2개는 「가…」, 틀린 1개는 「나…」, 나머지 2개는 고르지 않음. 행은 화면 순번 순이다
  expect(choices.filter((c) => c.startsWith('가'))).toHaveLength(2)
  expect(choices.filter((c) => c.startsWith('나'))).toHaveLength(1)
  expect(choices.filter((c) => c === '(고르지 않음)')).toHaveLength(2)
  for (const c of choices) expect(c).not.toMatch(/^\d+$/)
})

test("내지 않았으면 my-answers 없이 result가 '막힘'", async ({ page }) => {
  const id = await liveContest()
  await login(page, 'player1')
  await page.goto(`/contests/${id}`)
  await page.getByTestId('start-attempt').click()
  await expect(page).toHaveURL(new RegExp(`/contests/${id}/attempt$`))
  await page.goto(`/contests/${id}/my-answers`)
  await expect(page.getByTestId('result')).toHaveText('막힘: 아직 내지 않았습니다')
  await expect(page.getByTestId('my-answers')).toHaveCount(0)
})
