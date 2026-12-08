import { expect, test } from '@playwright/test'
import { myAnswers } from '../helpers/attempts'
import { rpc } from '../helpers/clients'
import { waitUntilDb } from '../helpers/fixtures'
import { liveContest, login } from './helpers'

// 느린 묶음(약 12분). 6분 대회 하나를 두 시험이 이어 쓴다.
// ① R-21, R-22, R-36: 제한 시간(300초)이 지나도 문항이 남고, 늦게 내면 「지각」이며 순위표에 없다.
// ② R-33: 공개 시각(종료 + 5분) 뒤 내 답안에 정답 선택지가 글자로 보인다.
test.describe.configure({ mode: 'serial' })

let contestId = ''

test('R-22: 응시 시작 → 315초 기다림 → 응시 화면 다시 열기 → 문항이 있음 → 고르고 제출 → 지각 → 순위표에 없음', async ({ page }) => {
  test.setTimeout(10 * 60_000)
  const id = await liveContest({ minutes: 6 })
  contestId = id
  await login(page, 'player1')
  await page.goto(`/contests/${id}`)
  await page.getByTestId('start-attempt').click()
  await expect(page).toHaveURL(new RegExp(`/contests/${id}/attempt$`))

  await page.waitForTimeout(315_000)
  await page.goto(`/contests/${id}/attempt`)
  await expect(page.locator('main')).toContainText('제한 시간이 지났습니다')
  const qs = page.getByTestId('attempt-question')
  await expect(qs).toHaveCount(5)
  await expect(qs.first().getByTestId('answer-choice')).toHaveCount(4)
  await qs.first().getByTestId('answer-choice').filter({ hasText: /^\s*가/ }).click()
  await page.getByTestId('submit-answers').click()
  await expect(page.getByTestId('result')).toHaveText(/^지각/)

  const board = await rpc('qz_leaderboard', { p_contest_id: id })
  expect(board.status).toBe(200)
  expect(board.json).toEqual([])
})

test('공개 뒤 correct-choice가 정답 선택지 글자', async ({ page }) => {
  test.setTimeout(10 * 60_000)
  expect(contestId, '앞 시험이 대회를 만들어야 한다').not.toBe('')
  const before = await myAnswers('player1', contestId)
  expect(before.revealed).toBe(false)
  await waitUntilDb(new Date(Date.parse(before.reveal_at) + 1000))

  await login(page, 'player1')
  await page.goto(`/contests/${contestId}/my-answers`)
  await expect(page.getByTestId('my-score')).toHaveText('0')
  await expect(page.getByTestId('my-answers')).toContainText('지각 제출이라 0점입니다')
  const rows = page.getByTestId('my-answer-row')
  await expect(rows).toHaveCount(5)
  const correct = await page.getByTestId('correct-choice').allInnerTexts()
  expect(correct).toHaveLength(5)
  // 기본 문항의 정답은 「가」로 시작하는 선택지다(글자로 보임)
  for (const c of correct) expect(c).toMatch(/^가/)
  for (const t of await rows.allInnerTexts()) expect(t).toContain('시험 문항')
})
