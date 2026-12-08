'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { startAttempt } from '@/app/actions/attempts'
import { ResultLine } from '@/app/_components/ResultLine'

export type PlayerState = 'none' | 'open' | 'submitted'

/**
 * 응시자의 대회 화면(DESIGN 5.2절 응시자 표). 승인 문항 수는 알리지 않는다(R-30).
 * start-attempt는 새 응시에만 붙이고, 이어 풀기에는 붙이지 않는다(R-18).
 */
export function PlayerPanel({ contestId, inProgress, state }: { contestId: string; inProgress: boolean; state: PlayerState }) {
  const [result, setResult] = useState<string>()
  const [pending, start] = useTransition()

  if (state === 'submitted') {
    return (
      <p>
        <Link data-testid="my-answers-link" href={`/contests/${contestId}/my-answers`}>
          내 답안
        </Link>
      </p>
    )
  }
  if (state === 'open') {
    return (
      <p>
        <Link href={`/contests/${contestId}/attempt`}>이어 풀기</Link>
      </p>
    )
  }
  if (!inProgress) return <p>응시 기간이 아닙니다</p>
  return (
    <>
      <ResultLine text={result} />
      <p className="hint">응시를 시작하면 5분 안에 답을 내야 합니다. 응시는 한 번만 할 수 있습니다.</p>
      <button
        data-testid="start-attempt"
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await startAttempt(contestId)
            setResult(r?.result)
          })
        }
      >
        {pending ? '시작하는 중…' : '응시 시작'}
      </button>
    </>
  )
}
