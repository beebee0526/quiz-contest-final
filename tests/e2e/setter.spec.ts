import { expect, test, type Page } from '@playwright/test'
import { DEFAULT_EVIDENCE, DEFAULT_SOURCE, addQuestion, dbNow, makeContest, saveSource, tail, waitUntilDb } from '../helpers/fixtures'
import { login } from './helpers'

// DESIGN 5.2절 「그 대회 출제자」, 5.3절. 채점 순서(기본 기능 ②)대로

const draftCards = (page: Page) => page.locator('[data-kind="draft"]')
const approvedCards = (page: Page) => page.locator('[data-kind="approved"]')

/** 양식에 문항 하나를 넣고 question-save 한다. */
async function fillQuestion(page: Page, body: string, opts: { evidence?: string } = {}) {
  const t = tail()
  await page.getByTestId('question-body').fill(body)
  for (const [i, c] of ['가', '나', '다', '라'].entries()) await page.getByTestId(`question-choice-${i + 1}`).fill(`${c}${t}`)
  await page.getByTestId('question-correct').selectOption('1')
  await page.getByTestId('question-criterion').fill('')
  await page.getByTestId('question-evidence').fill(opts.evidence ?? DEFAULT_EVIDENCE)
  await page.getByTestId('question-evidence-source').fill('시험용 자료')
  await page.getByTestId('question-save').click()
  await expect(page.getByTestId('result')).toHaveText(/^완료: /)
  await expect(draftCards(page).filter({ hasText: body })).toHaveCount(1)
}

test('기본 기능 ②: 자료 → source-save → 문항 양식 → question-save → 그 카드의 question-approve → 승인한 문항으로 옮겨짐', async ({ page }) => {
  const id = await makeContest('setter1', { startsInSec: 600, minutes: 30 })
  await login(page, 'setter1')
  await page.goto(`/contests/${id}`)
  await page.getByTestId('source-text').fill(DEFAULT_SOURCE)
  await page.getByTestId('source-save').click()
  await expect(page.getByTestId('result')).toHaveText('완료: 자료를 저장했습니다')

  const body = `수도는 어디인가 ${tail()}`
  await fillQuestion(page, body)
  // 저장하면 양식을 비운다
  await expect(page.getByTestId('question-body')).toHaveValue('')

  await draftCards(page).filter({ hasText: body }).getByTestId('question-approve').click()
  await expect(page.getByTestId('result')).toHaveText('완료: 문항을 승인했습니다')
  await expect(draftCards(page).filter({ hasText: body })).toHaveCount(0)
  await expect(approvedCards(page).filter({ hasText: body })).toHaveCount(1)
  await expect(page.getByTestId('result')).toHaveCount(1)
})

test('T-09 채점 흐름: 저장 직후 새로 고침 없이 그 본문이 보이는 초안의 question-approve를 누른다', async ({ page }) => {
  const id = await makeContest('setter1', { startsInSec: 600, minutes: 30 })
  await login(page, 'setter1')
  await page.goto(`/contests/${id}`)
  // 이 뒤로 문서가 다시 읽히면 표시가 사라지고 loads가 늘어난다.
  // (Next 라우터가 같은 주소로 history를 고치는 것은 문서를 다시 읽는 것이 아니므로 세지 않는다)
  const url = page.url()
  await page.evaluate(() => ((window as unknown as { __noReload: boolean }).__noReload = true))
  let loads = 0
  page.on('load', () => loads++)

  await page.getByTestId('source-text').fill(DEFAULT_SOURCE)
  await page.getByTestId('source-save').click()
  const t = tail()
  const body = `채점 흐름 문항 ${t}`
  await page.getByTestId('question-body').fill(body)
  for (const [i, c] of ['가', '나', '다', '라'].entries()) await page.getByTestId(`question-choice-${i + 1}`).fill(`${c}${t}`)
  await page.getByTestId('question-correct').selectOption('1')
  await page.getByTestId('question-criterion').fill('')
  await page.getByTestId('question-evidence').fill(DEFAULT_EVIDENCE)
  await page.getByTestId('question-evidence-source').fill('시험용 자료')
  await page.getByTestId('question-save').click()

  // 화면 구조를 모른다고 보고, 본문 글자에서 위로 올라가 question-approve를 가진 가장 가까운 묶음을 찾는다
  const text = page.getByText(body, { exact: true })
  await expect(text).toBeVisible()
  const card = text.locator('xpath=ancestor::*[.//*[@data-testid="question-approve"]][1]')
  await expect(card.getByTestId('question-approve')).toHaveCount(1)
  await card.getByTestId('question-approve').click()
  await expect(page.getByTestId('result')).toHaveText('완료: 문항을 승인했습니다')

  // 승인한 문항에는 question-approve가 없다
  const after = page.getByText(body, { exact: true }).locator('xpath=ancestor::*[contains(@class, "card")][1]')
  await expect(after.getByTestId('question-approve')).toHaveCount(0)
  expect(await page.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload)).toBe(true)
  expect(loads).toBe(0)
  expect(page.url()).toBe(url)
})

test('T-10 각 초안 카드 안에는 본문 하나와 question-approve 하나', async ({ page }) => {
  const id = await makeContest('setter1', { startsInSec: 600, minutes: 30 })
  await login(page, 'setter1')
  await page.goto(`/contests/${id}`)
  const bodies = [1, 2, 3].map((n) => `초안 ${n} ${tail()}`)
  for (const b of bodies) await fillQuestion(page, b)
  await expect(draftCards(page)).toHaveCount(3)
  for (const [i, b] of bodies.entries()) {
    const card = draftCards(page).nth(i)
    await expect(card.getByTestId('question-approve')).toHaveCount(1)
    await expect(card).toContainText(b)
    for (const other of bodies.filter((x) => x !== b)) await expect(card).not.toContainText(other)
    // T-11: 본문은 글자로, 카드 안에 입력 칸이 없다
    await expect(card.locator('input, textarea, select')).toHaveCount(0)
  }
})

test('승인한 카드에는 question-approve가 없고 question-unapprove가 있다, 승인 취소하면 초안으로', async ({ page }) => {
  const id = await makeContest('setter1', { startsInSec: 600, minutes: 30 })
  await saveSource('setter1', id, DEFAULT_SOURCE)
  const body = `승인 취소 ${tail()}`
  await addQuestion('setter1', id, { body })
  await login(page, 'setter1')
  await page.goto(`/contests/${id}`)
  await draftCards(page).filter({ hasText: body }).getByTestId('question-approve').click()
  const card = approvedCards(page).filter({ hasText: body })
  await expect(card).toHaveCount(1)
  await expect(card.getByTestId('question-approve')).toHaveCount(0)
  await expect(card.getByTestId('question-unapprove')).toHaveCount(1)
  await card.getByTestId('question-unapprove').click()
  await expect(page.getByTestId('result')).toHaveText('완료: 승인을 취소했습니다')
  await expect(draftCards(page).filter({ hasText: body })).toHaveCount(1)
})

test("근거가 자료에 없는 초안의 승인은 result가 '막힘: 근거 문장이 저장한 자료에 없습니다'", async ({ page }) => {
  const id = await makeContest('setter1', { startsInSec: 600, minutes: 30 })
  await saveSource('setter1', id, DEFAULT_SOURCE)
  const body = `근거 없음 ${tail()}`
  await addQuestion('setter1', id, { body, evidence: '자료에 없는 문장이다.' })
  await login(page, 'setter1')
  await page.goto(`/contests/${id}`)
  await draftCards(page).filter({ hasText: body }).getByTestId('question-approve').click()
  await expect(page.getByTestId('result')).toHaveText('막힘: 근거 문장이 저장한 자료에 없습니다')
  await expect(draftCards(page).filter({ hasText: body })).toHaveCount(1)
})

test('고치기를 누르면 양식에 불러오고, 저장하면 그 초안이 바뀐다', async ({ page }) => {
  const id = await makeContest('setter1', { startsInSec: 600, minutes: 30 })
  const body = `고치기 전 ${tail()}`
  await addQuestion('setter1', id, { body })
  await login(page, 'setter1')
  await page.goto(`/contests/${id}`)
  await draftCards(page).filter({ hasText: body }).getByRole('button', { name: '고치기' }).click()
  await expect(page.getByTestId('question-body')).toHaveValue(body)
  const changed = `고친 뒤 ${tail()}`
  await page.getByTestId('question-body').fill(changed)
  await page.getByTestId('question-save').click()
  await expect(page.getByTestId('result')).toHaveText(/^완료: /)
  await expect(draftCards(page).filter({ hasText: changed })).toHaveCount(1)
  await expect(draftCards(page).filter({ hasText: body })).toHaveCount(0)
  await expect(draftCards(page)).toHaveCount(1)
})

test('setter2가 setter1의 대회 화면을 열면 source-text·question-body가 없다', async ({ page }) => {
  const id = await makeContest('setter1', { startsInSec: 600, minutes: 30 })
  await addQuestion('setter1', id, { body: `남의 문항 ${tail()}` })
  await login(page, 'setter2')
  await page.goto(`/contests/${id}`)
  await expect(page.getByTestId('leaderboard-link')).toBeVisible()
  await expect(page.getByTestId('source-text')).toHaveCount(0)
  await expect(page.getByTestId('question-body')).toHaveCount(0)
  await expect(page.locator('main')).not.toContainText('남의 문항')
})

test('question-correct는 select이고 1~4를 고를 수 있다', async ({ page }) => {
  const id = await makeContest('setter1', { startsInSec: 600, minutes: 30 })
  await login(page, 'setter1')
  await page.goto(`/contests/${id}`)
  const sel = page.getByTestId('question-correct')
  expect(await sel.evaluate((e) => e.tagName)).toBe('SELECT')
  expect(await sel.locator('option').evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value).filter(Boolean))).toEqual([
    '1',
    '2',
    '3',
    '4',
  ])
})

test('시작한 대회의 출제자 화면에는 양식과 단추가 없고 안내가 있다', async ({ page }) => {
  const now = await dbNow()
  const id = await makeContest('setter1', { startsInSec: 4, minutes: 10 })
  const body = `시작 뒤 ${tail()}`
  await addQuestion('setter1', id, { body })
  await waitUntilDb(new Date(now.getTime() + 5_000))
  await login(page, 'setter1')
  await page.goto(`/contests/${id}`)
  await expect(page.locator('main')).toContainText('대회가 시작되어 문항을 고칠 수 없습니다')
  await expect(page.locator('main')).toContainText(body)
  for (const t of ['source-text', 'source-save', 'question-body', 'question-save', 'question-approve', 'question-unapprove']) {
    await expect(page.getByTestId(t)).toHaveCount(0)
  }
  await expect(page.getByRole('button', { name: /고치기|삭제/ })).toHaveCount(0)
})
