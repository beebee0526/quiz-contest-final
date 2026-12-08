'use client'

import { useTransition } from 'react'
import { approveQuestion, deleteQuestion } from '@/app/actions/questions'
import type { SetterQuestion } from '@/lib/question-types'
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
  onResult?: (text?: string) => void
}) {
  const [pending, start] = useTransition()
  const run = (fn: (id: string) => Promise<{ result?: string }>) =>
    start(async () => {
      const r = await fn(q.id)
      onResult?.(r.result)
    })
  return (
    <article className="card" data-kind="draft">
      <QuestionDetail q={q} />
      {!readOnly && (
        <div className="row">
          <button data-testid="question-approve" type="button" disabled={pending} onClick={() => run(approveQuestion)}>
            승인
          </button>
          <button type="button" disabled={pending} onClick={() => onEdit?.(q)}>
            고치기
          </button>
          <button type="button" disabled={pending} onClick={() => run(deleteQuestion)}>
            삭제
          </button>
        </div>
      )}
    </article>
  )
}
