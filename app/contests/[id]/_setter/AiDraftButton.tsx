'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { ReportResult } from '@/lib/question-types'
import type { AiDraftResponse } from '@/lib/server/request-guard'

/**
 * AI 초안 단추(DESIGN 8.1절, R-43·R-44). 지금 source-text 칸의 자료를 보낸다.
 * 처리 중에는 누를 수 없고 「만드는 중…」을 보인다. 실패하면 손으로 넣는 칸(question-body)으로 옮긴다.
 */
export function AiDraftButton({
  contestId,
  source,
  knownIds,
  onResult,
}: {
  contestId: string
  source: string
  knownIds: string[]
  onResult: ReportResult
}) {
  const [busy, setBusy] = useState(false)
  const router = useRouter()

  const toManual = () => {
    const el = document.querySelector<HTMLTextAreaElement>('[data-testid="question-body"]')
    el?.scrollIntoView({ block: 'center' })
    el?.focus()
  }

  const run = async () => {
    if (busy) return
    setBusy(true)
    onResult(undefined)
    const before = new Set(knownIds)
    let r: AiDraftResponse
    try {
      const res = await fetch('/api/ai-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contestId, sourceText: source }),
      })
      r = (await res.json()) as AiDraftResponse
    } catch {
      r = { ok: false, kind: '실패', message: 'AI 초안을 만들지 못했습니다. 아래 칸에 직접 넣어 주세요' }
    }
    setBusy(false)
    if (r.ok) {
      // 새 초안이 목록에 들어온 렌더에서 「완료」를 함께 그린다(SetterPanel)
      onResult(`완료: AI 초안 ${r.count}개를 만들었습니다. 승인 전에 기준·근거·출처를 확인하세요`, (v) =>
        v.questions.filter((q) => !before.has(q.id)).length >= r.count,
      )
      router.refresh()
      return
    }
    onResult(`${r.kind}: ${r.message}`)
    if (r.kind === '실패') toManual()
  }

  return (
    <button data-testid="ai-draft" type="button" disabled={busy} onClick={run}>
      {busy ? '만드는 중…' : 'AI 초안 만들기'}
    </button>
  )
}
