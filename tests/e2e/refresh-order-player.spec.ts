import { expect, test, type Page } from '@playwright/test'
import type { AccountKey } from '../helpers/clients'
import { emailOf, liveContest, login } from './helpers'

// 응시·로그인·역할 고르기·내 답안에서도 result나 화면이 서버 상태보다 먼저 바뀌지 않는지 잰다.
// (출제자 화면은 refresh-order.spec.ts) 되풀이 횟수는 QZ_REPEAT_PLAYER(기본 9, 대회 하나에 응시자 셋).
// 지각은 300초를 기다려야 해서 QZ_LATE=1일 때만 한 번 돈다.

const REPEAT = Number(process.env.QZ_REPEAT_PLAYER ?? 9)
const PLAYERS: AccountKey[] = ['player1', 'player2', 'player3']

/** 응시 화면에서 고를 수 있는 첫 선택지를 문항마다 고른다. */
async function pickAll(page: Page) {
  const qs = page.getByTestId('attempt-question')
  const n = await qs.count()
  for (let i = 0; i < n; i++) await qs.nth(i).getByTestId('answer-choice').first().click()
}

/** submit-answers를 누르고, result가 prefix로 시작한 바로 그 순간의 화면을 기록한다. */
async function submitAndWatch(page: Page, prefix: string) {
  await page.evaluate((prefix) => {
    const w = window as unknown as { __at: Promise<unknown> }
    w.__at = new Promise((resolve) => {
      const check = () => {
        const r = document.querySelector('[data-testid="result"]')?.textContent ?? ''
        if (!r.startsWith(prefix)) return
        obs.disconnect()
        resolve({
          result: r,
          link: [...document.querySelectorAll('main a')].some((a) => a.textContent === '내 답안'),
          submitGone: !document.querySelector('[data-testid="submit-answers"]'),
        })
      }
      const obs = new MutationObserver(check)
      obs.observe(document.body, { subtree: true, childList: true, characterData: true })
    })
  }, prefix)
  await page.getByTestId('submit-answers').click()
  return (await page.evaluate(() => (window as unknown as { __at: Promise<unknown> }).__at)) as {
    result: string
    link: boolean
    submitGone: boolean
  }
}

/** 제출 직후 다른 화면을 열었을 때 기다리지 않고 바로 읽은 값 */
async function afterSubmit(page: Page, id: string, name: string) {
  await page.goto(`/contests/${id}/my-answers`)
  const score = (await page.getByTestId('my-score').textContent()) ?? null
  const rows = await page.getByTestId('my-answer-row').count()
  await page.goto(`/contests/${id}`)
  const myLink = await page.getByTestId('my-answers-link').count()
  const start = await page.getByTestId('start-attempt').count()
  await page.goto(`/contests/${id}/leaderboard`)
  const board = await page.getByTestId('leaderboard-row').filter({ hasText: name }).count()
  return { score, rows, myLink, start, board }
}

test(`응시 시작과 제출을 ${REPEAT}번: 「제출」이 보인 순간 내 답안 링크가 있고, 곧바로 연 내 답안·대회·순위표가 제출을 반영한다`, async ({ page }) => {
  test.setTimeout(REPEAT * 60_000 + 60_000)
  let fails = 0
  let id = ''
  for (let n = 1; n <= REPEAT; n++) {
    const key = PLAYERS[(n - 1) % PLAYERS.length]
    if ((n - 1) % PLAYERS.length === 0) id = await liveContest({ minutes: 30 })
    await login(page, key)
    const name = ((await page.locator('header').textContent()) ?? '').match(/응시자\d/)?.[0] ?? ''
    await page.goto(`/contests/${id}`)
    // 응시 시작: 주소가 /attempt로 바뀐 순간 문항이 있는가
    await page.evaluate(() => {
      const w = window as unknown as { __startAt: Promise<number> }
      w.__startAt = new Promise((resolve) => {
        const t = setInterval(() => {
          if (location.pathname.endsWith('/attempt')) {
            clearInterval(t)
            resolve(document.querySelectorAll('[data-testid="attempt-question"]').length)
          }
        }, 5)
      })
    })
    await page.getByTestId('start-attempt').click()
    const qAtUrl = await page.evaluate(() => (window as unknown as { __startAt: Promise<number> }).__startAt)
    await expect(page.getByTestId('attempt-question')).toHaveCount(5)
    await pickAll(page)
    const at = await submitAndWatch(page, '제출')
    const after = await afterSubmit(page, id, name)
    const ok =
      qAtUrl === 5 &&
      at.link &&
      at.submitGone &&
      after.score === at.result.match(/\d+/)?.[0] &&
      after.rows === 5 &&
      after.myLink === 1 &&
      after.start === 0 &&
      after.board === 1
    if (!ok) fails++
    console.log(
      `${String(n).padStart(2)}회 ${key} 시작 순간 문항 ${qAtUrl}개 · result「${at.result}」순간 내 답안 링크 ${at.link ? '있음' : '없음'}, 제출 단추 ${at.submitGone ? '없음' : '남음'}` +
        ` · 곧바로 내 답안 my-score=${after.score} 행 ${after.rows} · 대회 화면 my-answers-link ${after.myLink} start-attempt ${after.start} · 순위표 ${name} ${after.board}줄`,
    )
  }
  console.log(`응시 시작·제출 실패: ${fails}/${REPEAT}`)
  expect(fails).toBe(0)
})

test('지각 한 번: 「지각」이 보인 순간 내 답안 링크가 있고, 곧바로 연 내 답안은 0점·지각, 순위표에는 없다', async ({ page }) => {
  test.skip(process.env.QZ_LATE !== '1', 'QZ_LATE=1일 때만(300초 기다림)')
  test.setTimeout(10 * 60_000)
  const id = await liveContest({ minutes: 8 })
  await login(page, 'player1')
  await page.goto(`/contests/${id}`)
  await page.getByTestId('start-attempt').click()
  await expect(page.getByTestId('attempt-question')).toHaveCount(5)
  await pickAll(page)
  await page.waitForTimeout(305_000)
  await expect(page.locator('main')).toContainText('제한 시간이 지났습니다')
  const at = await submitAndWatch(page, '지각')
  const after = await afterSubmit(page, id, '응시자1')
  const late = await page.goto(`/contests/${id}/my-answers`).then(() => page.getByTestId('my-answers').textContent())
  console.log(
    `지각 result「${at.result}」순간 내 답안 링크 ${at.link ? '있음' : '없음'}, 제출 단추 ${at.submitGone ? '없음' : '남음'}` +
      ` · 곧바로 내 답안 my-score=${after.score} 지각 안내 ${late?.includes('지각') ? '있음' : '없음'} · 순위표 응시자1 ${after.board}줄`,
  )
  expect(at.link && at.submitGone && after.score === '0' && late?.includes('지각') && after.board === 0).toBe(true)
})

test(`로그인 ${REPEAT}번: logout이 보인 순간 login-email은 없고, 틀린 비밀번호의 「막힘」은 로그인 칸과 함께 보인다`, async ({ page }) => {
  test.setTimeout(REPEAT * 20_000 + 30_000)
  let fails = 0
  for (let n = 1; n <= REPEAT; n++) {
    const key = PLAYERS[(n - 1) % PLAYERS.length]
    await page.goto('/')
    if (await page.getByTestId('logout').count()) {
      await page.getByTestId('logout').click()
      await expect(page.getByTestId('login-email')).toBeVisible()
    }
    // 틀린 비밀번호
    await page.getByTestId('login-email').fill(emailOf(key))
    await page.getByTestId('login-password').fill('x'.repeat(12))
    await page.getByTestId('login-submit').click()
    await expect(page.getByTestId('result')).toHaveText(/^막힘/)
    const blockedOk = (await page.getByTestId('logout').count()) === 0 && (await page.getByTestId('login-email').count()) === 1
    // 맞는 비밀번호: logout이 처음 보인 순간에 login-email이 남아 있는가
    await page.evaluate(() => {
      const w = window as unknown as { __loginAt: Promise<unknown> }
      w.__loginAt = new Promise((resolve) => {
        const obs = new MutationObserver(() => {
          if (!document.querySelector('[data-testid="logout"]')) return
          obs.disconnect()
          resolve({ email: !!document.querySelector('[data-testid="login-email"]'), result: document.querySelector('[data-testid="result"]')?.textContent ?? null })
        })
        obs.observe(document.body, { subtree: true, childList: true })
      })
    })
    // 폼 동작이 끝나면 React가 칸을 비우므로 이메일도 다시 넣는다
    await page.getByTestId('login-email').fill(emailOf(key))
    await page.getByTestId('login-password').fill(process.env[`QZ_${key.toUpperCase()}_PASSWORD`] ?? '')
    await page.getByTestId('login-submit').click()
    const at = (await page.evaluate(() => (window as unknown as { __loginAt: Promise<unknown> }).__loginAt)) as { email: boolean; result: string | null }
    const ok = blockedOk && !at.email && at.result === null
    if (!ok) fails++
    console.log(`${n}회 ${key} 틀린 비밀번호 ${blockedOk ? '막힘·로그인 칸 그대로' : '이상'} · logout이 보인 순간 login-email ${at.email ? '남음' : '없음'}, result ${JSON.stringify(at.result)}`)
  }
  console.log(`로그인 실패: ${fails}/${REPEAT}`)
  expect(fails).toBe(0)
})

test('역할 고르기(막힘 경로): 공백 이름을 내면 「막힘」과 함께 양식이 그대로 있다', async ({ page }) => {
  // 성공 경로는 역할이 한 번만 정해져 시험 계정을 되돌릴 수 없으므로 돌리지 않는다
  // norole 계정은 DB 시험(TR-03)이 역할을 정하고 나면 역할이 생긴다. 그러면 이 시험은 건너뛴다.
  let free = false
  for (const key of ['norole1', 'norole2'] as AccountKey[]) {
    await login(page, key)
    await page.goto('/onboarding')
    if ((free = /\/onboarding$/.test(page.url()))) break
  }
  test.skip(!free, 'norole1·norole2 모두 이미 역할이 있어 역할 선택 화면이 열리지 않는다')
  await expect(page.locator('input[name="role"]').first()).toBeVisible()
  await page.locator('input[name="display_name"]').fill('   ')
  await page.locator('input[name="role"][value="player"]').check()
  await page.getByRole('button', { name: '저장' }).click()
  await expect(page.getByTestId('result')).toHaveText(/^막힘/)
  const form = await page.locator('input[name="role"]').count()
  console.log(`역할 고르기 막힘 result「${await page.getByTestId('result').textContent()}」· 주소 ${new URL(page.url()).pathname} · 역할 칸 ${form}개`)
  expect(form).toBe(2)
})
