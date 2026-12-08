'use client'

import { useState } from 'react'
import { saveSource } from '@/app/actions/questions'
import type { ReportResult } from '@/lib/question-types'
import { AiDraftButton } from './AiDraftButton'

/** 대회 자료 칸과 AI 초안 단추(DESIGN 5.2절, 8.1절). */
export function SourceForm({
  contestId,
  initial,
  knownIds,
  onResult,
}: {
  contestId: string
  initial: string
  knownIds: string[]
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
        <div className="row">
          <button data-testid="source-save" type="submit">
            자료 저장
          </button>
          <AiDraftButton contestId={contestId} source={body} knownIds={knownIds} onResult={onResult} />
        </div>
        <p className="hint">AI 초안은 지금 칸의 자료를 저장한 뒤 그 자료로 초안을 3개까지 만듭니다. 승인 전에 기준·근거·출처를 확인하세요.</p>
      </form>
    </section>
  )
}
