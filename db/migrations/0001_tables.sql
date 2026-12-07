-- 0001_tables: 스키마, 기본 권한 거두기, 내부 함수, 테이블과 제약, RLS 켜기
-- 근거: DESIGN 4.1절(공통 원칙), 4.2절(테이블), 4.6절(내부 함수)

-- 1. 내부 스키마. Data API의 노출 스키마에 넣지 않는다.
create schema if not exists qz_private;

-- 2. 기본 권한 거두기(S-02). 필요한 열·함수만 0002 이후에서 다시 준다.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
-- Supabase가 public 스키마에 걸어 둔 기본 권한(스키마 단위)을 거둔다
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;
-- PUBLIC의 함수 실행 기본 권한은 전역 설정이라 스키마 단위로는 거둘 수 없다. 전역으로 거둔다
alter default privileges for role postgres
  revoke execute on functions from public;
revoke all on schema qz_private from public, anon, authenticated;
revoke execute on all functions in schema qz_private from public, anon, authenticated;

-- 3. 내부 함수(4.6절). definer 함수와 트리거 안에서만 부른다.
create function qz_private.time_limit() returns interval
  language sql immutable set search_path = ''
as $$ select interval '300 seconds' $$;

-- 연속 공백(줄바꿈 포함)을 하나로 줄인 뒤 앞뒤 공백을 지운다(C-06)
create function qz_private.norm_ws(t text) returns text
  language sql immutable set search_path = ''
as $$ select btrim(regexp_replace(coalesce(t, ''), '\s+', ' ', 'g')) $$;

create function qz_private.has_superlative(t text) returns boolean
  language sql immutable set search_path = ''
as $$ select coalesce(t, '') ~ '(가장|최초|최고|제일|최대|최소)' $$;

revoke execute on function qz_private.time_limit() from public;
revoke execute on function qz_private.norm_ws(text) from public;
revoke execute on function qz_private.has_superlative(text) from public;

-- 4. 테이블(4.2절). 굵은 열은 공고 2.7.3항의 이름이다.
create table public.qz_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null
    constraint qz_profiles_display_name_chk check (char_length(btrim(display_name)) between 1 and 30),
  role text not null
    constraint qz_profiles_role_chk check (role in ('setter', 'player')),
  created_at timestamptz not null default now()
);

create table public.qz_contests (
  id uuid primary key default gen_random_uuid(),
  setter_id uuid not null default auth.uid() references public.qz_profiles(user_id),
  title text not null
    constraint qz_contests_title_chk check (char_length(btrim(title)) between 1 and 100),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint qz_contests_length_chk
    check (ends_at - starts_at between interval '6 minutes' and interval '24 hours')
);
create index qz_contests_setter_idx on public.qz_contests (setter_id);

create table public.qz_contest_sources (
  contest_id uuid primary key references public.qz_contests(id),
  body text not null
    constraint qz_contest_sources_body_chk check (char_length(body) <= 20000),
  updated_at timestamptz not null default now()
);

-- choices 검사는 기본 함수만 쓴 식으로 제약 안에 적는다(4.6절: CHECK에서 사용자 정의 함수를 부르지 않음)
create table public.qz_questions (
  id uuid primary key default gen_random_uuid(),
  contest_id uuid not null references public.qz_contests(id),
  body text not null
    constraint qz_questions_body_chk check (char_length(btrim(body)) between 1 and 1000),
  choices text[] not null
    constraint qz_questions_choices_chk check (
      array_ndims(choices) = 1 and array_lower(choices, 1) = 1 and cardinality(choices) = 4
      and array_position(choices, null) is null
      and char_length(choices[1]) <= 200 and char_length(choices[2]) <= 200
      and char_length(choices[3]) <= 200 and char_length(choices[4]) <= 200
    ),
  correct_choice smallint not null
    constraint qz_questions_correct_choice_chk check (correct_choice between 1 and 4),
  approved boolean not null default false,
  criterion text not null default ''
    constraint qz_questions_criterion_chk check (char_length(criterion) <= 500),
  evidence text not null default ''
    constraint qz_questions_evidence_chk check (char_length(evidence) <= 1000),
  evidence_source text not null default ''
    constraint qz_questions_evidence_source_chk check (char_length(evidence_source) <= 300),
  origin text not null default 'manual'
    constraint qz_questions_origin_chk check (origin in ('manual', 'ai')),
  created_at timestamptz not null default now()
);
create index qz_questions_contest_idx on public.qz_questions (contest_id);

create table public.qz_attempts (
  id uuid primary key default gen_random_uuid(),
  contest_id uuid not null references public.qz_contests(id),
  player_id uuid not null references public.qz_profiles(user_id),
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  score integer constraint qz_attempts_score_chk check (score >= 0),
  is_late boolean,
  leave_count integer not null default 0
    constraint qz_attempts_leave_count_chk check (leave_count >= 0),
  constraint qz_attempts_contest_player_key unique (contest_id, player_id),
  constraint qz_attempts_submitted_chk
    check ((submitted_at is null) = (score is null) and (submitted_at is null) = (is_late is null)),
  constraint qz_attempts_order_chk check (submitted_at is null or submitted_at >= started_at)
);
create index qz_attempts_player_idx on public.qz_attempts (player_id);

create table public.qz_attempt_items (
  attempt_id uuid not null references public.qz_attempts(id),
  position smallint not null
    constraint qz_attempt_items_position_chk check (position between 1 and 20),
  question_id uuid not null references public.qz_questions(id),
  choice_order smallint[] not null
    constraint qz_attempt_items_order_chk check (
      array_ndims(choice_order) = 1 and array_lower(choice_order, 1) = 1
      and cardinality(choice_order) = 4 and choice_order @> '{1,2,3,4}'::smallint[]
    ),
  primary key (attempt_id, position),
  constraint qz_attempt_items_attempt_question_key unique (attempt_id, question_id)
);
create index qz_attempt_items_question_idx on public.qz_attempt_items (question_id);

create table public.qz_responses (
  attempt_id uuid not null,
  question_id uuid not null,
  choice smallint constraint qz_responses_choice_chk check (choice between 1 and 4),
  primary key (attempt_id, question_id),
  constraint qz_responses_item_fkey foreign key (attempt_id, question_id)
    references public.qz_attempt_items (attempt_id, question_id)
);

create table public.qz_ai_requests (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  contest_id uuid not null,
  created_at timestamptz not null default now()
);
create index qz_ai_requests_user_time_idx on public.qz_ai_requests (user_id, created_at);

-- 5. RLS 켜기(S-01). 정책은 0002에서 만든다. 정책이 없으면 일반 역할에게 행이 보이지 않는다.
alter table public.qz_profiles enable row level security;
alter table public.qz_contests enable row level security;
alter table public.qz_contest_sources enable row level security;
alter table public.qz_questions enable row level security;
alter table public.qz_attempts enable row level security;
alter table public.qz_attempt_items enable row level security;
alter table public.qz_responses enable row level security;
alter table public.qz_ai_requests enable row level security;
