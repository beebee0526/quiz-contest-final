'use client'

import { useState } from 'react'
import { saveQuestion } from '@/app/actions/questions'
import type { ReportResult, SetterQuestion } from '@/lib/question-types'

type Values = {
  body: string
  choices: [string, string, string, string]
  correct: string
  criterion: string
  evidence: string
  evidence_source: string
}

const EMPTY: Values = { body: '', choices: ['', '', '', ''], correct: '', criterion: '', evidence: '', evidence_source: '' }

function valuesOf(q: SetterQuestion | null): Values {
  if (!q) return EMPTY
  const [a = '', b = '', c = '', d = ''] = q.choices
  return {
    body: q.body,
    choices: [a, b, c, d],
    correct: String(q.correct_choice),
    criterion: q.criterion,
    evidence: q.evidence,
    evidence_source: q.evidence_source,
  }
}

/**
 * 문항 양식 하나(DESIGN 5.2절, T-09). editing이 있으면 그 초안을 불러와 고친다.
 * 칸은 상태로 쥐고 있어, 막혀도 넣은 값이 남는다. 저장에 성공하면 비운다.
 */
export function QuestionForm({
  contestId,
  editing,
  onDone,
  onResult,
}: {
  contestId: string
  editing: SetterQuestion | null
  onDone: () => void
  onResult: ReportResult
}) {
  const [v, setV] = useState<Values>(() => valuesOf(editing))
  const set = (patch: Partial<Values>) => setV((old) => ({ ...old, ...patch }))
  const setChoice = (i: number, text: string) =>
    setV((old) => {
      const choices = [...old.choices] as Values['choices']
      choices[i] = text
      return { ...old, choices }
    })

  return (
    <section>
      <h2>{editing ? '초안 고치기' : '문항 넣기'}</h2>
      <form
        className="stack"
        action={async (fd) => {
          const r = await saveQuestion({}, fd)
          // 새 초안은 돌려받은 id로, 고친 초안은 그 id의 본문이 바뀐 것으로 목록 갱신을 확인한다
          const id = editing?.id ?? r.id
          const body = String(fd.get('body') ?? '')
          onResult(r.result, r.ok && id ? (v) => v.questions.some((q) => q.id === id && !q.approved && q.body === body) : undefined)
          if (r.ok) {
            setV(EMPTY)
            onDone()
          }
        }}
      >
        <input type="hidden" name="contest_id" value={contestId} />
        <input type="hidden" name="question_id" value={editing?.id ?? ''} />
        <label>
          본문
          <textarea data-testid="question-body" name="body" rows={3} maxLength={1000} value={v.body} onChange={(e) => set({ body: e.target.value })} />
        </label>
        {v.choices.map((c, i) => (
          <label key={i}>
            선택지 {i + 1}{' '}
            <input
              data-testid={`question-choice-${i + 1}`}
              name={`choice_${i + 1}`}
              maxLength={200}
              value={c}
              onChange={(e) => setChoice(i, e.target.value)}
            />
          </label>
        ))}
        <label>
          정답 번호{' '}
          <select data-testid="question-correct" name="correct_choice" value={v.correct} onChange={(e) => set({ correct: e.target.value })}>
            <option value="">고르기</option>
            <option value="1">1</option>
            <option value="2">2</option>
            <option value="3">3</option>
            <option value="4">4</option>
          </select>
        </label>
        <label>
          판단 기준
          <textarea
            data-testid="question-criterion"
            name="criterion"
            rows={2}
            maxLength={500}
            value={v.criterion}
            onChange={(e) => set({ criterion: e.target.value })}
          />
        </label>
        <p className="hint">본문이나 선택지에 「가장」, 「최초」, 「최고」, 「제일」, 「최대」, 「최소」가 있으면 판단 기준을 넣어야 승인할 수 있습니다.</p>
        <label>
          근거 문장
          <textarea
            data-testid="question-evidence"
            name="evidence"
            rows={2}
            maxLength={1000}
            value={v.evidence}
            onChange={(e) => set({ evidence: e.target.value })}
          />
        </label>
        <label>
          근거의 출처{' '}
          <input
            data-testid="question-evidence-source"
            name="evidence_source"
            maxLength={300}
            value={v.evidence_source}
            onChange={(e) => set({ evidence_source: e.target.value })}
          />
        </label>
        <div className="row">
          <button data-testid="question-save" type="submit">
            저장
          </button>
          {editing && (
            <button
              type="button"
              onClick={() => {
                setV(EMPTY)
                onDone()
              }}
            >
              고치기 그만두기
            </button>
          )}
        </div>
      </form>
    </section>
  )
}
