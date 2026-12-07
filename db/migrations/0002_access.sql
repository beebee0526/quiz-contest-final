-- 0002_access: 열 권한(GRANT)과 RLS 정책
-- 근거: DESIGN 4.3절(열 권한), 4.4절(RLS 정책). 적히지 않은 것은 권한이 없다.
-- 정책 안의 auth.uid()는 (select auth.uid())로 써서 행마다 다시 부르지 않게 한다.

-- 1. 열 권한(4.3절)
grant select (user_id, display_name, role, created_at) on public.qz_profiles to authenticated;

grant select (id, title, starts_at, ends_at) on public.qz_contests to anon;
grant select (id, setter_id, title, starts_at, ends_at, created_at) on public.qz_contests to authenticated;
grant insert (title, starts_at, ends_at) on public.qz_contests to authenticated;
grant update (title, starts_at, ends_at) on public.qz_contests to authenticated;

grant select (contest_id, body, updated_at) on public.qz_contest_sources to authenticated;
grant insert (contest_id, body) on public.qz_contest_sources to authenticated;
-- contest_id update 권한은 upsert용이다. 실제로 바꾸는 것은 트리거 qz_sources_guard가 막는다(D-17)
grant update (contest_id, body) on public.qz_contest_sources to authenticated;

-- correct_choice, criterion, evidence, evidence_source는 누구에게도 select 권한이 없다(R-30)
grant select (id, contest_id, body, choices, approved, origin, created_at) on public.qz_questions to authenticated;
grant insert (contest_id, body, choices, correct_choice, criterion, evidence, evidence_source, origin)
  on public.qz_questions to authenticated;
grant update (body, choices, correct_choice, criterion, evidence, evidence_source)
  on public.qz_questions to authenticated;
grant delete on public.qz_questions to authenticated;

grant select on public.qz_attempts to authenticated;
grant select on public.qz_responses to authenticated;
-- qz_attempt_items, qz_ai_requests: 권한 없음

-- 2. RLS 정책(4.4절)
create policy qz_profiles_select_own on public.qz_profiles
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy qz_contests_select_all on public.qz_contests
  for select to anon, authenticated
  using (true);

create policy qz_contests_insert_setter on public.qz_contests
  for insert to authenticated
  with check (
    setter_id = (select auth.uid())
    and exists (
      select 1 from public.qz_profiles p
      where p.user_id = (select auth.uid()) and p.role = 'setter'
    )
  );

create policy qz_contests_update_own on public.qz_contests
  for update to authenticated
  using (setter_id = (select auth.uid()))
  with check (setter_id = (select auth.uid()));

create policy qz_sources_select_own on public.qz_contest_sources
  for select to authenticated
  using (exists (
    select 1 from public.qz_contests c
    where c.id = contest_id and c.setter_id = (select auth.uid())
  ));

create policy qz_sources_insert_own on public.qz_contest_sources
  for insert to authenticated
  with check (exists (
    select 1 from public.qz_contests c
    where c.id = contest_id and c.setter_id = (select auth.uid())
  ));

create policy qz_sources_update_own on public.qz_contest_sources
  for update to authenticated
  using (exists (
    select 1 from public.qz_contests c
    where c.id = contest_id and c.setter_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.qz_contests c
    where c.id = contest_id and c.setter_id = (select auth.uid())
  ));

create policy qz_questions_select_own on public.qz_questions
  for select to authenticated
  using (exists (
    select 1 from public.qz_contests c
    where c.id = contest_id and c.setter_id = (select auth.uid())
  ));

create policy qz_questions_insert_own on public.qz_questions
  for insert to authenticated
  with check (exists (
    select 1 from public.qz_contests c
    where c.id = contest_id and c.setter_id = (select auth.uid())
  ));

create policy qz_questions_update_own on public.qz_questions
  for update to authenticated
  using (exists (
    select 1 from public.qz_contests c
    where c.id = contest_id and c.setter_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.qz_contests c
    where c.id = contest_id and c.setter_id = (select auth.uid())
  ));

create policy qz_questions_delete_own on public.qz_questions
  for delete to authenticated
  using (exists (
    select 1 from public.qz_contests c
    where c.id = contest_id and c.setter_id = (select auth.uid())
  ));

create policy qz_attempts_select_own on public.qz_attempts
  for select to authenticated
  using (player_id = (select auth.uid()));

create policy qz_responses_select_own on public.qz_responses
  for select to authenticated
  using (exists (
    select 1 from public.qz_attempts a
    where a.id = attempt_id and a.player_id = (select auth.uid())
  ));

-- qz_attempt_items, qz_ai_requests: 정책 없음(RLS만 켬. 행이 보이지 않는다)
