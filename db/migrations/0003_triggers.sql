-- 0003_triggers: 트리거 6개
-- 근거: DESIGN 4.7절. 트리거 함수는 qz_private에 두고 security definer, search_path = ''.
-- 오류는 P0001과 QZ_ 코드만 낸다(4.1절, S-10).

-- qz_contests: 시작 시각과 바꿀 수 없는 열(R-10, R-14, R-07)
create function qz_private.contests_guard() returns trigger
  language plpgsql security definer set search_path = ''
as $$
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
$$;

-- qz_contest_sources: 시작 뒤 잠금, 대회 바꾸기 막기, 승인 문항의 근거 지키기(R-14, D-17, R-46)
create function qz_private.sources_guard() returns trigger
  language plpgsql security definer set search_path = ''
as $$
declare
  v_contest uuid := case when tg_op = 'UPDATE' then old.contest_id else new.contest_id end;
  v_starts timestamptz;
begin
  select c.starts_at into v_starts from public.qz_contests c where c.id = v_contest;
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
$$;

-- qz_questions: 시작 뒤 잠금, 새 문항은 미승인, 바꿀 수 없는 열, 승인 문항 내용 잠금(R-14, R-08, R-07, C-02)
create function qz_private.questions_guard() returns trigger
  language plpgsql security definer set search_path = ''
as $$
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
$$;

-- qz_profiles: 역할과 이름은 바꿀 수 없다(R-03, R-40, C-12). delete는 막지 않는다(9.4절)
create function qz_private.profiles_guard() returns trigger
  language plpgsql security definer set search_path = ''
as $$
begin
  raise exception using errcode = 'P0001', message = 'QZ_IMMUTABLE';
end;
$$;

-- qz_attempts: 제출한 응시는 바꿀 수 없고, 누구의 어느 대회 응시인지와 시작 시각은 늘 그대로(R-17, R-40)
create function qz_private.attempts_guard() returns trigger
  language plpgsql security definer set search_path = ''
as $$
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
$$;

-- qz_responses: 제출한 답은 바꾸거나 지울 수 없다(R-17, R-40)
create function qz_private.responses_guard() returns trigger
  language plpgsql security definer set search_path = ''
as $$
begin
  raise exception using errcode = 'P0001', message = 'QZ_IMMUTABLE';
end;
$$;

revoke execute on function qz_private.contests_guard() from public;
revoke execute on function qz_private.sources_guard() from public;
revoke execute on function qz_private.questions_guard() from public;
revoke execute on function qz_private.profiles_guard() from public;
revoke execute on function qz_private.attempts_guard() from public;
revoke execute on function qz_private.responses_guard() from public;

create trigger qz_contests_guard before insert or update on public.qz_contests
  for each row execute function qz_private.contests_guard();
create trigger qz_sources_guard before insert or update on public.qz_contest_sources
  for each row execute function qz_private.sources_guard();
create trigger qz_questions_guard before insert or update or delete on public.qz_questions
  for each row execute function qz_private.questions_guard();
create trigger qz_profiles_guard before update on public.qz_profiles
  for each row execute function qz_private.profiles_guard();
create trigger qz_attempts_guard before update on public.qz_attempts
  for each row execute function qz_private.attempts_guard();
create trigger qz_responses_guard before update or delete on public.qz_responses
  for each row execute function qz_private.responses_guard();
