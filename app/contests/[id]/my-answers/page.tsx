import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ResultLine } from '@/app/_components/ResultLine'
import { getContestView } from '@/lib/contest-view'
import { toBlocked } from '@/lib/db-errors'
import { formatKst } from '@/lib/kst'
import { createClient } from '@/lib/supabase/server'

type Row = { position: number; my_choice: string | null; body?: string; correct_choice?: string }
type MyAnswers = { score: number; is_late: boolean; revealed: boolean; reveal_at: string; rows: Row[] }

/**
 * 내 답안(DESIGN 5.2절, R-32, R-33, C-09). 데이터는 qz_my_answers.
 * 공개 전 행에는 순번과 my-choice만 둔다. 「정답」이 든 안내는 행 밖에 둔다.
 */
export default async function MyAnswersPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const view = await getContestView(id)
  if (!view) notFound()
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('qz_my_answers', { p_contest_id: id })
  const back = (
    <p>
      <Link href={`/contests/${id}`}>대회 화면으로</Link>
    </p>
  )
  if (error) {
    console.error('qz_my_answers', error.code, error.message)
    return (
      <>
        <h1>{view.contest.title}: 내 답안</h1>
        <ResultLine text={toBlocked(error)} />
        {back}
      </>
    )
  }
  const a = data as MyAnswers
  return (
    <>
      <h1>{view.contest.title}: 내 답안</h1>
      <section data-testid="my-answers">
        <p>
          내 점수 <span data-testid="my-score">{a.score}</span>
        </p>
        {a.is_late && <p>지각 제출이라 0점입니다</p>}
        <ol className="answer-rows">
          {a.rows.map((r) => (
            <li key={r.position} data-testid="my-answer-row">
              {r.position}번
              {a.revealed && <> · {r.body}</>} · 내 답 <span data-testid="my-choice">{r.my_choice ?? '(고르지 않음)'}</span>
              {a.revealed && (
                <>
                  {' '}
                  · 정답 <span data-testid="correct-choice">{r.correct_choice}</span>
                </>
              )}
            </li>
          ))}
        </ol>
      </section>
      {!a.revealed && <p className="hint">공개 시각 {formatKst(a.reveal_at)}(한국 시각) 뒤에 정답을 볼 수 있습니다</p>}
      {back}
    </>
  )
}
