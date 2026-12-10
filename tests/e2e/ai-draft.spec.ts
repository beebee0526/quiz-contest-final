import { expect, test } from '@playwright/test'
import { blockOf, rest, rpc, signIn } from '../helpers/clients'
import { DEFAULT_SOURCE, makeContest, saveSource } from '../helpers/fixtures'
import { login } from './helpers'

// PLAN 과제 6.2, DESIGN 8.1절, PRD R-43·R-44, 기본 기능 ⑧.
// 오픈라우터를 실제로 부르는 시험은 첫 번째 하나뿐이다(setter1의 10분 5회 횟수를 아낀다).

const draftCards = (page: import('@playwright/test').Page) => page.locator('[data-kind="draft"]')

test('기본 기능 ⑧: 자료를 넣고 ai-draft → 30초 안에 result가 완료나 실패, 완료면 초안 카드가 늘고 실패면 안내에 「아래 칸」', async ({ page }) => {
  test.setTimeout(90_000)
  const id = await makeContest('setter1', { startsInSec: 3600, minutes: 30 })
  await login(page, 'setter1')
  await page.goto(`/contests/${id}`)
  await page.getByTestId('source-text').fill(DEFAULT_SOURCE)
  const before = await draftCards(page).count()

  // result가 「완료」로 바뀐 그 순간의 초안 카드 수를 화면 안에서 잰다
  await page.evaluate(() => {
    const w = window as unknown as { __ai: Promise<{ text: string; cards: number }> }
    w.__ai = new Promise((resolve) => {
      const obs = new MutationObserver(() => {
        const t = document.querySelector('[data-testid="result"]')?.textContent ?? ''
        if (!/^(완료|실패|막힘)/.test(t)) return
        obs.disconnect()
        resolve({ text: t, cards: document.querySelectorAll('[data-kind="draft"]').length })
      })
      obs.observe(document.body, { subtree: true, childList: true, characterData: true })
    })
  })
  const t0 = Date.now()
  await page.getByTestId('ai-draft').click()
  await expect(page.getByTestId('ai-draft')).toBeDisabled()
  await expect(page.getByTestId('ai-draft')).toHaveText('만드는 중…')
  await expect(page.getByTestId('result')).toHaveText(/^(완료|실패): /, { timeout: 30_000 })
  const at = await page.evaluate(() => (window as unknown as { __ai: Promise<{ text: string; cards: number }> }).__ai)
  const ms = Date.now() - t0
  console.log(`ai-draft ${ms}ms · result「${at.text}」· 그 순간 초안 카드 ${before} → ${at.cards}`)
  expect(ms).toBeLessThan(30_000)
  await expect(page.getByTestId('ai-draft')).toBeEnabled()
  if (at.text.startsWith('완료')) {
    const n = Number(at.text.match(/AI 초안 (\d+)개/)?.[1])
    expect(n).toBeGreaterThanOrEqual(1)
    expect(n).toBeLessThanOrEqual(3)
    expect(at.cards).toBe(before + n)
    // 새 초안에도 question-approve가 있다(승인은 아직 하지 않았다)
    await expect(draftCards(page).getByTestId('question-approve')).toHaveCount(before + n)
    await expect(page.locator('[data-kind="approved"]')).toHaveCount(0)
  } else {
    expect(at.text).toContain('아래 칸')
    await expect(page.getByTestId('question-body')).toBeFocused()
  }
})

test('빈 자료로 ai-draft를 누르면 「실패」 안내와 함께 손 칸으로 옮긴다', async ({ page }) => {
  const id = await makeContest('setter1', { startsInSec: 3600, minutes: 30 })
  await login(page, 'setter1')
  await page.goto(`/contests/${id}`)
  await page.getByTestId('source-text').fill('   ')
  await page.getByTestId('ai-draft').click()
  await expect(page.getByTestId('result')).toHaveText(/^실패: 자료가 비어 있습니다/)
  await expect(page.getByTestId('result')).toContainText('아래 칸')
  await expect(page.getByTestId('question-body')).toBeFocused()
  await expect(draftCards(page)).toHaveCount(0)
})

test('외부 Origin으로 POST하면 403', async ({ request, baseURL }) => {
  const id = await makeContest('setter1', { startsInSec: 3600, minutes: 30 })
  const r = await request.post('/api/ai-draft', {
    headers: { origin: 'https://evil.example' },
    data: { contestId: id, sourceText: DEFAULT_SOURCE },
  })
  expect(r.status()).toBe(403)
  expect(await r.json()).toMatchObject({ ok: false, kind: '막힘' })
  // 같은 origin이라도 로그인하지 않으면 401
  const anon = await request.post('/api/ai-draft', {
    headers: { origin: new URL(baseURL!).origin },
    data: { contestId: id, sourceText: DEFAULT_SOURCE },
  })
  expect(anon.status()).toBe(401)
  // GET은 405
  expect((await request.get('/api/ai-draft')).status()).toBe(405)
})

test('응시자가 같은 origin으로 부르면 「막힘」(출제자만, R-43)', async ({ page }) => {
  const id = await makeContest('setter1', { startsInSec: 3600, minutes: 30 })
  await login(page, 'player1')
  const r = await page.evaluate(
    async ({ id, src }) => {
      const res = await fetch('/api/ai-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contestId: id, sourceText: src }),
      })
      return { status: res.status, body: await res.json() }
    },
    { id, src: DEFAULT_SOURCE },
  )
  expect(r.body).toMatchObject({ ok: false, kind: '막힘' })
})

// REVIEW-1 S-07: 횟수(10분 5회)에 걸린 요청은 저장된 자료를 바꾸지 않는다.
// 횟수는 qz_ai_take_quota를 직접 불러 채운다(오픈라우터는 부르지 않음). 횟수 시험용 계정인 출제자2로 한다(ai-quota.test.ts와 같음).
test('횟수에 걸린 ai-draft는 「막힘」이고 저장된 자료를 바꾸지 않는다', async ({ page }) => {
  const id = await makeContest('setter2', { startsInSec: 3600, minutes: 30 })
  await saveSource('setter2', id, DEFAULT_SOURCE)
  const { token } = await signIn('setter2')
  for (let i = 0; i < 6; i++) {
    if (blockOf(await rpc('qz_ai_take_quota', { p_contest_id: id }, token)) === 'QZ_AI_QUOTA') break
  }
  expect(blockOf(await rpc('qz_ai_take_quota', { p_contest_id: id }, token))).toBe('QZ_AI_QUOTA')

  await login(page, 'setter2')
  await page.goto(`/contests/${id}`)
  const r = await page.evaluate(async (id) => {
    const res = await fetch('/api/ai-draft', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contestId: id, sourceText: '횟수에 걸린 요청이 보낸 다른 자료' }),
    })
    return { status: res.status, body: await res.json() }
  }, id)
  expect(r.body).toMatchObject({ ok: false, kind: '막힘' })
  const src = (await rest(`/qz_contest_sources?contest_id=eq.${id}&select=body`, { token })).json as { body: string }[]
  expect(src[0].body).toBe(DEFAULT_SOURCE)
})
