import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getContestView, type MyAttempt } from '@/lib/contest-view'
import { formatKst } from '@/lib/kst'
import type { SetterQuestion } from '@/lib/question-types'
import { createClient } from '@/lib/supabase/server'
import { PlayerPanel, type PlayerState } from './_player/PlayerPanel'
import { SetterPanel } from './_setter/SetterPanel'

function playerState(attempt: MyAttempt | null): PlayerState {
  if (!attempt) return 'none'
  return attempt.submitted_at ? 'submitted' : 'open'
}

/** 그 대회 출제자만 읽는 자료와 문항(RLS와 qz_setter_questions가 막는다) */
async function setterData(contestId: string): Promise<{ source: string; questions: SetterQuestion[] }> {
  const supabase = await createClient()
  const [src, qs] = await Promise.all([
    supabase.from('qz_contest_sources').select('body').eq('contest_id', contestId).maybeSingle(),
    supabase.rpc('qz_setter_questions', { p_contest_id: contestId }),
  ])
  if (qs.error) console.error('qz_setter_questions', qs.error.code, qs.error.message)
  return { source: (src.data?.body as string | undefined) ?? '', questions: (qs.data as SetterQuestion[] | null) ?? [] }
}

/** 대회 화면(DESIGN 5.2절 `/contests/[id]`). 역할별로 다르게 보인다. */
export default async function ContestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const view = await getContestView(id)
  if (!view) notFound()
  const { contest } = view
  const setter = view.isOwner ? await setterData(id) : null
  return (
    <>
      <h1>{contest.title}</h1>
      <p>
        {formatKst(contest.starts_at)} ~ {formatKst(contest.ends_at)} (한국 시각) · {view.status}
      </p>
      <p className="row">
        <Link data-testid="leaderboard-link" href={`/contests/${id}/leaderboard`}>
          순위표
        </Link>
        {view.isOwner && <Link href={`/contests/${id}/attempts`}>응시 목록</Link>}
      </p>
      {setter && <SetterPanel contestId={id} started={view.started} source={setter.source} questions={setter.questions} />}
      {view.profile?.role === 'player' && (
        <PlayerPanel contestId={id} inProgress={view.status === '진행 중'} state={playerState(view.attempt)} />
      )}
    </>
  )
}
