---
name: db-apply
description: db/migrations/에 새 마이그레이션 파일을 만든 뒤, 그것을 Supabase에 적용하고 보안 점검과 테이블 상태를 원문으로 남길 때 쓴다.
---

# db-apply: 마이그레이션 적용

DB를 바꾸는 절차다. 사람이 지켜보는 메인 세션에서만 돌린다(서브에이전트에게 맡기지 않는다).

## 단계

1. **적용할 파일 확인.** `git status --short db/migrations`와 파일 내용을 보인다.
   - 통과: 새 파일 하나, 이름이 `NNNN_이름.sql`, 테이블 이름이 모두 `qz_`로 시작
2. **이미 적용한 것과 비교.** Supabase MCP `list_migrations`
   - 통과: 이번 파일 이름이 목록에 없음
3. **적용.** Supabase MCP `apply_migration`(name = 파일 이름에서 `.sql`을 뺀 것, query = 파일 내용 그대로)
   - 통과: 오류 없이 끝남. 실패하면 출력 원문을 보이고 멈춘다(고쳐서 다시 돌리기 전에 사용자에게 묻는다)
4. **보안 점검.** Supabase MCP `get_advisors`(type = `security`)
   - 통과: 경고 0개. 경고가 있으면 이름과 대상 객체를 그대로 보인다
5. **결과 확인.** Supabase MCP `list_tables`(schemas = `["public"]`, verbose = true)
   - 통과: 바꾼 테이블의 열, RLS 켜짐(`rls_enabled: true`)이 보임
6. **시험.** `npx vitest run -c tests/vitest.config.ts --project db-fast`
   - 통과: `Test Files … passed`, 실패 0
7. **내보내기.** `/db-export`로 `db/schema.sql`을 다시 만든다.
8. **커밋.** 마이그레이션 파일과 `db/schema.sql`을 함께 커밋한다.

각 단계의 도구 호출과 출력 원문을 대화에 남긴다(대화 화면 C, 공고 3.3절 4번).
