import { signOut } from '@/app/actions/auth'
import type { Profile, SessionUser } from '@/lib/supabase/server'

const ROLE_NAME = { setter: '출제자', player: '응시자' } as const

/** 머리의 오른쪽(DESIGN 5.1절): 로그인했으면 표시 이름, 역할, logout. 로그인하지 않았으면 그리지 않는다. 머리 자체와 첫 화면 링크는 layout.tsx에 있다. */
export function Header({ user, profile }: { user: SessionUser | null; profile: Profile | null }) {
  if (!user) return null
  return (
    <div className="site-user">
      <span>{profile ? profile.display_name : user.email}</span>
      <span>{profile ? ROLE_NAME[profile.role] : '역할 미정'}</span>
      <form action={signOut}>
        <button data-testid="logout" type="submit">
          로그아웃
        </button>
      </form>
    </div>
  )
}
