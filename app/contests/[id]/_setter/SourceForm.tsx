'use client'

import { useState } from 'react'
import { saveSource } from '@/app/actions/questions'
import type { ReportResult } from '@/lib/question-types'

/** 대회 자료 칸(DESIGN 5.2절). AI 초안 단추(ai-draft)는 6단계에서 이 옆에 둔다. */
export function SourceForm({
  contestId,
  initial,
  onResult,
}: {
  contestId: string
  initial: string
  onResult: ReportResult
}) {
  const [body, setBody] = useState(initial)
  return (
    <section>
      <h2>자료</h2>
      <form
        className="stack"
        action={async (fd) => {
          const r = await saveSource({}, fd)
          const saved = String(fd.get('body') ?? '')
          onResult(r.result, r.ok ? (v) => v.source === saved : undefined)
        }}
      >
        <input type="hidden" name="contest_id" value={contestId} />
        <textarea
          data-testid="source-text"
          name="body"
          rows={8}
          maxLength={20000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <p className="hint">문항의 근거 문장은 이 자료 안에 있어야 승인할 수 있습니다. 20000자까지 넣을 수 있습니다.</p>
        <div>
          <button data-testid="source-save" type="submit">
            자료 저장
          </button>
        </div>
      </form>
    </section>
  )
}
