'use client'

import { useTransition } from 'react'
import { unapproveQuestion } from '@/app/actions/questions'
import type { ReportResult, SetterQuestion } from '@/lib/question-types'
import { QuestionDetail } from './QuestionDetail'

/** 승인한 문항 카드. question-approve는 두지 않고, 승인 취소에는 다른 표지를 붙인다(공고 2.6.5항, D-06). */
export function ApprovedCard({
  q,
  readOnly,
  onResult,
}: {
  q: SetterQuestion
  readOnly?: boolean
  onResult?: ReportResult
}) {
  const [pending, start] = useTransition()
  return (
    <article className="card" data-kind="approved">
      <QuestionDetail q={q} />
      {!readOnly && (
        <div className="row">
          <button
            data-testid="question-unapprove"
            type="button"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await unapproveQuestion(q.id)
                onResult?.(r.result, r.ok ? (v) => v.questions.some((x) => x.id === q.id && !x.approved) : undefined)
              })
            }
          >
            승인 취소
          </button>
        </div>
      )}
    </article>
  )
}
