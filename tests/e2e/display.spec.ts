import { expect, test, type Page } from '@playwright/test'
import { answers, sheetOf, token } from '../helpers/attempts'
import { ok, rpc } from '../helpers/clients'
import { addQuestion, DEFAULT_SOURCE, makeContest, saveSource } from '../helpers/fixtures'
import { liveContest, login } from './helpers'

// DESIGN 5.3절 표(R-41): 금지한 동작마다 화면이 숨기거나 「막힘」을 보이는지, 한 줄에 한 시험.
// 막는 것 자체는 DB 시험(tests/db/)이 본다.
test.describe.configure({ mode: 'serial' })

let pre = '' // setter1, 시작 전, 승인 문항 1개 + 근거가 자료에 없는 초안 1개
let live = '' // setter1, 진행 중, 승인 문항 5개
let four = '' // setter1, 진행 중, 승인 문항 4개
const BAD_DRAFT = '근거가 자료에 없는 초안'

test.beforeAll(async () => {
  test.setTimeout(180_000)
  pre = await makeContest('setter1', { startsInSec: 3600, minutes: 30 })
  await saveSource('setter1', pre, DEFAULT_SOURCE)
  const approved = await addQuestion('setter1', pre, { body: '이미 승인한 문항' })
  ok(await rpc('qz_approve_question', { p_question_id: approved }, await token('setter1')), '승인')
  await addQuestion('setter1', pre, { body: BAD_DRAFT, evidence: '자료에 없는 문장이다.' })
  live = await liveContest({ minutes: 30 })
  four = await liveContest({ approved: 4, minutes: 30 })
})

const main = (page: Page) => page.locator('main')

test('출제자·외부인의 응시 시작: start-attempt 숨김', async ({ page, browser }) => {
  await login(page, 'setter1')
  await page.goto(`/contests/${live}`)
  await expect(page.getByTestId('leaderboard-link')).toBeVisible()
  await expect(page.getByTestId('start-attempt')).toHaveCount(0)
  const anon = await browser.newPage()
  await anon.goto(`/contests/${live}`)
  await expect(anon.getByTestId('leaderboard-link')).toBeVisible()
  await expect(anon.getByTestId('start-attempt')).toHaveCount(0)
  await anon.close()
})

test('응시자·외부인의 대회 개최: contest-new 숨김, /contests/new 칸 숨김', async ({ page, browser }) => {
  await login(page, 'player1')
  await expect(page.getByTestId('contest-new')).toHaveCount(0)
  await page.goto('/contests/new')
  await expect(page.getByTestId('contest-title')).toHaveCount(0)
  await expect(main(page)).toContainText('출제자만 대회를 열 수 있습니다')
  const anon = await browser.newPage()
  await anon.goto('/')
  await expect(anon.getByTestId('contest-new')).toHaveCount(0)
  await anon.goto('/contests/new')
  await expect(anon.getByTestId('contest-save')).toHaveCount(0)
  await anon.close()
})

test('남의 대회에 문항·자료 넣기: 양식 숨김', async ({ page }) => {
  await login(page, 'setter2')
  await page.goto(`/contests/${pre}`)
  await expect(page.getByTestId('leaderboard-link')).toBeVisible()
  for (const t of ['source-text', 'source-save', 'question-body', 'question-save', 'question-approve']) await expect(page.getByTestId(t)).toHaveCount(0)
  await expect(main(page)).not.toContainText(BAD_DRAFT)
})

test('승인한 문항 다시 승인: 승인한 카드에 question-approve 숨김', async ({ page }) => {
  await login(page, 'setter1')
  await page.goto(`/contests/${pre}`)
  const card = page.locator('[data-kind="approved"]', { hasText: '이미 승인한 문항' })
  await expect(card).toHaveCount(1)
  await expect(card.getByTestId('question-approve')).toHaveCount(0)
})

test("규칙에 어긋난 초안 승인: 단추는 보이고, 누르면 '막힘'", async ({ page }) => {
  await login(page, 'setter1')
  await page.goto(`/contests/${pre}`)
  const approve = page.locator('[data-kind="draft"]', { hasText: BAD_DRAFT }).getByTestId('question-approve')
  await expect(approve).toBeVisible()
  await approve.click()
  await expect(page.getByTestId('result')).toHaveText(/^막힘: /)
})

test('시작 뒤 문항·시각·자료 변경: 양식과 단추 숨김', async ({ page }) => {
  await login(page, 'setter1')
  await page.goto(`/contests/${live}`)
  await expect(main(page)).toContainText('대회가 시작되어 문항을 고칠 수 없습니다')
  for (const t of ['source-text', 'source-save', 'question-body', 'question-save', 'question-approve', 'question-unapprove']) {
    await expect(page.getByTestId(t)).toHaveCount(0)
  }
})

test("두 번째 응시: start-attempt 대신 '이어 풀기', 제출 뒤에는 my-answers-link", async ({ page }) => {
  await login(page, 'player1')
  await page.goto(`/contests/${live}`)
  await page.getByTestId('start-attempt').click()
  await expect(page).toHaveURL(new RegExp(`/contests/${live}/attempt$`))
  await page.goto(`/contests/${live}`)
  await expect(page.getByTestId('start-attempt')).toHaveCount(0)
  await expect(page.getByRole('link', { name: '이어 풀기' })).toBeVisible()
  ok(await rpc('qz_submit_attempt', { p_contest_id: live, p_answers: answers(await sheetOf('player1', live), 2) }, await token('player1')), '제출')
  await page.reload()
  await expect(page.getByTestId('start-attempt')).toHaveCount(0)
  await expect(page.getByTestId('my-answers-link')).toBeVisible()
})

test('두 번째 제출: 제출 뒤 문항과 submit-answers 숨김', async ({ page }) => {
  await login(page, 'player1')
  await page.goto(`/contests/${live}/attempt`)
  await expect(main(page)).toContainText('이미 냈습니다')
  await expect(page.getByTestId('attempt-question')).toHaveCount(0)
  await expect(page.getByTestId('submit-answers')).toHaveCount(0)
})

test("R-32 공개 전 my-answer-row에 정답·정오 글이 없다", async ({ page }) => {
  await login(page, 'player1')
  await page.goto(`/contests/${live}/my-answers`)
  const rows = page.getByTestId('my-answer-row')
  await expect(rows).toHaveCount(5)
  for (const text of await rows.allInnerTexts()) {
    for (const banned of ['정답', '오답', '맞음', '틀림', '✓', '✔', '○', '×']) expect(text).not.toContain(banned)
  }
  await expect(page.getByTestId('correct-choice')).toHaveCount(0)
})

test("승인 문항 수가 맞지 않는 대회 응시: 단추는 보이고, 누르면 '막힘'", async ({ page }) => {
  await login(page, 'player2')
  await page.goto(`/contests/${four}`)
  await page.getByTestId('start-attempt').click()
  await expect(page.getByTestId('result')).toHaveText('막힘: 승인 문항이 5~20개일 때만 응시할 수 있습니다')
})

test("남의 응시 목록 보기: 링크 숨김, 들어오면 '막힘'", async ({ page }) => {
  await login(page, 'setter2')
  await page.goto(`/contests/${live}`)
  await expect(page.getByRole('link', { name: '응시 목록' })).toHaveCount(0)
  await page.goto(`/contests/${live}/attempts`)
  await expect(page.getByTestId('result')).toHaveText('막힘: 이 대회의 출제자만 할 수 있습니다')
  await expect(page.getByTestId('leave-count')).toHaveCount(0)
})

test('역할 바꾸기: 역할 선택 화면에 다시 들어올 수 없음', async ({ page }) => {
  await login(page, 'player1')
  await page.goto('/onboarding')
  await expect(page).toHaveURL(/\/$/)
  await expect(page.locator('input[name="role"]')).toHaveCount(0)
})
