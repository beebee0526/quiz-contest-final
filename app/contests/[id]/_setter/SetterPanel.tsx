'use client'

import { useState } from 'react'
import { ResultLine } from '@/app/_components/ResultLine'
import type { SetterQuestion } from '@/lib/question-types'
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
  const [result, setResult] = useState<string>()
  const [editing, setEditing] = useState<SetterQuestion | null>(null)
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
      <SourceForm contestId={contestId} initial={source} onResult={setResult} />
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
