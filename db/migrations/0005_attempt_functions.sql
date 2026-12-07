-- 0005_attempt_functions: 응시 함수
-- 근거: DESIGN 4.5절. 모두 public, security definer, search_path = ''.
-- 응시 관련 함수는 응시 ID를 받지 않고 (p_contest_id, auth.uid())로 자기 응시를 찾는다(R-34).
-- qz_leaderboard만 anon에게도 실행 권한을 준다(R-39).

-- 응시 시작(R-01, R-05, R-12, R-13, R-15, R-27)
create function public.qz_start_attempt(p_contest_id uuid) returns uuid
  language plpgsql security definer set search_path = ''
as $$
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
$$;

-- 응시 화면이 그리는 데 필요한 것만(R-18, R-22, R-27). 문항 ID와 정답은 넣지 않는다
create function public.qz_attempt_sheet(p_contest_id uuid) returns jsonb
  language plpgsql stable security definer set search_path = ''
as $$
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
$$;

-- 제출(R-17, R-19~R-21, R-23, R-25, R-27, C-07, C-16). 종료 시각은 보지 않는다
create function public.qz_submit_attempt(p_contest_id uuid, p_answers jsonb) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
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
$$;

-- 응시 화면 이탈 기록(R-28)
create function public.qz_record_leave(p_contest_id uuid) returns integer
  language plpgsql security definer set search_path = ''
as $$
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
$$;

-- 내 답안(R-30~R-33, C-09). 공개 전에는 내가 고른 글자만, 공개 뒤에는 본문과 정답 글자도
create function public.qz_my_answers(p_contest_id uuid) returns jsonb
  language plpgsql stable security definer set search_path = ''
as $$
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
$$;

-- 출제자의 응시 목록(R-29, C-08). 이메일, 사용자 ID, 개별 답안은 넣지 않는다
create function public.qz_contest_attempts(p_contest_id uuid)
  returns table (
    display_name text, started_at timestamptz, submitted_at timestamptz,
    score integer, is_late boolean, leave_count integer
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
    select p.display_name, a.started_at, a.submitted_at, a.score, a.is_late, a.leave_count
    from public.qz_attempts a
    join public.qz_profiles p on p.user_id = a.player_id
    where a.contest_id = p_contest_id
    order by a.started_at, p.display_name;
end;
$$;

-- 순위표(R-26, R-36~R-39). 로그인을 보지 않는다
create function public.qz_leaderboard(p_contest_id uuid)
  returns table (rank integer, name text, score integer, elapsed integer)
  language sql stable security definer set search_path = ''
as $$
  select rank() over (order by a.score desc, e.elapsed asc)::integer as rank,
         p.display_name as name, a.score, e.elapsed
  from public.qz_attempts a
  join public.qz_profiles p on p.user_id = a.player_id
  cross join lateral (
    select floor(extract(epoch from a.submitted_at - a.started_at))::integer as elapsed
  ) e
  where a.contest_id = p_contest_id and a.submitted_at is not null and a.is_late = false
  order by 1, 2;
$$;

-- 실행 권한(4.5절 표)
revoke execute on function public.qz_start_attempt(uuid) from public, anon, authenticated;
revoke execute on function public.qz_attempt_sheet(uuid) from public, anon, authenticated;
revoke execute on function public.qz_submit_attempt(uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.qz_record_leave(uuid) from public, anon, authenticated;
revoke execute on function public.qz_my_answers(uuid) from public, anon, authenticated;
revoke execute on function public.qz_contest_attempts(uuid) from public, anon, authenticated;
revoke execute on function public.qz_leaderboard(uuid) from public, anon, authenticated;

grant execute on function public.qz_start_attempt(uuid) to authenticated;
grant execute on function public.qz_attempt_sheet(uuid) to authenticated;
grant execute on function public.qz_submit_attempt(uuid, jsonb) to authenticated;
grant execute on function public.qz_record_leave(uuid) to authenticated;
grant execute on function public.qz_my_answers(uuid) to authenticated;
grant execute on function public.qz_contest_attempts(uuid) to authenticated;
grant execute on function public.qz_leaderboard(uuid) to anon, authenticated;
