import { expect, test, type Page } from '@playwright/test'
import { DEFAULT_EVIDENCE, DEFAULT_SOURCE, dbNow, makeContest, tail } from '../helpers/fixtures'
import { login } from './helpers'

// 「완료」 result가 목록 갱신보다 먼저 보이면 안 된다(공고 2.6.10항, T-09).
// 채점 프로그램은 저장 직후 그 본문이 보이는 초안의 question-approve를 누르므로,
// result가 바뀌는 그 순간에 화면이 이미 갱신되어 있는지를 화면 안에서 잰다.
// 되풀이 횟수는 QZ_REPEAT(기본 20).

const REPEAT = Number(process.env.QZ_REPEAT ?? 20)
const GIVE_UP_MS = 8_000

type Want = 'draft' | 'approved' | 'gone'
type Watch = { atResult: boolean | null; lagMs: number | null; timedOut?: boolean }

/** 단추를 누르기 전에 건다: result가 text로 바뀐 순간 body 카드가 want 상태였는지, 아니면 몇 ms 뒤에 그렇게 됐는지 잰다. */
async function arm(page: Page, text: string, body: string, want: Want) {
  await page.evaluate(
    ({ text, body, want, giveUp }) => {
      const w = window as unknown as { __watch: Promise<unknown> }
      w.__watch = new Promise((resolve) => {
        let resultAt: number | null = null
        let atResult: boolean | null = null
        const ready = () => {
          const cards = [...document.querySelectorAll('article.card')].filter((c) => c.textContent?.includes(body))
          if (want === 'gone') return cards.length === 0
          if (cards.length !== 1 || cards[0].getAttribute('data-kind') !== want) return false
          const approve = cards[0].querySelector('[data-testid="question-approve"]')
          return want === 'draft' ? !!approve : !approve
        }
        const check = () => {
          const r = document.querySelector('[data-testid="result"]')?.textContent
          if (resultAt === null && r === text) {
            resultAt = performance.now()
            atResult = ready()
          }
          if (resultAt !== null && ready()) {
            obs.disconnect()
            clearTimeout(timer)
            resolve({ atResult, lagMs: Math.round(performance.now() - resultAt) })
          }
        }
        const obs = new MutationObserver(check)
        obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true })
        const timer = setTimeout(() => {
          obs.disconnect()
          resolve({ atResult, lagMs: null, timedOut: true })
        }, giveUp)
      })
    },
    { text, body, want, giveUp: GIVE_UP_MS },
  )
}

const collect = (page: Page) => page.evaluate(() => (window as unknown as { __watch: Promise<Watch> }).__watch)

test(`저장·승인·승인 취소·삭제를 ${REPEAT}번: result의 「완료」가 목록 갱신보다 먼저 보이지 않는다`, async ({ page }) => {
  test.setTimeout(REPEAT * 40_000 + 60_000)
  const id = await makeContest('setter1', { startsInSec: 3600, minutes: 30 })
  await login(page, 'setter1')
  await page.goto(`/contests/${id}`)
  const build = await page.getByTestId('build-sha').textContent()
  console.log(`대상 ${page.url()} build-sha=${build}`)

  await page.getByTestId('source-text').fill(DEFAULT_SOURCE)
  await page.getByTestId('source-save').click()
  await expect(page.getByTestId('result')).toHaveText('완료: 자료를 저장했습니다')

  const steps: { name: string; text: string; want: Want; click: (body: string) => Promise<void> }[] = [
    {
      name: '저장',
      text: '완료: 초안을 저장했습니다',
      want: 'draft',
      click: async (body) => {
        await page.getByTestId('question-body').fill(body)
        for (const [i, c] of ['가', '나', '다', '라'].entries()) await page.getByTestId(`question-choice-${i + 1}`).fill(`${c}${body}`)
        await page.getByTestId('question-correct').selectOption('1')
        await page.getByTestId('question-evidence').fill(DEFAULT_EVIDENCE)
        await page.getByTestId('question-evidence-source').fill('시험용 자료')
        await page.getByTestId('question-save').click()
      },
    },
    {
      name: '승인',
      text: '완료: 문항을 승인했습니다',
      want: 'approved',
      click: (body) => page.locator('[data-kind="draft"]').filter({ hasText: body }).getByTestId('question-approve').click({ timeout: 1_000 }),
    },
    {
      name: '승인 취소',
      text: '완료: 승인을 취소했습니다',
      want: 'draft',
      click: (body) => page.locator('[data-kind="approved"]').filter({ hasText: body }).getByTestId('question-unapprove').click({ timeout: 1_000 }),
    },
    {
      name: '삭제',
      text: '완료: 초안을 삭제했습니다',
      want: 'gone',
      click: (body) => page.locator('[data-kind="draft"]').filter({ hasText: body }).getByRole('button', { name: '삭제' }).click({ timeout: 1_000 }),
    },
  ]
  const fails: Record<string, number> = Object.fromEntries(steps.map((s) => [s.name, 0]))
  const reloads: Record<string, number> = Object.fromEntries(steps.map((s) => [s.name, 0]))

  for (let n = 1; n <= REPEAT; n++) {
    const body = `되풀이 ${n} ${tail()}`
    const line: string[] = []
    for (const s of steps) {
      await arm(page, s.text, body, s.want)
      await s.click(body)
      const w = await collect(page)
      if (w.atResult === null) throw new Error(`${n}회 ${s.name}: ${GIVE_UP_MS}ms 안에 result가 「${s.text}」가 되지 않음`)
      if (!w.atResult) fails[s.name]++
      if (w.timedOut) {
        // 갱신이 끝내 오지 않으면 새로 고침해서 다음 단계로 간다
        reloads[s.name]++
        await page.reload()
      }
      line.push(`${s.name}=${w.atResult ? '바로' : w.timedOut ? `안 옴(${GIVE_UP_MS}ms)` : `늦음 ${w.lagMs}ms`}`)
    }
    console.log(`${String(n).padStart(2)}회 ${line.join(' · ')}`)
  }
  const total = Object.values(fails).reduce((a, b) => a + b, 0)
  console.log(`실패(「완료」가 갱신보다 먼저): ${steps.map((s) => `${s.name} ${fails[s.name]}/${REPEAT}`).join(', ')}`)
  console.log(`그중 ${GIVE_UP_MS}ms 안에 갱신이 오지 않아 새로 고침: ${steps.map((s) => `${s.name} ${reloads[s.name]}`).join(', ')}`)
  expect(total).toBe(0)
})

const CONTEST_REPEAT = Number(process.env.QZ_CONTEST_REPEAT ?? 5)
const kstLocal = (d: Date) => new Date(d.getTime() + 9 * 3600_000).toISOString().slice(0, 16)

test(`대회 개최를 ${CONTEST_REPEAT}번: 대회 화면 주소로 바뀐 순간 그 대회 제목이 있고, 첫 화면에 곧바로 contest-link가 있다`, async ({ page }) => {
  test.setTimeout(CONTEST_REPEAT * 40_000 + 60_000)
  await login(page, 'setter1')
  let fails = 0
  for (let n = 1; n <= CONTEST_REPEAT; n++) {
    await page.goto('/contests/new')
    const title = `[시험] 개최 되풀이 ${n} ${tail()}`
    const now = await dbNow()
    await page.getByTestId('contest-title').fill(title)
    await page.getByTestId('contest-starts').fill(kstLocal(new Date(now.getTime() + 10 * 60_000)))
    await page.getByTestId('contest-ends').fill(kstLocal(new Date(now.getTime() + 40 * 60_000)))
    // 주소가 바뀌는 순간의 h1을 화면 안에서 잰다
    await page.evaluate(() => {
      const w = window as unknown as { __h1AtUrl: Promise<string | null> }
      w.__h1AtUrl = new Promise((resolve) => {
        const timer = setInterval(() => {
          if (/\/contests\/[0-9a-f-]{36}$/.test(location.pathname)) {
            clearInterval(timer)
            resolve(document.querySelector('h1')?.textContent ?? null)
          }
        }, 5)
      })
    })
    await page.getByTestId('contest-save').click()
    const h1 = await page.evaluate(() => (window as unknown as { __h1AtUrl: Promise<string | null> }).__h1AtUrl)
    await page.goto('/')
    const links = await page.getByTestId('contest-link').filter({ hasText: title }).count()
    const ok = h1 === title && links === 1
    if (!ok) fails++
    console.log(`${n}회 주소가 바뀐 순간 h1=${h1 === title ? '새 대회 제목' : JSON.stringify(h1)} · 첫 화면 contest-link ${links}개`)
  }
  console.log(`대회 개최 실패: ${fails}/${CONTEST_REPEAT}`)
  expect(fails).toBe(0)
})
