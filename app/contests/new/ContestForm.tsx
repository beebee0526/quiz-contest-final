'use client'

import { useActionState } from 'react'
import { createContest, type ContestFormState } from '@/app/actions/contests'
import { ResultLine } from '@/app/_components/ResultLine'

export function ContestForm() {
  const [state, action] = useActionState(createContest, {} as ContestFormState)
  const v = state.values
  // 막힌 뒤에도 넣은 값이 남도록, 돌려받은 값을 기본값으로 다시 그린다
  return (
    <>
      <ResultLine text={state.result} />
      <form action={action} className="stack" key={state.tries ?? 0}>
        <label>
          대회 이름 <input data-testid="contest-title" name="title" maxLength={100} defaultValue={v?.title} />
        </label>
        <label>
          시작 시각{' '}
          <input data-testid="contest-starts" name="starts" type="datetime-local" defaultValue={v?.starts} /> (한국 시각)
        </label>
        <label>
          종료 시각 <input data-testid="contest-ends" name="ends" type="datetime-local" defaultValue={v?.ends} /> (한국
          시각)
        </label>
        <p className="hint">대회 길이는 6분 이상 24시간 이하입니다. 시작 시각은 지금 이후여야 합니다.</p>
        <button data-testid="contest-save" type="submit">
          저장
        </button>
      </form>
    </>
  )
}
