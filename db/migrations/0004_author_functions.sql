-- 0004_author_functions: 역할과 출제 함수
-- 근거: DESIGN 4.5절. 모두 public, security definer(qz_server_now만 invoker), search_path = ''.
-- 검사는 적힌 순서대로 하고, 처음 걸린 곳에서 QZ_ 코드로 끝낸다. 만든 뒤 public에서 실행 권한을 거두고
-- 표의 역할에만 준다.

-- DB 시각(표시용, R-24)
create function public.qz_server_now() returns timestamptz
  language sql stable security invoker set search_path = ''
as $$ select now() $$;

-- 역할 정하기(R-03, R-04). 동시 요청은 PK가 한 행만 남긴다
create function public.qz_set_role(p_role text, p_display_name text) returns text
  language plpgsql security definer set search_path = ''
as $$
declare
  v_name text;
begin
  if auth.uid() is null then
    raise exception using errcode = 'P0001', message = 'QZ_LOGIN';
  end if;
  if p_role is null or p_role not in ('setter', 'player') then
    raise exception using errcode = 'P0001', message = 'QZ_BAD_ROLE';
  end if;
  v_name := btrim(coalesce(p_display_name, ''));
  if char_length(v_name) not between 1 and 30 then
    raise exception using errcode = 'P0001', message = 'QZ_BAD_NAME';
  end if;
  insert into public.qz_profiles (user_id, display_name, role)
  values (auth.uid(), v_name, p_role)
  on conflict (user_id) do nothing;
  if not found then
    raise exception using errcode = 'P0001', message = 'QZ_ROLE_SET';
  end if;
  return p_role;
end;
$$;

-- 출제자가 자기 대회 문항을 숨긴 열까지 읽는다(R-30, D-03)
create function public.qz_setter_questions(p_contest_id uuid)
  returns table (
    id uuid, body text, choices text[], correct_choice smallint, approved boolean,
    criterion text, evidence text, evidence_source text, origin text, created_at timestamptz
  )
  language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  if auth.uid() is null then
    raise exception using errcode = 'P0001', message = 'QZ_LOGIN';
  end if;
  if not exists (
    select 1 from public.qz_contests c where c.id = p_contest_id and c.setter_id = auth.uid()
  ) then
    raise exception using errcode = 'P0001', message = 'QZ_NOT_OWNER';
  end if;
  return query
    select q.id, q.body, q.choices, q.correct_choice, q.approved,
           q.criterion, q.evidence, q.evidence_source, q.origin, q.created_at
    from public.qz_questions q
    where q.contest_id = p_contest_id
    order by q.created_at, q.id;
end;
$$;

-- 승인(R-08, R-45~R-48, R-14). 대회 행을 for update로 잠가 응시 시작(for share)과 엇갈리지 않게 한다
create function public.qz_approve_question(p_question_id uuid) returns void
  language plpgsql security definer set search_path = ''
as $$
declare
  v_contest_id uuid;
  v_setter uuid;
  v_starts timestamptz;
  v_q public.qz_questions;
  v_src text;
begin
  if auth.uid() is null then
    raise exception using errcode = 'P0001', message = 'QZ_LOGIN';
  end if;
  select q.contest_id into v_contest_id from public.qz_questions q where q.id = p_question_id;
  if not found then
    raise exception using errcode = 'P0001', message = 'QZ_NOT_OWNER';
  end if;
  select c.setter_id, c.starts_at into v_setter, v_starts
    from public.qz_contests c where c.id = v_contest_id for update;
  select * into v_q from public.qz_questions q where q.id = p_question_id for update;
  if not found or v_setter is distinct from auth.uid() then
    raise exception using errcode = 'P0001', message = 'QZ_NOT_OWNER';
  end if;
  if now() >= v_starts then
    raise exception using errcode = 'P0001', message = 'QZ_STARTED';
  end if;
  if v_q.approved then
    raise exception using errcode = 'P0001', message = 'QZ_ALREADY_APPROVED';
  end if;
  if exists (select 1 from unnest(v_q.choices) ch where qz_private.norm_ws(ch) = '') then
    raise exception using errcode = 'P0001', message = 'QZ_BLANK_CHOICE';
  end if;
  if (select count(distinct qz_private.norm_ws(ch)) from unnest(v_q.choices) ch) <> 4 then
    raise exception using errcode = 'P0001', message = 'QZ_DUP_CHOICE';
  end if;
  if qz_private.norm_ws(v_q.evidence) = '' then
    raise exception using errcode = 'P0001', message = 'QZ_NO_EVIDENCE';
  end if;
  if qz_private.norm_ws(v_q.evidence_source) = '' then
    raise exception using errcode = 'P0001', message = 'QZ_NO_EVIDENCE_SOURCE';
  end if;
  if (qz_private.has_superlative(v_q.body)
      or exists (select 1 from unnest(v_q.choices) ch where qz_private.has_superlative(ch)))
     and qz_private.norm_ws(v_q.criterion) = '' then
    raise exception using errcode = 'P0001', message = 'QZ_NO_CRITERION';
  end if;
  select s.body into v_src from public.qz_contest_sources s where s.contest_id = v_contest_id;
  if v_src is null or strpos(qz_private.norm_ws(v_src), qz_private.norm_ws(v_q.evidence)) = 0 then
    raise exception using errcode = 'P0001', message = 'QZ_EVIDENCE_NOT_IN_SOURCE';
  end if;
  update public.qz_questions set approved = true where id = p_question_id;
end;
$$;

-- 승인 취소(R-08, C-02)
create function public.qz_unapprove_question(p_question_id uuid) returns void
  language plpgsql security definer set search_path = ''
as $$
declare
  v_contest_id uuid;
  v_setter uuid;
  v_starts timestamptz;
  v_approved boolean;
begin
  if auth.uid() is null then
    raise exception using errcode = 'P0001', message = 'QZ_LOGIN';
  end if;
  select q.contest_id into v_contest_id from public.qz_questions q where q.id = p_question_id;
  if not found then
    raise exception using errcode = 'P0001', message = 'QZ_NOT_OWNER';
  end if;
  select c.setter_id, c.starts_at into v_setter, v_starts
    from public.qz_contests c where c.id = v_contest_id for update;
  select q.approved into v_approved from public.qz_questions q where q.id = p_question_id for update;
  if not found or v_setter is distinct from auth.uid() then
    raise exception using errcode = 'P0001', message = 'QZ_NOT_OWNER';
  end if;
  if now() >= v_starts then
    raise exception using errcode = 'P0001', message = 'QZ_STARTED';
  end if;
  if not v_approved then
    raise exception using errcode = 'P0001', message = 'QZ_NOT_APPROVED';
  end if;
  update public.qz_questions set approved = false where id = p_question_id;
end;
$$;

-- AI 초안 호출 횟수(R-43, S-07, S-09). 같은 사용자의 동시 호출은 잠금으로 줄 세운다
create function public.qz_ai_take_quota(p_contest_id uuid) returns void
  language plpgsql security definer set search_path = ''
as $$
declare
  v_starts timestamptz;
begin
  if auth.uid() is null then
    raise exception using errcode = 'P0001', message = 'QZ_LOGIN';
  end if;
  if not exists (
    select 1 from public.qz_profiles p where p.user_id = auth.uid() and p.role = 'setter'
  ) then
    raise exception using errcode = 'P0001', message = 'QZ_NOT_SETTER';
  end if;
  select c.starts_at into v_starts
    from public.qz_contests c where c.id = p_contest_id and c.setter_id = auth.uid();
  if not found then
    raise exception using errcode = 'P0001', message = 'QZ_NOT_OWNER';
  end if;
  if now() >= v_starts then
    raise exception using errcode = 'P0001', message = 'QZ_STARTED';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('qz_ai_take_quota:' || auth.uid()::text, 0));
  if (
    select count(*) from public.qz_ai_requests r
    where r.user_id = auth.uid() and r.created_at > now() - interval '10 minutes'
  ) >= 5 then
    raise exception using errcode = 'P0001', message = 'QZ_AI_QUOTA';
  end if;
  insert into public.qz_ai_requests (user_id, contest_id) values (auth.uid(), p_contest_id);
end;
$$;

-- 실행 권한(4.5절 표)
revoke execute on function public.qz_server_now() from public, anon, authenticated;
revoke execute on function public.qz_set_role(text, text) from public, anon, authenticated;
revoke execute on function public.qz_setter_questions(uuid) from public, anon, authenticated;
revoke execute on function public.qz_approve_question(uuid) from public, anon, authenticated;
revoke execute on function public.qz_unapprove_question(uuid) from public, anon, authenticated;
revoke execute on function public.qz_ai_take_quota(uuid) from public, anon, authenticated;

grant execute on function public.qz_server_now() to anon, authenticated;
grant execute on function public.qz_set_role(text, text) to authenticated;
grant execute on function public.qz_setter_questions(uuid) to authenticated;
grant execute on function public.qz_approve_question(uuid) to authenticated;
grant execute on function public.qz_unapprove_question(uuid) to authenticated;
grant execute on function public.qz_ai_take_quota(uuid) to authenticated;
