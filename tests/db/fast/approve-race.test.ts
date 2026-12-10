import { expect, test } from 'vitest'
import { rest, rpc, signIn } from '../../helpers/clients'
import { addQuestion, makeContest, saveSource } from '../../helpers/fixtures'

// REVIEW-1 R-46: 승인(qz_approve_question)과 자료 저장(근거를 뺀 자료)을 동시에 보낸다.
// 둘 다 성공하면 「근거가 저장된 자료에 없는 승인 문항」이 남는다. 그런 경우가 한 번도 없어야 한다.

const CONTESTS = 5
const ROUNDS = 20
const ev = (i: number) => `근거표지-${i}-끝`
const sourceWithout = (skip: number) =>
  ['동시 요청 시험 자료.', ...Array.from({ length: ROUNDS }, (_, i) => (i === skip ? '' : ev(i)))].join('\n')

type SetterRow = { id: string; approved: boolean; evidence: string }

async function race(contestId: string, token: string): Promise<string[]> {
  await saveSource('setter1', contestId, sourceWithout(-1))
  const bad: string[] = []
  for (let i = 0; i < ROUNDS; i++) {
    const qid = await addQuestion('setter1', contestId, { evidence: ev(i) })
    const [a, s] = await Promise.all([
      rpc('qz_approve_question', { p_question_id: qid }, token),
      rest('/qz_contest_sources?on_conflict=contest_id', {
        token,
        body: { contest_id: contestId, body: sourceWithout(i) },
        prefer: 'resolution=merge-duplicates,return=minimal',
      }),
    ])
    // 저장된 상태를 다시 읽어 판정한다
    const src = (await rest(`/qz_contest_sources?contest_id=eq.${contestId}&select=body`, { token })).json as { body: string }[]
    const rows = (await rpc('qz_setter_questions', { p_contest_id: contestId }, token)).json as SetterRow[]
    const q = rows.find((r) => r.id === qid)
    if (q?.approved && !src[0].body.includes(ev(i))) bad.push(`라운드 ${i}: 승인 ${a.status}, 자료 저장 ${s.status}`)
  }
  return bad
}

test(`R-46 승인과 근거를 뺀 자료 저장을 동시에 ${CONTESTS * ROUNDS}번: 근거 없는 승인 문항이 남지 않는다`, { timeout: 600_000 }, async () => {
  const { token } = await signIn('setter1')
  const ids = await Promise.all(Array.from({ length: CONTESTS }, () => makeContest('setter1', { startsInSec: 3600, minutes: 30 })))
  const bad = (await Promise.all(ids.map((id) => race(id, token)))).flat()
  console.log(`동시 요청 ${CONTESTS * ROUNDS}번 중 근거 없는 승인 ${bad.length}번`, bad)
  expect(bad).toEqual([])
})
