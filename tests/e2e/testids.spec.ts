import { expect, test, type Page } from '@playwright/test'
import { answers, sheetOf, token } from '../helpers/attempts'
import { ok, rpc } from '../helpers/clients'
import { addQuestion, makeContest, saveSource, DEFAULT_SOURCE } from '../helpers/fixtures'
import { liveContest, login } from './helpers'
import { checkTestids } from './testid-check'

// TEST-PLAN 5절: 화면마다 공고 2.6.11항 점검 코드를 돌려, 있어야 할 표지가 ①에 모두 있고 ②가 정해진 것뿐인지 본다.
// ai-draft는 6단계(과제 6.2)에서 붙인다. 그때 AI_DRAFT_READY를 true로 바꾼다.
const AI_DRAFT_READY = false
const COMMON = ['build-sha', 'submitter']
const LOGGED_IN = ['logout', ...COMMON]

test.describe.configure({ mode: 'serial' })

let pre = '' // 시작 전, 초안 1개와 승인 문항 1개가 있는 setter1 대회
let live = '' // 진행 중, 승인 문항 5개

test.beforeAll(async () => {
  test.setTimeout(120_000)
  pre = await makeContest('setter1', { startsInSec: 3600, minutes: 30 })
  await saveSource('setter1', pre, DEFAULT_SOURCE)
  const approved = await addQuestion('setter1', pre)
  ok(await rpc('qz_approve_question', { p_question_id: approved }, await token('setter1')), '승인')
  await addQuestion('setter1', pre, { body: '표지 점검 초안' })
  live = await liveContest({ minutes: 30 })
})

async function expectScreen(page: Page, name: string, must: string[], bad: string[] = []) {
  const r = await checkTestids(page)
  console.log(`[${name}] ① ${r.ok.length}: ${r.ok.join(', ')} | ② ${r.bad.length}: ${r.bad.join(', ') || '없음'}`)
  expect(r.ok, `${name} ①`).toEqual(expect.arrayContaining(must))
  expect(r.bad.sort(), `${name} ②`).toEqual([...bad].sort())
}

test('첫 화면(외부인)', async ({ page }) => {
  await page.goto('/')
  await expectScreen(page, '첫 화면 A', ['login-email', 'login-password', 'login-submit', 'login-github', 'contest-link', ...COMMON])
})

test('첫 화면·개최 화면·대회 화면(출제자1)', async ({ page }) => {
  await login(page, 'setter1')
  await expectScreen(page, '첫 화면 S1', ['contest-new', 'contest-link', ...LOGGED_IN])
  await page.goto('/contests/new')
  await expectScreen(page, '개최 화면 S1', ['contest-title', 'contest-starts', 'contest-ends', 'contest-save', ...LOGGED_IN])
  await page.goto(`/contests/${pre}`)
  const setterIds = [
    'source-text', 'source-save', 'question-body', 'question-choice-1', 'question-choice-2', 'question-choice-3',
    'question-choice-4', 'question-correct', 'question-save', 'question-criterion', 'question-evidence',
    'question-evidence-source', 'question-approve', 'leaderboard-link', ...LOGGED_IN,
  ] // prettier-ignore
  await expectScreen(page, '대회 화면 S1 시작 전', AI_DRAFT_READY ? [...setterIds, 'ai-draft'] : setterIds, ['question-unapprove'])
})

test('대회 화면·응시 화면·제출 뒤·내 답안(응시자2), 응시 목록(출제자1), 순위표(외부인)', async ({ page, browser }) => {
  await login(page, 'player2')
  await page.goto(`/contests/${live}`)
  await expectScreen(page, '대회 화면 P 응시 전', ['start-attempt', 'leaderboard-link', ...LOGGED_IN])
  await page.getByTestId('start-attempt').click()
  await expect(page.getByTestId('attempt-question')).toHaveCount(5)
  await expectScreen(page, '응시 화면 P', ['attempt-question', 'answer-choice', 'submit-answers', ...LOGGED_IN])

  // 답은 DB 함수로 내고(3개 맞힘) 화면을 다시 연다
  ok(await rpc('qz_submit_attempt', { p_contest_id: live, p_answers: answers(await sheetOf('player2', live), 3) }, await token('player2')), '제출')
  await page.goto(`/contests/${live}`)
  await expectScreen(page, '대회 화면 P 제출 뒤', ['my-answers-link', 'leaderboard-link', ...LOGGED_IN])
  await page.getByTestId('my-answers-link').click()
  await expect(page.getByTestId('my-answers')).toBeVisible()
  await expectScreen(page, '내 답안 P 공개 전', ['my-answers', 'my-score', 'my-answer-row', 'my-choice', ...LOGGED_IN])

  await login(page, 'setter1')
  await page.goto(`/contests/${live}/attempts`)
  await expect(page.getByTestId('leave-count').first()).toBeVisible()
  await expectScreen(page, '응시 목록 S1', ['leave-count', ...LOGGED_IN])

  const anon = await browser.newPage()
  await anon.goto(`/contests/${live}/leaderboard`)
  await expectScreen(anon, '순위표 A', ['leaderboard-row', 'rank', 'name', 'score', 'elapsed', ...COMMON])
  await anon.close()
})
