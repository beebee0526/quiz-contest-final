-- 0006_sources_guard_lock: 자료 저장과 승인을 같은 대회 행 잠금으로 줄 세운다(REVIEW-1 R-46)
-- 전에는 qz_approve_question이 대회 행을 for update로 잠그고, sources_guard는 잠그지 않았다.
-- 그래서 승인(옛 자료에서 근거를 찾음)과 근거를 뺀 자료 저장(아직 커밋 안 된 승인을 못 봄)이 동시에 오면 둘 다 통과했다
-- (tests/db/fast/approve-race.test.ts: 동시 요청 100번 중 54번).
-- 이제 sources_guard도 대회 행을 for update로 잠근 뒤 검사한다. READ COMMITTED에서 잠금을 얻은 뒤의 질의는
-- 먼저 커밋된 쪽을 보므로, 나중에 온 쪽이 막힌다(승인이 먼저면 QZ_SOURCE_BREAKS_EVIDENCE, 저장이 먼저면 QZ_EVIDENCE_NOT_IN_SOURCE).
-- 승인은 대회 행만 잠그고 자료 행은 잠그지 않으므로, 저장이 자료 행을 쥔 채 대회 행을 기다려도 교착은 생기지 않는다.
-- create or replace라 함수의 주인과 권한, 트리거 연결은 그대로다.

create or replace function qz_private.sources_guard() returns trigger
  language plpgsql security definer set search_path = ''
as $$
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
$$;
