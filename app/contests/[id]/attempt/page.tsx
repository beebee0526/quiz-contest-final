import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ResultLine } from '@/app/_components/ResultLine'
import { getContestView } from '@/lib/contest-view'
import { toBlocked } from '@/lib/db-errors'
import { createClient } from '@/lib/supabase/server'
import { AttemptSheet, type Sheet } from './AttemptSheet'

/** 응시 화면(DESIGN 5.2절). 데이터는 qz_attempt_sheet 하나로 읽는다. */
export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const view = await getContestView(id)
  if (!view) notFound()
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('qz_attempt_sheet', { p_contest_id: id })
  if (error) {
    // 응시가 없거나 로그인하지 않았으면 대회 화면으로
    if (error.message === 'QZ_NO_ATTEMPT' || error.message === 'QZ_LOGIN') redirect(`/contests/${id}`)
    console.error('qz_attempt_sheet', error.code, error.message)
    return (
      <>
        <h1>{view.contest.title}</h1>
        <ResultLine text={toBlocked(error)} />
      </>
    )
  }
  const sheet = data as Sheet
  return (
    <>
      <h1>{view.contest.title}</h1>
      {sheet.submitted ? (
        <>
          <p>이미 냈습니다</p>
          <p>
            <Link href={`/contests/${id}/my-answers`}>내 답안</Link>
          </p>
        </>
      ) : (
        <AttemptSheet contestId={id} sheet={sheet} />
      )}
    </>
  )
}
