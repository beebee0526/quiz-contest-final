import { getMyProfile } from '@/lib/supabase/server'
import { ContestForm } from './ContestForm'

/** 대회 개최(DESIGN 5.2절). 출제자가 아니면 칸을 숨긴다(5.3절). 막는 것은 RLS다. */
export default async function NewContestPage() {
  const profile = await getMyProfile()
  return (
    <>
      <h1>대회 열기</h1>
      {profile?.role === 'setter' ? <ContestForm /> : <p>출제자만 대회를 열 수 있습니다</p>}
    </>
  )
}
