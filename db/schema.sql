-- db/schema.sql
-- 내보낸 날짜: 2026-12-10(0006_sources_guard_lock 적용 뒤 qz_private.sources_guard를 다시 내보냄)
-- 프로젝트: 채점 대상 Supabase(public 스키마의 qz_ 테이블과 qz_private 스키마)
-- Supabase MCP execute_sql로 시스템 카탈로그를 읽어(select만) 만들었다. 손으로 고치지 않는다(.claude/skills/db-export).
-- 개수: 테이블 8, 정책 13, 트리거 6, public 함수 13, qz_private 함수 9
-- qz_private 스키마: anon·authenticated에 usage 권한 없음(has_schema_privilege = false)
-- public 함수 가운데 PUBLIC(모든 역할)에 실행 권한이 남은 것: 없음

-- ===== 테이블 =====

create table public.qz_ai_requests (
  id bigint not null generated always as identity,
  user_id uuid not null,
  contest_id uuid not null,
  created_at timestamp with time zone not null default now()
);

create table public.qz_attempt_items (
  attempt_id uuid not null,
  "position" smallint not null,
  question_id uuid not null,
  choice_order smallint[] not null
);

create table public.qz_attempts (
  id uuid not null default gen_random_uuid(),
  contest_id uuid not null,
  player_id uuid not null,
  started_at timestamp with time zone not null default now(),
  submitted_at timestamp with time zone,
  score integer,
  is_late boolean,
  leave_count integer not null default 0
);

create table public.qz_contest_sources (
  contest_id uuid not null,
  body text not null,
  updated_at timestamp with time zone not null default now()
);

create table public.qz_contests (
  id uuid not null default gen_random_uuid(),
  setter_id uuid not null default auth.uid(),
  title text not null,
  starts_at timestamp with time zone not null,
  ends_at timestamp with time zone not null,
  created_at timestamp with time zone not null default now()
);

create table public.qz_profiles (
  user_id uuid not null,
  display_name text not null,
  role text not null,
  created_at timestamp with time zone not null default now()
);

create table public.qz_questions (
  id uuid not null default gen_random_uuid(),
  contest_id uuid not null,
  body text not null,
  choices text[] not null,
  correct_choice smallint not null,
  approved boolean not null default false,
  criterion text not null default ''::text,
  evidence text not null default ''::text,
  evidence_source text not null default ''::text,
  origin text not null default 'manual'::text,
  created_at timestamp with time zone not null default now()
);

create table public.qz_responses (
  attempt_id uuid not null,
  question_id uuid not null,
  choice smallint
);

-- ===== 제약 =====

alter table public.qz_ai_requests add constraint qz_ai_requests_pkey PRIMARY KEY (id);
alter table public.qz_attempt_items add constraint qz_attempt_items_pkey PRIMARY KEY (attempt_id, "position");
alter table public.qz_attempt_items add constraint qz_attempt_items_attempt_question_key UNIQUE (attempt_id, question_id);
alter table public.qz_attempt_items add constraint qz_attempt_items_order_chk CHECK (((array_ndims(choice_order) = 1) AND (array_lower(choice_order, 1) = 1) AND (cardinality(choice_order) = 4) AND (choice_order @> '{1,2,3,4}'::smallint[])));
alter table public.qz_attempt_items add constraint qz_attempt_items_position_chk CHECK ((("position" >= 1) AND ("position" <= 20)));
alter table public.qz_attempt_items add constraint qz_attempt_items_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES qz_attempts(id);
alter table public.qz_attempt_items add constraint qz_attempt_items_question_id_fkey FOREIGN KEY (question_id) REFERENCES qz_questions(id);
alter table public.qz_attempts add constraint qz_attempts_pkey PRIMARY KEY (id);
alter table public.qz_attempts add constraint qz_attempts_contest_player_key UNIQUE (contest_id, player_id);
alter table public.qz_attempts add constraint qz_attempts_leave_count_chk CHECK ((leave_count >= 0));
alter table public.qz_attempts add constraint qz_attempts_order_chk CHECK (((submitted_at IS NULL) OR (submitted_at >= started_at)));
alter table public.qz_attempts add constraint qz_attempts_score_chk CHECK ((score >= 0));
alter table public.qz_attempts add constraint qz_attempts_submitted_chk CHECK ((((submitted_at IS NULL) = (score IS NULL)) AND ((submitted_at IS NULL) = (is_late IS NULL))));
alter table public.qz_attempts add constraint qz_attempts_contest_id_fkey FOREIGN KEY (contest_id) REFERENCES qz_contests(id);
alter table public.qz_attempts add constraint qz_attempts_player_id_fkey FOREIGN KEY (player_id) REFERENCES qz_profiles(user_id);
alter table public.qz_contest_sources add constraint qz_contest_sources_pkey PRIMARY KEY (contest_id);
alter table public.qz_contest_sources add constraint qz_contest_sources_body_chk CHECK ((char_length(body) <= 20000));
alter table public.qz_contest_sources add constraint qz_contest_sources_contest_id_fkey FOREIGN KEY (contest_id) REFERENCES qz_contests(id);
alter table public.qz_contests add constraint qz_contests_pkey PRIMARY KEY (id);
alter table public.qz_contests add constraint qz_contests_length_chk CHECK ((((ends_at - starts_at) >= '00:06:00'::interval) AND ((ends_at - starts_at) <= '24:00:00'::interval)));
alter table public.qz_contests add constraint qz_contests_title_chk CHECK (((char_length(btrim(title)) >= 1) AND (char_length(btrim(title)) <= 100)));
alter table public.qz_contests add constraint qz_contests_setter_id_fkey FOREIGN KEY (setter_id) REFERENCES qz_profiles(user_id);
alter table public.qz_profiles add constraint qz_profiles_pkey PRIMARY KEY (user_id);
alter table public.qz_profiles add constraint qz_profiles_display_name_chk CHECK (((char_length(btrim(display_name)) >= 1) AND (char_length(btrim(display_name)) <= 30)));
alter table public.qz_profiles add constraint qz_profiles_role_chk CHECK ((role = ANY (ARRAY['setter'::text, 'player'::text])));
alter table public.qz_profiles add constraint qz_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.qz_questions add constraint qz_questions_pkey PRIMARY KEY (id);
alter table public.qz_questions add constraint qz_questions_body_chk CHECK (((char_length(btrim(body)) >= 1) AND (char_length(btrim(body)) <= 1000)));
alter table public.qz_questions add constraint qz_questions_choices_chk CHECK (((array_ndims(choices) = 1) AND (array_lower(choices, 1) = 1) AND (cardinality(choices) = 4) AND (array_position(choices, NULL::text) IS NULL) AND (char_length(choices[1]) <= 200) AND (char_length(choices[2]) <= 200) AND (char_length(choices[3]) <= 200) AND (char_length(choices[4]) <= 200)));
alter table public.qz_questions add constraint qz_questions_correct_choice_chk CHECK (((correct_choice >= 1) AND (correct_choice <= 4)));
alter table public.qz_questions add constraint qz_questions_criterion_chk CHECK ((char_length(criterion) <= 500));
alter table public.qz_questions add constraint qz_questions_evidence_chk CHECK ((char_length(evidence) <= 1000));
alter table public.qz_questions add constraint qz_questions_evidence_source_chk CHECK ((char_length(evidence_source) <= 300));
alter table public.qz_questions add constraint qz_questions_origin_chk CHECK ((origin = ANY (ARRAY['manual'::text, 'ai'::text])));
alter table public.qz_questions add constraint qz_questions_contest_id_fkey FOREIGN KEY (contest_id) REFERENCES qz_contests(id);
alter table public.qz_responses add constraint qz_responses_pkey PRIMARY KEY (attempt_id, question_id);
alter table public.qz_responses add constraint qz_responses_choice_chk CHECK (((choice >= 1) AND (choice <= 4)));
alter table public.qz_responses add constraint qz_responses_item_fkey FOREIGN KEY (attempt_id, question_id) REFERENCES qz_attempt_items(attempt_id, question_id);

-- ===== 인덱스(제약이 만든 것 제외) =====

CREATE INDEX qz_ai_requests_user_time_idx ON public.qz_ai_requests USING btree (user_id, created_at);
CREATE INDEX qz_attempt_items_question_idx ON public.qz_attempt_items USING btree (question_id);
CREATE INDEX qz_attempts_player_idx ON public.qz_attempts USING btree (player_id);
CREATE INDEX qz_contests_setter_idx ON public.qz_contests USING btree (setter_id);
CREATE INDEX qz_questions_contest_idx ON public.qz_questions USING btree (contest_id);

-- ===== RLS =====

alter table public.qz_ai_requests enable row level security;
alter table public.qz_attempt_items enable row level security;
alter table public.qz_attempts enable row level security;
alter table public.qz_contest_sources enable row level security;
alter table public.qz_contests enable row level security;
alter table public.qz_profiles enable row level security;
alter table public.qz_questions enable row level security;
alter table public.qz_responses enable row level security;

-- ===== 정책 =====

create policy qz_attempts_select_own on public.qz_attempts as permissive for select to authenticated
  using ((player_id = ( SELECT auth.uid() AS uid)));

create policy qz_sources_insert_own on public.qz_contest_sources as permissive for insert to authenticated
  with check ((EXISTS ( SELECT 1
   FROM qz_contests c
  WHERE ((c.id = qz_contest_sources.contest_id) AND (c.setter_id = ( SELECT auth.uid() AS uid))))));

create policy qz_sources_select_own on public.qz_contest_sources as permissive for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM qz_contests c
  WHERE ((c.id = qz_contest_sources.contest_id) AND (c.setter_id = ( SELECT auth.uid() AS uid))))));

create policy qz_sources_update_own on public.qz_contest_sources as permissive for update to authenticated
  using ((EXISTS ( SELECT 1
   FROM qz_contests c
  WHERE ((c.id = qz_contest_sources.contest_id) AND (c.setter_id = ( SELECT auth.uid() AS uid))))))
  with check ((EXISTS ( SELECT 1
   FROM qz_contests c
  WHERE ((c.id = qz_contest_sources.contest_id) AND (c.setter_id = ( SELECT auth.uid() AS uid))))));

create policy qz_contests_insert_setter on public.qz_contests as permissive for insert to authenticated
  with check (((setter_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM qz_profiles p
  WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) AND (p.role = 'setter'::text))))));

create policy qz_contests_select_all on public.qz_contests as permissive for select to anon, authenticated
  using (true);

create policy qz_contests_update_own on public.qz_contests as permissive for update to authenticated
  using ((setter_id = ( SELECT auth.uid() AS uid)))
  with check ((setter_id = ( SELECT auth.uid() AS uid)));

create policy qz_profiles_select_own on public.qz_profiles as permissive for select to authenticated
  using ((user_id = ( SELECT auth.uid() AS uid)));

create policy qz_questions_delete_own on public.qz_questions as permissive for delete to authenticated
  using ((EXISTS ( SELECT 1
   FROM qz_contests c
  WHERE ((c.id = qz_questions.contest_id) AND (c.setter_id = ( SELECT auth.uid() AS uid))))));

create policy qz_questions_insert_own on public.qz_questions as permissive for insert to authenticated
  with check ((EXISTS ( SELECT 1
   FROM qz_contests c
  WHERE ((c.id = qz_questions.contest_id) AND (c.setter_id = ( SELECT auth.uid() AS uid))))));

create policy qz_questions_select_own on public.qz_questions as permissive for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM qz_contests c
  WHERE ((c.id = qz_questions.contest_id) AND (c.setter_id = ( SELECT auth.uid() AS uid))))));

create policy qz_questions_update_own on public.qz_questions as permissive for update to authenticated
  using ((EXISTS ( SELECT 1
   FROM qz_contests c
  WHERE ((c.id = qz_questions.contest_id) AND (c.setter_id = ( SELECT auth.uid() AS uid))))))
  with check ((EXISTS ( SELECT 1
   FROM qz_contests c
  WHERE ((c.id = qz_questions.contest_id) AND (c.setter_id = ( SELECT auth.uid() AS uid))))));

create policy qz_responses_select_own on public.qz_responses as permissive for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM qz_attempts a
  WHERE ((a.id = qz_responses.attempt_id) AND (a.player_id = ( SELECT auth.uid() AS uid))))));

-- ===== 함수: qz_private(트리거와 검사에 쓰는 내부 함수, anon·authenticated는 부를 수 없음) =====

CREATE OR REPLACE FUNCTION qz_private.attempts_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if old.submitted_at is not null then
    raise exception using errcode = 'P0001', message = 'QZ_ALREADY_SUBMITTED';
  end if;
  if new.contest_id <> old.contest_id or new.player_id <> old.player_id
     or new.started_at <> old.started_at or new.id <> old.id then
    raise exception using errcode = 'P0001', message = 'QZ_IMMUTABLE';
  end if;
  return new;
end;
$function$
;
CREATE OR REPLACE FUNCTION qz_private.contests_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if tg_op = 'INSERT' then
    if new.starts_at <= now() then
      raise exception using errcode = 'P0001', message = 'QZ_START_IN_PAST';
    end if;
  else
    if old.starts_at <= now() then
      raise exception using errcode = 'P0001', message = 'QZ_STARTED';
    end if;
    if new.starts_at <= now() then
      raise exception using errcode = 'P0001', message = 'QZ_START_IN_PAST';
    end if;
    if new.setter_id <> old.setter_id or new.id <> old.id then
      raise exception using errcode = 'P0001', message = 'QZ_IMMUTABLE';
    end if;
  end if;
  return new;
end;
$function$
;
CREATE OR REPLACE FUNCTION qz_private.has_superlative(t text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$ select coalesce(t, '') ~ '(가장|최초|최고|제일|최대|최소)' $function$
;
CREATE OR REPLACE FUNCTION qz_private.norm_ws(t text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$ select btrim(regexp_replace(coalesce(t, ''), '\s+', ' ', 'g')) $function$
;
CREATE OR REPLACE FUNCTION qz_private.profiles_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  raise exception using errcode = 'P0001', message = 'QZ_IMMUTABLE';
end;
$function$
;
CREATE OR REPLACE FUNCTION qz_private.questions_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_contest uuid := case when tg_op = 'INSERT' then new.contest_id else old.contest_id end;
  v_starts timestamptz;
begin
  select c.starts_at into v_starts from public.qz_contests c where c.id = v_contest;
  if v_starts is not null and v_starts <= now() then
    raise exception using errcode = 'P0001', message = 'QZ_STARTED';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  if tg_op = 'INSERT' then
    new.approved := false;
    return new;
  end if;

  if new.id <> old.id or new.contest_id <> old.contest_id then
    raise exception using errcode = 'P0001', message = 'QZ_IMMUTABLE';
  end if;
  if (new.body, new.choices, new.correct_choice, new.criterion, new.evidence, new.evidence_source)
       is distinct from
     (old.body, old.choices, old.correct_choice, old.criterion, old.evidence, old.evidence_source)
     and (old.approved or new.approved) then
    raise exception using errcode = 'P0001', message = 'QZ_APPROVED_LOCKED';
  end if;
  return new;
end;
$function$
;
CREATE OR REPLACE FUNCTION qz_private.responses_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  raise exception using errcode = 'P0001', message = 'QZ_IMMUTABLE';
end;
$function$
;
CREATE OR REPLACE FUNCTION qz_private.sources_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_contest uuid := case when tg_op = 'UPDATE' then old.contest_id else new.contest_id end;
  v_starts timestamptz;
begin
  select c.starts_at into v_starts from public.qz_contests c where c.id = v_contest for update;
  if v_starts is not null and v_starts <= now() then
    raise exception using errcode = 'P0001', message = 'QZ_STARTED';
  end if;
  if tg_op = 'UPDATE' and new.contest_id <> old.contest_id then
    raise exception using errcode = 'P0001', message = 'QZ_IMMUTABLE';
  end if;
  if exists (
    select 1 from public.qz_questions q
    where q.contest_id = new.contest_id and q.approved
      and strpos(qz_private.norm_ws(new.body), qz_private.norm_ws(q.evidence)) = 0
  ) then
    raise exception using errcode = 'P0001', message = 'QZ_SOURCE_BREAKS_EVIDENCE';
  end if;
  new.updated_at := now();
  return new;
end;
$function$
;
CREATE OR REPLACE FUNCTION qz_private.time_limit()
 RETURNS interval
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$ select interval '300 seconds' $function$
;

-- ===== 함수: public =====

CREATE OR REPLACE FUNCTION public.qz_ai_take_quota(p_contest_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION public.qz_approve_question(p_question_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION public.qz_attempt_sheet(p_contest_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_a public.qz_attempts;
  v_questions jsonb;
begin
  if auth.uid() is null then
    raise exception using errcode = 'P0001', message = 'QZ_LOGIN';
  end if;
  select * into v_a from public.qz_attempts a where a.contest_id = p_contest_id and a.player_id = auth.uid();
  if not found then
    raise exception using errcode = 'P0001', message = 'QZ_NO_ATTEMPT';
  end if;
  if v_a.submitted_at is not null then
    v_questions := '[]'::jsonb;
  else
    -- 제한 시간이나 종료 시각이 지나도 미제출이면 문항을 그대로 준다(R-22)
    select coalesce(jsonb_agg(
             jsonb_build_object(
               'position', i.position,
               'body', q.body,
               'choices', (select jsonb_agg(q.choices[u.o] order by u.k)
                           from unnest(i.choice_order) with ordinality u(o, k))
             ) order by i.position), '[]'::jsonb)
      into v_questions
    from public.qz_attempt_items i
    join public.qz_questions q on q.id = i.question_id
    where i.attempt_id = v_a.id;
  end if;
  return jsonb_build_object(
    'attempt_id', v_a.id,
    'started_at', v_a.started_at,
    'db_now', now(),
    'deadline', v_a.started_at + qz_private.time_limit(),
    'submitted', v_a.submitted_at is not null,
    'leave_count', v_a.leave_count,
    'questions', v_questions
  );
end;
$function$
;
CREATE OR REPLACE FUNCTION public.qz_contest_attempts(p_contest_id uuid)
 RETURNS TABLE(display_name text, started_at timestamp with time zone, submitted_at timestamp with time zone, score integer, is_late boolean, leave_count integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    select p.display_name, a.started_at, a.submitted_at, a.score, a.is_late, a.leave_count
    from public.qz_attempts a
    join public.qz_profiles p on p.user_id = a.player_id
    where a.contest_id = p_contest_id
    order by a.started_at, p.display_name;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.qz_leaderboard(p_contest_id uuid)
 RETURNS TABLE(rank integer, name text, score integer, elapsed integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select rank() over (order by a.score desc, e.elapsed asc)::integer as rank,
         p.display_name as name, a.score, e.elapsed
  from public.qz_attempts a
  join public.qz_profiles p on p.user_id = a.player_id
  cross join lateral (
    select floor(extract(epoch from a.submitted_at - a.started_at))::integer as elapsed
  ) e
  where a.contest_id = p_contest_id and a.submitted_at is not null and a.is_late = false
  order by 1, 2;
$function$
;
CREATE OR REPLACE FUNCTION public.qz_my_answers(p_contest_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_a public.qz_attempts;
  v_reveal_at timestamptz;
  v_revealed boolean;
  v_rows jsonb;
begin
  if auth.uid() is null then
    raise exception using errcode = 'P0001', message = 'QZ_LOGIN';
  end if;
  select * into v_a from public.qz_attempts a where a.contest_id = p_contest_id and a.player_id = auth.uid();
  if not found then
    raise exception using errcode = 'P0001', message = 'QZ_NO_ATTEMPT';
  end if;
  if v_a.submitted_at is null then
    raise exception using errcode = 'P0001', message = 'QZ_NOT_SUBMITTED';
  end if;
  select c.ends_at + qz_private.time_limit() into v_reveal_at from public.qz_contests c where c.id = p_contest_id;
  v_revealed := now() >= v_reveal_at;

  select coalesce(jsonb_agg(
           case when v_revealed then
             jsonb_build_object('position', i.position, 'my_choice', q.choices[r.choice],
                                'body', q.body, 'correct_choice', q.choices[q.correct_choice])
           else
             jsonb_build_object('position', i.position, 'my_choice', q.choices[r.choice])
           end order by i.position), '[]'::jsonb)
    into v_rows
  from public.qz_attempt_items i
  join public.qz_questions q on q.id = i.question_id
  left join public.qz_responses r on r.attempt_id = i.attempt_id and r.question_id = i.question_id
  where i.attempt_id = v_a.id;

  return jsonb_build_object(
    'score', v_a.score,
    'is_late', v_a.is_late,
    'revealed', v_revealed,
    'reveal_at', v_reveal_at,
    'rows', v_rows
  );
end;
$function$
;
CREATE OR REPLACE FUNCTION public.qz_record_leave(p_contest_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_a public.qz_attempts;
  v_count integer;
begin
  if auth.uid() is null then
    raise exception using errcode = 'P0001', message = 'QZ_LOGIN';
  end if;
  select * into v_a from public.qz_attempts a
    where a.contest_id = p_contest_id and a.player_id = auth.uid() for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'QZ_NO_ATTEMPT';
  end if;
  if v_a.submitted_at is not null then
    raise exception using errcode = 'P0001', message = 'QZ_ALREADY_SUBMITTED';
  end if;
  update public.qz_attempts
    set leave_count = least(leave_count + 1, 10000)
    where id = v_a.id
    returning leave_count into v_count;
  return v_count;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.qz_server_now()
 RETURNS timestamp with time zone
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$ select now() $function$
;
CREATE OR REPLACE FUNCTION public.qz_set_role(p_role text, p_display_name text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION public.qz_setter_questions(p_contest_id uuid)
 RETURNS TABLE(id uuid, body text, choices text[], correct_choice smallint, approved boolean, criterion text, evidence text, evidence_source text, origin text, created_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION public.qz_start_attempt(p_contest_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_setter uuid;
  v_starts timestamptz;
  v_ends timestamptz;
  v_count integer;
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception using errcode = 'P0001', message = 'QZ_LOGIN';
  end if;
  if not exists (
    select 1 from public.qz_profiles p where p.user_id = auth.uid() and p.role = 'player'
  ) then
    raise exception using errcode = 'P0001', message = 'QZ_NOT_PLAYER';
  end if;
  select c.setter_id, c.starts_at, c.ends_at into v_setter, v_starts, v_ends
    from public.qz_contests c where c.id = p_contest_id for share;
  if not found then
    raise exception using errcode = 'P0001', message = 'QZ_NO_CONTEST';
  end if;
  if v_setter = auth.uid() then
    raise exception using errcode = 'P0001', message = 'QZ_OWN_CONTEST';
  end if;
  if now() < v_starts then
    raise exception using errcode = 'P0001', message = 'QZ_NOT_STARTED';
  end if;
  if now() >= v_ends then
    raise exception using errcode = 'P0001', message = 'QZ_ENDED';
  end if;
  if exists (
    select 1 from public.qz_attempts a where a.contest_id = p_contest_id and a.player_id = auth.uid()
  ) then
    raise exception using errcode = 'P0001', message = 'QZ_ALREADY_ATTEMPTED';
  end if;
  select count(*) into v_count from public.qz_questions q where q.contest_id = p_contest_id and q.approved;
  if v_count < 5 or v_count > 20 then
    raise exception using errcode = 'P0001', message = 'QZ_BAD_QUESTION_COUNT';
  end if;

  begin
    insert into public.qz_attempts (contest_id, player_id, started_at)
    values (p_contest_id, auth.uid(), now())
    returning id into v_id;
  exception when unique_violation then
    raise exception using errcode = 'P0001', message = 'QZ_ALREADY_ATTEMPTED';
  end;

  -- 문항 순서와 문항마다의 선택지 순서를 무작위로(R-27). lateral이 문항마다 따로 섞게 한다
  insert into public.qz_attempt_items (attempt_id, position, question_id, choice_order)
  select v_id, (row_number() over (order by random()))::smallint, q.id, o.ord
  from public.qz_questions q
  cross join lateral (
    select array_agg(i::smallint order by random()) as ord
    from generate_series(1, 4) i
    where q.id is not null
  ) o
  where q.contest_id = p_contest_id and q.approved;

  return v_id;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.qz_submit_attempt(p_contest_id uuid, p_answers jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_a public.qz_attempts;
  v_ans jsonb := coalesce(p_answers, '{}'::jsonb);
  v_key text;
  v_val jsonb;
  v_now timestamptz := now();
  v_late boolean;
  v_score integer;
begin
  if auth.uid() is null then
    raise exception using errcode = 'P0001', message = 'QZ_LOGIN';
  end if;
  select * into v_a from public.qz_attempts a
    where a.contest_id = p_contest_id and a.player_id = auth.uid() for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'QZ_NO_ATTEMPT';
  end if;
  if v_a.submitted_at is not null then
    raise exception using errcode = 'P0001', message = 'QZ_ALREADY_SUBMITTED';
  end if;

  if jsonb_typeof(v_ans) = 'null' then
    v_ans := '{}'::jsonb;
  end if;
  if jsonb_typeof(v_ans) <> 'object' then
    raise exception using errcode = 'P0001', message = 'QZ_BAD_ANSWERS';
  end if;
  for v_key, v_val in select e.key, e.value from jsonb_each(v_ans) e loop
    if not exists (
      select 1 from public.qz_attempt_items i where i.attempt_id = v_a.id and i.position::text = v_key
    ) then
      raise exception using errcode = 'P0001', message = 'QZ_BAD_ANSWERS';
    end if;
    if jsonb_typeof(v_val) <> 'null'
       and (jsonb_typeof(v_val) <> 'number' or v_val::text !~ '^[1-4]$') then
      raise exception using errcode = 'P0001', message = 'QZ_BAD_ANSWERS';
    end if;
  end loop;

  v_late := v_now - v_a.started_at > qz_private.time_limit();

  -- 화면 번호 d를 섞기 전 번호 choice_order[d]로 바꿔 문항마다 한 행. 고르지 않았으면 NULL
  insert into public.qz_responses (attempt_id, question_id, choice)
  select i.attempt_id, i.question_id,
         case when jsonb_typeof(v_ans -> i.position::text) = 'number'
              then i.choice_order[(v_ans ->> i.position::text)::integer] end
  from public.qz_attempt_items i
  where i.attempt_id = v_a.id;

  select count(*) into v_score
  from public.qz_responses r
  join public.qz_questions q on q.id = r.question_id
  where r.attempt_id = v_a.id and r.choice = q.correct_choice;
  if v_late then
    v_score := 0;
  end if;

  update public.qz_attempts
    set submitted_at = v_now, score = v_score, is_late = v_late
    where id = v_a.id;

  return jsonb_build_object(
    'score', v_score,
    'is_late', v_late,
    'elapsed', floor(extract(epoch from v_now - v_a.started_at))::integer
  );
end;
$function$
;
CREATE OR REPLACE FUNCTION public.qz_unapprove_question(p_question_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;

-- ===== 트리거 =====

CREATE TRIGGER qz_attempts_guard BEFORE UPDATE ON public.qz_attempts FOR EACH ROW EXECUTE FUNCTION qz_private.attempts_guard();
CREATE TRIGGER qz_sources_guard BEFORE INSERT OR UPDATE ON public.qz_contest_sources FOR EACH ROW EXECUTE FUNCTION qz_private.sources_guard();
CREATE TRIGGER qz_contests_guard BEFORE INSERT OR UPDATE ON public.qz_contests FOR EACH ROW EXECUTE FUNCTION qz_private.contests_guard();
CREATE TRIGGER qz_profiles_guard BEFORE UPDATE ON public.qz_profiles FOR EACH ROW EXECUTE FUNCTION qz_private.profiles_guard();
CREATE TRIGGER qz_questions_guard BEFORE INSERT OR DELETE OR UPDATE ON public.qz_questions FOR EACH ROW EXECUTE FUNCTION qz_private.questions_guard();
CREATE TRIGGER qz_responses_guard BEFORE DELETE OR UPDATE ON public.qz_responses FOR EACH ROW EXECUTE FUNCTION qz_private.responses_guard();

-- ===== 권한: 테이블 =====
-- anon·authenticated·PUBLIC에 준 테이블 단위 권한만 적었다. 여기 없는 테이블(qz_ai_requests, qz_attempt_items)과
-- 아래 열 권한에 없는 동작은 두 역할에 권한이 없다.

grant select on public.qz_attempts to authenticated;
grant delete on public.qz_questions to authenticated;
grant select on public.qz_responses to authenticated;

-- ===== 권한: 열 =====

grant insert (body, contest_id) on public.qz_contest_sources to authenticated;
grant select (body, contest_id, updated_at) on public.qz_contest_sources to authenticated;
grant update (body, contest_id) on public.qz_contest_sources to authenticated;
grant select (ends_at, id, starts_at, title) on public.qz_contests to anon;
grant insert (ends_at, starts_at, title) on public.qz_contests to authenticated;
grant select (created_at, ends_at, id, setter_id, starts_at, title) on public.qz_contests to authenticated;
grant update (ends_at, starts_at, title) on public.qz_contests to authenticated;
grant select (created_at, display_name, role, user_id) on public.qz_profiles to authenticated;
grant insert (body, choices, contest_id, correct_choice, criterion, evidence, evidence_source, origin) on public.qz_questions to authenticated;
grant select (approved, body, choices, contest_id, created_at, id, origin) on public.qz_questions to authenticated;
grant update (body, choices, correct_choice, criterion, evidence, evidence_source) on public.qz_questions to authenticated;

-- ===== 권한: 함수 실행 =====

grant execute on function public.qz_ai_take_quota(uuid) to authenticated;
grant execute on function public.qz_approve_question(uuid) to authenticated;
grant execute on function public.qz_attempt_sheet(uuid) to authenticated;
grant execute on function public.qz_contest_attempts(uuid) to authenticated;
grant execute on function public.qz_leaderboard(uuid) to anon;
grant execute on function public.qz_leaderboard(uuid) to authenticated;
grant execute on function public.qz_my_answers(uuid) to authenticated;
grant execute on function public.qz_record_leave(uuid) to authenticated;
grant execute on function public.qz_server_now() to anon;
grant execute on function public.qz_server_now() to authenticated;
grant execute on function public.qz_set_role(text,text) to authenticated;
grant execute on function public.qz_setter_questions(uuid) to authenticated;
grant execute on function public.qz_start_attempt(uuid) to authenticated;
grant execute on function public.qz_submit_attempt(uuid,jsonb) to authenticated;
grant execute on function public.qz_unapprove_question(uuid) to authenticated;
