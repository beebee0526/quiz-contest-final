'use client'

import { useActionState } from 'react'
import { signInWithEmail, signInWithGithub } from '@/app/actions/auth'
import { ResultLine } from './ResultLine'

/** 첫 화면의 로그인 칸(DESIGN 5.2절 `/`). result는 이 안의 하나뿐이다. */
export function LoginForm({ initialResult }: { initialResult?: string }) {
  const [state, action] = useActionState(signInWithEmail, {})
  return (
    <section className="login">
      <form action={action} className="login-row">
        <label>
          이메일 <input data-testid="login-email" name="email" type="email" autoComplete="username" />
        </label>
        <label>
          비밀번호 <input data-testid="login-password" name="password" type="password" autoComplete="current-password" />
        </label>
        <button data-testid="login-submit" type="submit">
          로그인
        </button>
      </form>
      <form action={signInWithGithub}>
        <button data-testid="login-github" type="submit">
          깃허브로 로그인
        </button>
      </form>
      <ResultLine text={state.result ?? initialResult} />
    </section>
  )
}
