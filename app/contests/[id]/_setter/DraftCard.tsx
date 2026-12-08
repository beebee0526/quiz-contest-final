'use client'

import { useTransition } from 'react'
import { approveQuestion, deleteQuestion } from '@/app/actions/questions'
import type { ReportResult, SetterQuestion, SetterView } from '@/lib/question-types'
import { QuestionDetail } from './QuestionDetail'

/** 초안 카드 하나(T-10: 카드마다 본문 하나, question-approve 하나). readOnly면 단추가 없다. */
export function DraftCard({
  q,
  readOnly,
  onEdit,
  onResult,
}: {
  q: SetterQuestion
  readOnly?: boolean
  onEdit?: (q: SetterQuestion) => void
  onResult?: ReportResult
}) {
  const [pending, start] = useTransition()
  const run = (fn: (id: string) => Promise<{ result?: string; ok?: boolean }>, ready: (v: SetterView) => boolean) =>
    start(async () => {
      const r = await fn(q.id)
      onResult?.(r.result, r.ok ? ready : undefined)
    })
  const approved = (v: SetterView) => v.questions.some((x) => x.id === q.id && x.approved)
  const gone = (v: SetterView) => !v.questions.some((x) => x.id === q.id)
  return (
    <article className="card" data-kind="draft">
      <QuestionDetail q={q} />
      {!readOnly && (
        <div className="row">
          <button data-testid="question-approve" type="button" disabled={pending} onClick={() => run(approveQuestion, approved)}>
            승인
          </button>
          <button type="button" disabled={pending} onClick={() => onEdit?.(q)}>
            고치기
          </button>
          <button type="button" disabled={pending} onClick={() => run(deleteQuestion, gone)}>
            삭제
          </button>
        </div>
      )}
    </article>
  )
}
