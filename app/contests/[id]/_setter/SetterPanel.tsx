'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { ResultLine } from '@/app/_components/ResultLine'
import type { ReportResult, SetterQuestion, SetterView } from '@/lib/question-types'
import { ApprovedCard } from './ApprovedCard'
import { DraftCard } from './DraftCard'
import { QuestionForm } from './QuestionForm'
import { SourceForm } from './SourceForm'

/** 그 대회 출제자의 화면(DESIGN 5.2절). result는 이 화면 위의 하나뿐이다. */
export function SetterPanel({
  contestId,
  started,
  source,
  questions,
}: {
  contestId: string
  started: boolean
  source: string
  questions: SetterQuestion[]
}) {
  const [done, setDone] = useState<{ text?: string; ready?: (v: SetterView) => boolean }>({})
  const [editing, setEditing] = useState<SetterQuestion | null>(null)
  const router = useRouter()
  // 서버 동작은 반환값을 먼저 돌려주고 갱신된 화면은 뒤이어 흘려보낸다.
  // 그래서 「완료」는 바뀐 내용이 props에 들어온 그 렌더에서 목록과 함께 그린다.
  const waiting = !!done.ready && !done.ready({ source, questions })
  const result = waiting ? undefined : done.text
  const setResult: ReportResult = (text, ready) => setDone({ text, ready })
  useEffect(() => {
    if (!waiting) return
    // 갱신된 화면이 오지 않으면 다시 받아 온다(저장은 이미 끝났다). 세 번 받아도 맞지 않으면 기다리기를 그만둔다.
    let tries = 0
    const timer = setInterval(() => {
      if (++tries <= 3) router.refresh()
      else setDone((d) => ({ text: d.text }))
    }, 3_000)
    return () => clearInterval(timer)
  }, [waiting, router])
  const drafts = questions.filter((q) => !q.approved)
  const approved = questions.filter((q) => q.approved)
  const count = `승인 ${approved.length}개 · 초안 ${drafts.length}개 (응시하려면 승인 문항이 5~20개여야 합니다)`

  if (started) {
    return (
      <>
        <p className="notice">대회가 시작되어 문항을 고칠 수 없습니다</p>
        <p className="hint">{count}</p>
        <h2>초안</h2>
        {drafts.length === 0 ? <p>없음</p> : drafts.map((q) => <DraftCard key={q.id} q={q} readOnly />)}
        <h2>승인한 문항</h2>
        {approved.length === 0 ? <p>없음</p> : approved.map((q) => <ApprovedCard key={q.id} q={q} readOnly />)}
      </>
    )
  }

  return (
    <>
      <ResultLine text={result} />
      <SourceForm contestId={contestId} initial={source} knownIds={questions.map((q) => q.id)} onResult={setResult} />
      <QuestionForm
        key={editing?.id ?? 'new'}
        contestId={contestId}
        editing={editing}
        onDone={() => setEditing(null)}
        onResult={setResult}
      />
      <p className="hint">{count}</p>
      <h2>초안</h2>
      {drafts.length === 0 ? (
        <p>없음</p>
      ) : (
        drafts.map((q) => (
          <DraftCard
            key={q.id}
            q={q}
            onResult={setResult}
            onEdit={(x) => {
              setEditing(x)
              document.querySelector('[data-testid="question-body"]')?.scrollIntoView({ block: 'center' })
            }}
          />
        ))
      )}
      <h2>승인한 문항</h2>
      {approved.length === 0 ? <p>없음</p> : approved.map((q) => <ApprovedCard key={q.id} q={q} onResult={setResult} />)}
    </>
  )
}
