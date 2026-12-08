'use client'

import { useActionState } from 'react'
import { chooseRole } from '@/app/actions/profile'
import { ResultLine } from '@/app/_components/ResultLine'

export function RoleForm({ defaultName }: { defaultName: string }) {
  const [state, action] = useActionState(chooseRole, {})
  return (
    <form action={action} className="onboarding">
      <label>
        표시 이름 <input name="display_name" defaultValue={defaultName} maxLength={30} required />
      </label>
      <fieldset>
        <legend>역할</legend>
        <label>
          <input type="radio" name="role" value="setter" required /> 출제자
        </label>
        <label>
          <input type="radio" name="role" value="player" /> 응시자
        </label>
      </fieldset>
      <button type="submit">저장</button>
      <ResultLine text={state.result} />
    </form>
  )
}
