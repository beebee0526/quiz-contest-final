---
name: db-export
description: 지금 Supabase DB의 qz_ 테이블·제약·인덱스·RLS 정책·함수·트리거·권한을 SQL로 내보내 db/schema.sql을 만들고, 커밋한 판과의 차이를 볼 때 쓴다.
---

# db-export: `db/schema.sql` 만들기(R-55)

읽기만 하는 질의(`select`)를 메인 세션이 Supabase MCP `execute_sql`로 돌린다. DB를 바꾸지 않는다.

## 단계

1. **테이블.** 아래 질의로 `qz_` 테이블마다 `create table` 문을 만든다(열 이름, 형, `not null`, 기본값).
   ```sql
   select c.relname, a.attnum, a.attname, format_type(a.atttypid, a.atttypmod) as type,
          a.attnotnull, pg_get_expr(d.adbin, d.adrelid) as default
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
   left join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum
   where n.nspname = 'public' and c.relkind = 'r' and c.relname like 'qz\_%'
   order by c.relname, a.attnum;
   ```
2. **제약.** `select conrelid::regclass, conname, pg_get_constraintdef(oid) from pg_constraint where connamespace = 'public'::regnamespace and conrelid::regclass::text like 'qz\_%' order by 1, 2;`
3. **인덱스.** `select indexdef from pg_indexes where schemaname = 'public' and tablename like 'qz\_%' order by tablename, indexname;`
4. **RLS.** `select relname, relrowsecurity, relforcerowsecurity from pg_class where relnamespace = 'public'::regnamespace and relname like 'qz\_%' and relkind = 'r';`
5. **정책.** `pg_policies`에서 `create policy … on … as … for … to … using (…) with check (…)`를 만든다.
6. **함수.** `select pg_get_functiondef(p.oid) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'qz\_%' order by p.proname;`
7. **트리거.** `select pg_get_triggerdef(t.oid) from pg_trigger t where not t.tgisinternal and t.tgrelid::regclass::text like 'qz\_%' order by 1;`
8. **권한.** 테이블(`information_schema.role_table_grants`), 열(`information_schema.column_privileges`), 함수(`information_schema.routine_privileges`)에서 `anon`, `authenticated`, `public`에 준 것만 `grant` 문으로 적는다.
9. **파일 쓰기.** 1~8을 이 순서로 `db/schema.sql`에 쓴다. 맨 위에 「내보낸 날짜, 프로젝트는 채점 대상 Supabase, 손으로 고치지 않음」을 주석으로 적는다. 비밀 값은 들어가지 않는다.
10. **개수 확인.** `Select-String -Path db\schema.sql -Pattern 'create policy','create trigger','grant ' | Group-Object Pattern | Select-Object Name, Count`
    - 통과: 정책 12개 이상, 트리거 6개 이상, grant 여러 줄
11. **차이 보기.** `git diff --stat db/schema.sql`과 바뀐 부분. 처음 만들 때는 「새 파일」.
