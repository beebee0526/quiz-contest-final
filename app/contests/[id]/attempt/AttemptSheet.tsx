'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from 'react'
import { submitAnswers } from '@/app/actions/attempts'
import { ResultLine } from '@/app/_components/ResultLine'
import { useLeaveTracker } from './useLeaveTracker'

export type Sheet = {
  attempt_id: string
  started_at: string
  db_now: string
  deadline: string
  submitted: boolean
  leave_count: number
  questions: { position: number; body: string; choices: string[] }[]
}

type Answers = Record<string, number>

const noSubscribe = () => () => {}

function parse(raw: string | null): Answers {
  try {
    const v = raw ? JSON.parse(raw) : {}
    return v && typeof v === 'object' ? (v as Answers) : {}
  } catch {
    return {}
  }
}

function clock(ms: number): string {
  const s = Math.ceil(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/**
 * 응시 화면(DESIGN 5.2절). 모든 문항을 한 화면에 보인다.
 * 고른 답은 localStorage(qz:answers:<attempt_id>)에 두고 다시 들어오면 되살린다(C-01).
 * 남은 시간이 0이 되어도 자동으로 내지 않는다(R-22, D-02).
 */
export function AttemptSheet({ contestId, sheet }: { contestId: string; sheet: Sheet }) {
  const key = `qz:answers:${sheet.attempt_id}`
  const stored = useSyncExternalStore(
    noSubscribe,
    () => localStorage.getItem(key),
    () => null,
  )
  const [picked, setPicked] = useState<Answers | null>(null)
  const answers = picked ?? parse(stored)

  // 남은 시간: DB가 준 (deadline - db_now)를 받은 순간부터 브라우저에서 센다(표시용, R-24)
  const total = Date.parse(sheet.deadline) - Date.parse(sheet.db_now)
  const [left, setLeft] = useState(total)
  useEffect(() => {
    const end = Date.now() + total
    const t = setInterval(() => setLeft(Math.max(0, end - Date.now())), 1000)
    return () => clearInterval(t)
  }, [total])

  const [leaves, setLeaves] = useState(sheet.leave_count)
  const tracker = useLeaveTracker(contestId, setLeaves)

  const [result, setResult] = useState<string>()
  const [done, setDone] = useState(false)
  // 요청이 나가 있는 동안만 참이다. 두 번 눌러도 요청은 하나만 나간다
  const sending = useRef(false)
  const [pending, start] = useTransition()

  const pick = (position: number, choice: number) => {
    const next = { ...answers, [String(position)]: choice }
    setPicked(next)
    localStorage.setItem(key, JSON.stringify(next))
  }

  const submit = () => {
    if (sending.current) return
    sending.current = true
    tracker.setSubmitting(true)
    start(async () => {
      const r = await submitAnswers(contestId, answers)
      setResult(r.result)
      if (r.ok) {
        localStorage.removeItem(key)
        setDone(true)
        return
      }
      // 막히면 다시 낼 수 있게 풀고, 이탈도 다시 센다(REVIEW-1 R-41, R-28)
      sending.current = false
      tracker.setSubmitting(false)
    })
  }

  if (done) {
    return (
      <>
        <ResultLine text={result} />
        <p>
          <Link href={`/contests/${contestId}/my-answers`}>내 답안</Link>
        </p>
      </>
    )
  }

  return (
    <>
      <p className="notice">
        {left > 0 ? `남은 시간 ${clock(left)}` : '제한 시간이 지났습니다. 지금 내면 지각입니다.'}
      </p>
      <p>응시 화면을 {leaves}번 벗어났습니다. 이 횟수는 출제자에게 보입니다.</p>
      {sheet.questions.map((q) => (
        <fieldset key={q.position} data-testid="attempt-question" className="card">
          <legend className="q-body">
            {q.position}. {q.body}
          </legend>
          {q.choices.map((c, i) => (
            <label key={i} data-testid="answer-choice" className="choice">
              <input
                type="radio"
                name={`q${q.position}`}
                value={i + 1}
                checked={answers[String(q.position)] === i + 1}
                onChange={() => pick(q.position, i + 1)}
              />{' '}
              {c}
            </label>
          ))}
        </fieldset>
      ))}
      <button data-testid="submit-answers" type="button" disabled={pending} onClick={submit}>
        {pending ? '내는 중…' : '답안 제출'}
      </button>
      <ResultLine text={result} />
    </>
  )
}
