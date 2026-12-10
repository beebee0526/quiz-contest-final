# 리뷰 1회차 지적 목록

- 실행 날짜: 2026-12-09
- 검토자: `.claude/agents/`의 프로젝트 서브에이전트 세 개(`db-policy-reviewer`, `security-reviewer`, `ui-rules-reviewer`). 각각 한 번씩 실행했다.
- 아래 각 절은 서브에이전트가 낸 보고서 원문을 바꾸지 않고 옮긴 것이다. 지적을 받아들일지는 다음 단계에서 사용자가 정한다. 이 문서의 지적은 아직 고치지 않았다.

---

# 1. db-policy-reviewer

## execute_sql 시험

`select 1`을 실행하지 않았다. 이 세션에는 `execute_sql` 도구가 없다. 내 정의에도 「너에게는 DB를 바꾸는 도구(`execute_sql`, `apply_migration` 등)가 없다」고 적혀 있다.

지금 쓸 수 있는 도구는 아래가 전부다.
- `Read`, `Grep`, `Glob`: 파일 읽기와 찾기
- `mcp__supabase__list_tables`, `mcp__supabase__get_advisors`, `mcp__supabase__list_migrations`: Supabase 읽기 전용
- `SubagentHandback`: 이 보고를 돌려주는 도구

SQL을 돌려야 하면 메인 세션이 돌려야 한다. 아래 「확인할 명령」은 모두 내가 실행하지 않은 것이다.

## 지적 목록

- 규칙 ID: R-46
  파일:줄: db/migrations/0004_author_functions.sql:112-113, db/migrations/0003_triggers.sql:44-50
  무엇이 다른지: 승인과 자료 저장이 동시에 일어나면 둘 다 통과할 수 있다.
  - `qz_approve_question`은 대회 행과 문항 행은 `for update`로 잠근다. 그러나 `qz_contest_sources` 행은 잠그지 않고 읽는다.
  - `qz_sources_guard`는 대회 행을 잠그지 않는다. 그리고 커밋된 승인 문항만 본다.
  - 그래서 출제자가 승인(T1)과 근거가 빠진 새 자료 저장(T2)을 같이 보내면 이렇게 된다. T1은 옛 자료에서 근거를 찾아 승인한다. T2는 아직 커밋되지 않은 T1의 승인을 보지 못해 통과한다. 둘 다 커밋되면, 근거가 저장된 자료에 없는 승인 문항이 남는다.
  - 4.10절은 R-46을 「`qz_sources_guard`가 자료를 바꿔 근거가 사라지면 막음」으로 적었다. 하지만 동시 요청에서는 막지 못한다. 이것은 코드를 읽고 낸 추론이고, 재현하지 않았다.
  확인할 명령:
  - 시험 이름(제안): 두 연결에서 `begin; select public.qz_approve_question(:qid);`와 `begin; update public.qz_contest_sources set body = '근거 없는 글' where contest_id = :cid;`를 번갈아 실행한 뒤 둘 다 `commit`.
  - 그다음 확인 질의: `select q.id from public.qz_questions q join public.qz_contest_sources s on s.contest_id = q.contest_id where q.approved and strpos(qz_private.norm_ws(s.body), qz_private.norm_ws(q.evidence)) = 0;` 결과가 0행이어야 한다.
  확신도: 보통. 동시 요청을 일부러 맞춰야 일어나고, 출제자 자기 대회에서만 생긴다.

- 규칙 ID: R-39 (advisor `anon_security_definer_function_executable`, WARN)
  파일:줄: db/migrations/0005_attempt_functions.sql:319
  무엇이 다른지: advisor가 `public.qz_leaderboard(p_contest_id uuid)`를 「anon이 부를 수 있는 SECURITY DEFINER 함수」로 경고한다.
  - R-39(외부인도 순위표를 봄)와 DESIGN 4.5절이 정한 그대로라 규칙 위반은 아니다.
  - 함수는 이름·점수·풀이 시간·순위 네 열만 돌려주고, `search_path = ''`도 붙어 있다.
  - 남는 할 일은, 경고가 의도된 것임을 마감 점검 기록에 남기는 것이다.
  확인할 명령:
  - MCP `get_advisors(type: security)`. 내가 실행했고, 출력 원문 일부는 이렇다: `"Function \`public.qz_leaderboard(p_contest_id uuid)\` can be executed by the \`anon\` role as a \`SECURITY DEFINER\` function via \`/rest/v1/rpc/qz_leaderboard\`."`
  - 메인 세션이 돌려 볼 것: `select pg_get_function_result('public.qz_leaderboard(uuid)'::regprocedure);` 결과가 네 열뿐이어야 한다.
  확신도: 높음(경고가 있다는 것). 위반이 아니라는 판단도 높음.

- 규칙 ID: S-03 (advisor `authenticated_security_definer_function_executable`, WARN 12건)
  파일:줄: db/migrations/0004_author_functions.sql:196-200, db/migrations/0005_attempt_functions.sql:313-319
  무엇이 다른지: 4.5절 표에서 authenticated에 실행 권한을 준 definer 함수 12개가 모두 경고에 잡혔다.
  - 12개 가운데 `qz_leaderboard`는 위 R-39 지적의 함수이고, 이번에는 authenticated 쪽 경고다.
  - 모든 함수에 `set search_path = ''`가 있다.
  - PUBLIC에 남은 실행 권한도 없다. 근거는 `db/schema.sql` 7행과 890-906행이다.
  - 함수 안에서는 `auth.uid()`로 주인과 역할을 확인한다.
  - 설계상 의도한 경고라 위반은 찾지 못했다.
  확인할 명령: `select p.proname, has_function_privilege('public', p.oid, 'execute') as pub, has_function_privilege('anon', p.oid, 'execute') as anon, p.prosecdef, p.proconfig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public','qz_private') and p.proname like any (array['qz\_%','%guard','time_limit','norm_ws','has_superlative']);`
  - `pub`은 모두 false여야 한다.
  - `anon`은 `qz_leaderboard`, `qz_server_now`만 true여야 한다.
  - definer 함수의 `proconfig`에는 모두 `search_path=""`가 있어야 한다.
  확신도: 높음.

- 규칙 ID: S-01 (advisor `rls_enabled_no_policy`, INFO 2건)
  파일:줄: db/migrations/0001_tables.sql:155,157, db/migrations/0002_access.sql:122
  무엇이 다른지: `qz_attempt_items`, `qz_ai_requests`는 RLS가 켜져 있고 정책이 없다.
  - 4.4절이 「행이 보이지 않게」 하려고 정한 그대로라 위반은 아니다.
  - `list_tables`의 출력에서도 8개 `qz_` 테이블 모두 `"rls_enabled":true`였다.
  확인할 명령: `select c.relname, c.relrowsecurity, has_table_privilege('authenticated', c.oid, 'select') from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname in ('qz_attempt_items','qz_ai_requests');` 두 행 모두 권한이 false여야 한다.
  확신도: 높음.

- 규칙 ID: S-12 (advisor `auth_leaked_password_protection`, WARN)
  파일:줄: 해당 파일 없음(Supabase 인증 설정이라 마이그레이션에 없다)
  무엇이 다른지: advisor 출력 원문은 `"Leaked password protection is currently disabled."`이다. 유출된 비밀번호 차단이 꺼져 있다.
  - PRD 6장 S-12는 이메일 확인만 요구한다. 그래서 규칙 위반은 아니다.
  - 다만 허점 점검에서 「일반 보안 수칙」으로 지적받을 수 있다.
  - 이메일 확인이 실제로 켜져 있는지는 확인하지 않았다. 지금 도구로는 인증 설정을 읽을 수 없다.
  확인할 명령: Supabase 대시보드에서 Authentication > Providers > Email의 「Confirm email」 설정과, Password security의 leaked password protection 설정을 확인한다(사람이 직접).
  확신도: 높음(경고가 있다는 것). 위반이라는 판단은 낮음.

## 확인한 범위(지적 외)

아래는 대응표 각 행과 실제 객체를 읽어서 비교한 결과다. 동작 시험은 하지 않았다.

- **R-14(시작 뒤 잠금):** 막는 객체가 모두 있다.
  - `contests_guard`가 `old.starts_at`을 본다.
  - `questions_guard`가 insert, update, delete를 모두 막는다.
  - `sources_guard`가 있다.
  - 승인, 승인 취소, AI 횟수 함수가 시간을 검사한다.
  - `qz_contests`에는 delete 권한이 없다.
- **R-30~R-33(정답 공개 전 숨김):** 막는 객체가 모두 있다.
  - `correct_choice`, `criterion`, `evidence`, `evidence_source`에는 select 열 권한이 없다.
  - `qz_attempt_sheet`는 문항 본문과 선택지만 돌려준다.
  - `qz_my_answers`는 `ends_at + 300초` 뒤에만 정답 글자를 돌려준다.
- **R-40(점수·역할·답 고정):** 막는 객체가 모두 있다.
  - 세 열(`score`, `role`, `choice`)에 쓰기 권한이 없다.
  - 트리거 3개가 받친다.
- **파일과 실제 DB 비교:** `db/schema.sql`의 정책 13개, 트리거 6개, 열·함수 권한이 마이그레이션 0001~0005와 같다. `list_migrations`는 5건(tables, access, triggers, author_functions, attempt_functions)을 돌려주었고, 파일 5개와 이름이 맞는다.
- **performance advisor:** `qz_contests_setter_idx`에 사용되지 않은 인덱스 INFO 1건만 나왔다. 보안과는 관계없다.

관련 파일:
- C:\Users\USER\Desktop\quiz-contest-final\db\migrations\0001_tables.sql
- C:\Users\USER\Desktop\quiz-contest-final\db\migrations\0002_access.sql
- C:\Users\USER\Desktop\quiz-contest-final\db\migrations\0003_triggers.sql
- C:\Users\USER\Desktop\quiz-contest-final\db\migrations\0004_author_functions.sql
- C:\Users\USER\Desktop\quiz-contest-final\db\migrations\0005_attempt_functions.sql
- C:\Users\USER\Desktop\quiz-contest-final\db\schema.sql

---

# 2. security-reviewer

# 보안 검토 지적 목록

- 규칙 ID: S-11 (R-54)
  파일:줄: C:\Users\USER\Desktop\quiz-contest-final\lib\canonical.ts:10 (부르는 곳 C:\Users\USER\Desktop\quiz-contest-final\proxy.ts:8-9)
  무엇이 다른지: `new URL(url.pathname + url.search, site.origin)`는 경로가 `//`나 `/\`로 시작하면 프로토콜 상대 주소로 읽힌다. 그러면 제출 주소가 아닌 다른 호스트로 308을 보낸다. `safeNext`가 막는 패턴을 여기서는 검사하지 않는다. 공격 예: Production 해시 주소나 브랜치 주소(제출 주소가 아닌 호스트)로 `https://<다른-vercel-주소>//evil.example/x`를 보내면 `https://evil.example/x`로 리디렉트될 수 있다. Next나 Vercel이 proxy보다 먼저 겹친 슬래시를 정리하는지는 확인하지 않았다(추측).
  확인할 명령: `curl -sI "https://<제출 주소가 아닌 production 주소>//evil.example/x"`와 `curl -sI --path-as-is "https://<같은 주소>/%5Cevil.example/x"`를 보내 `Location` 머리글을 본다. 단위 시험 `canonicalRedirect(new URL('https://other.vercel.app//evil.example/x'), 'https://site', 'production')`의 결과가 `.host === 'evil.example'`인지 본다.
  확신도: 보통(함수의 논리 결함은 높음. 실제 요청에서 재현되는지는 낮음~보통)

- 규칙 ID: 일반 (DESIGN 4장 242줄: 「앱은 `select('*')`를 쓰지 않는다」)
  파일:줄: C:\Users\USER\Desktop\quiz-contest-final\lib\contest-view.ts:40
  무엇이 다른지: `supabase.from('qz_attempts').select('*')`로 응시 행의 모든 열을 읽는다. RLS(`qz_attempts_select_own`)가 자기 행만 주고, 값은 서버에서 `submitted_at` 판단에만 쓰인다. 클라이언트로 내려가지는 않으므로 지금 바로 새는 곳은 없다. 다만 설계 규칙과 어긋난다. 나중에 열 권한을 좁히면 「permission denied for column」 오류가 난다. 그 오류는 로그도 남기지 않고 무시되어 `attempt=null`, 곧 응시하지 않은 상태로 보인다. 이 결과에 `ContestView.attempt`를 통째로 담고 있어서, 누군가 이 값을 클라이언트 컴포넌트 props로 넘기면 그대로 노출된다.
  확인할 명령: `rg -n "select\('\*'\)" app lib`. 필요한 열(`submitted_at`)만 고른 뒤 응시자 계정으로 `/contests/<id>`의 `start-attempt`/제출 상태 표시를 다시 본다.
  확신도: 높음(규칙 위반) / 낮음(지금의 실제 노출)

- 규칙 ID: S-09
  파일:줄: C:\Users\USER\Desktop\quiz-contest-final\lib\server\request-guard.ts:23-26
  무엇이 다른지: `content-length`를 선언하지 않은 요청(chunked)은 `req.arrayBuffer()`로 본문 전체를 메모리에 읽은 뒤에야 64KB를 넘는지 검사한다. 그래서 상한은 사실상 플랫폼 한도(Vercel 약 4.5MB)까지 늘어난다. 공격 예: 로그인 없이 Origin만 맞춰 `Transfer-Encoding: chunked`로 큰 본문을 반복해 보낸다. 다만 Origin 검사와 405를 지난 뒤이고, 로그인 확인보다 앞선다. 영향은 작다.
  확인할 명령: `curl -s -o /dev/null -w "%{http_code} %{time_total}\n" -X POST -H "Origin: <배포 주소>" -H "Transfer-Encoding: chunked" --data-binary @4mb.json <배포 주소>/api/ai-draft`에서 400이 오는지와 걸린 시간을 본다.
  확신도: 낮음(영향이 작음. 스트림을 읽으며 끊는지는 구현 선택의 문제)

- 규칙 ID: S-07 / R-43
  파일:줄: C:\Users\USER\Desktop\quiz-contest-final\app\api\ai-draft\route.ts:34-39
  무엇이 다른지: 출제자·자기 대회·횟수 확인(`qz_ai_take_quota`)보다 자료 upsert(34줄)를 먼저 한다. 남의 대회나 응시자의 upsert는 RLS와 트리거가 막으므로 권한 우회는 아니다. 그러나 자기 대회의 출제자가 횟수 상한(10분 5회)에 걸린 요청도 저장된 자료를 먼저 덮어쓴다. 막힌 요청이 부수 효과를 남기는 셈이다. 보안 결함이라기보다 순서 문제다(추측: 의도된 설계일 수 있음. DESIGN 8.1절 순서와 같은지 메인 세션이 대조).
  확인할 명령: 출제자 토큰으로 `/api/ai-draft`를 6번 연속 POST하면서 6번째에 다른 `sourceText`를 보낸다. 응답이 「막힘: AI 초안은 10분에 5번까지…」인데 `qz_contest_sources.body`가 바뀌었는지 Supabase MCP `execute_sql`로 본다.
  확신도: 보통(동작), 낮음(보안 영향)

확인한 범위(지적이 없던 항목):
- 비밀 값: `OPENROUTER_API_KEY`는 `lib/server/openrouter.ts`(`server-only`)에서만 읽는다. `NEXT_PUBLIC_`이 붙은 값은 URL, publishable 키, 사이트 주소, 커밋 SHA뿐이다. `AiDraftButton.tsx`의 `request-guard` import는 `import type`이라 번들에 들어가지 않는다.
- 오픈 리디렉트: `auth/callback`은 `safeNext`와 `NEXT_PUBLIC_SITE_URL`을 쓴다. `signInWithGithub`의 `next`는 고정값 `/`다.
- CSRF: `/api/ai-draft`는 POST와 Origin을 검사한다. 서버 액션은 Next가 Origin을 검사한다.
- XSS: `dangerouslySetInnerHTML`/`innerHTML`이 없다.
- 오류 원문: 화면에는 `toBlocked`로 바꾼 글만 나가고, 로그에는 code와 message만 남는다. 키와 자료 원문은 로그에 남기지 않는다.
- 권한: 모든 서버 액션과 route handler는 사용자 토큰 클라이언트를 쓴다. 판단은 RLS, RPC, 트리거에 맡긴다.
- 과한 읽기: 다른 사람의 정답이나 점수는 RPC(`qz_my_answers`, `qz_contest_attempts`, `qz_leaderboard`)를 거쳐서만 읽는다. 이 RPC들의 DB 쪽 내용은 확인하지 않음.

---

# 3. ui-rules-reviewer

## 화면 규칙 검토: 공고 2.4절, 2.6절

`app/` 아래 `*.tsx` 25개를 모두 읽었고, 화면 문구를 만드는 `app/actions/*.ts`, `app/api/ai-draft/route.ts`, `lib/db-errors.ts`, `lib/kst.ts`도 읽었습니다. 공고 PDF 2.4~2.6.11항, PRD 5.4절과 8장, DESIGN 5장과 대조했습니다. 명령과 시험은 하나도 실행하지 않았습니다(확인하지 않음).

- **규칙 ID:** R-41(공고 2.4절)
  - **파일:줄:** `C:\Users\USER\Desktop\quiz-contest-final\app\contests\[id]\attempt\AttemptSheet.tsx:76`, `:81-82`
  - **무엇이 다른지:** 제출이 막혀도 `answered.current = true`가 됩니다. 그 뒤로 `submit-answers`는 보이고 눌리지만 `submit()`이 첫 줄에서 아무 일 없이 끝납니다. 막힘의 예는 로그인 만료 뒤의 `QZ_LOGIN`, `QZ_BAD_ANSWERS`입니다. 이때 화면에 남는 `result`는 처음 받은 「막힘: …」뿐이고, 다시 눌러도 새 요청도 새 결과도 없습니다. 공고의 세 방식(숨김, 누를 수 없음, 누르면 「막힘」)으로 보면, 「누르면 막힘」이 첫 글 덕에 겨우 성립하는 회색 지대입니다. 같은 자리의 `tracker.markSubmitting()`(77줄)도 풀리지 않습니다. 그래서 막힌 뒤에는 화면 이탈을 더 세지 않습니다. 이건 2.4절이 아니라 R-28 문제이고, 코드만 읽고 짐작한 것입니다.
  - **확인할 명령:** Playwright로 응시 화면을 연다 → `page.context().clearCookies()` → `submit-answers` 클릭 → `result`가 「막힘」인지 본다 → 다시 로그인한 뒤 같은 화면(새로 고치지 않음)에서 `submit-answers`를 한 번 더 누르고 서버 요청이 나가는지 본다(`page.waitForRequest`). `tests/e2e/attempt.spec.ts`에는 이 경우를 다루는 시험이 없습니다(시험 이름 목록으로만 확인).
  - **확신도:** 동작은 높음. 채점에서 감점될지는 낮음(추측).

- **규칙 ID:** 표지(공고 2.6.6항 `result`)
  - **파일:줄:** `C:\Users\USER\Desktop\quiz-contest-final\docs\DESIGN.md:594`
  - **무엇이 다른지:** 화면 코드가 아니라 문서 문제입니다. 「「제출」, 「지각」, 「막힘」, 「실패」만 쓴다」라고 해 놓고 바로 뒤에 「완료: …」를 쓴다고 적어 앞뒤가 맞지 않습니다. 코드는 성공한 일반 동작에 「완료: 」를 씁니다(`app/actions/questions.ts:27,48,57,66,75`, `AiDraftButton.tsx:51`). 공고는 제출·지각·막힘·AI 실패 네 경우의 첫 낱말만 정하므로, 그 밖의 성공에 「완료」를 쓰는 것 자체는 공고와 어긋나지 않습니다. PRD 8.2절의 `result` 행에도 「완료」가 없어 세 문서의 표현이 서로 다릅니다.
  - **확인할 명령:** `Grep "완료" docs/` 결과에서 PRD 8.2절, DESIGN 5.1절, PLAN 32줄의 표현을 맞추는지 메인 세션이 판단합니다. 앱 동작은 바꿀 필요가 없습니다.
  - **확신도:** 높음(문서 불일치). 채점 영향은 없음.

**지적이 나오지 않은 범위(코드를 읽어 대조만 했고, 실행해 확인하지는 않음):**
- **표지 철자:** 공고 2.6.11항의 `ALL` 45개와 화면 코드의 `data-testid`가 글자까지 같습니다. 목록 밖의 표지는 `question-unapprove`(`ApprovedCard.tsx:25`) 하나뿐입니다. 공고 2.6.5항 「승인 취소 단추를 두면 다른 표지를 붙임」을 따른 것이고 DESIGN D-06에 적혀 있습니다. 다만 표지 점검 ② 줄에는 이 이름이 나옵니다.
- **행 표지 안의 칸:** `rank`, `name`, `score`, `elapsed`는 `leaderboard-row` 안에 있습니다. `my-choice`와 `correct-choice`는 `my-answer-row` 안에, `my-score`는 `my-answers` 안에 있습니다. `answer-choice`는 `attempt-question` 안에 있습니다.
- **`result` 개수:** 화면마다 `ResultLine`이 한 번만 그려집니다. 출제자 패널과 응시자 패널은 동시에 그려지지 않습니다.
- **`build-sha`, `submitter`:** 둘 다 `app/layout.tsx`의 `Footer`에 있어 모든 화면 아래에 나옵니다. 로그인하지 않은 첫 화면과 `notFound` 화면도 포함합니다.
- **`result` 첫 낱말:** 모든 문구가 「막힘: 」, 「완료: 」, 「제출: 」, 「지각: 」, 「실패: 」로 시작합니다. 확인한 출처는 `toBlocked`, `KstInputError`, 로그인·깃허브 실패 문구, AI 경로의 `kind`입니다.
- **공개 전 `my-answer-row`:** 행 안에는 순번, 「내 답」, `my-choice`만 있습니다. 「정답」 안내와 「지각 제출이라 0점입니다」는 행 밖에 있습니다(`my-answers/page.tsx:45,61`).
- **`start-attempt`:** 「응시 없음 + 진행 중」인 응시자에게만 보입니다. 「이어 풀기」(`PlayerPanel.tsx:30`)에는 표지가 없습니다. 출제자와 외부인에게는 `PlayerPanel`을 그리지 않습니다.
- **`question-approve`:** 초안 카드에만 있고 카드마다 하나입니다. 카드마다 본문도 하나이고 글자로 보입니다(T-10, T-11). 승인한 카드에는 없고, 대회 시작 뒤에는 모든 단추를 숨깁니다.
- **숫자만 두는 칸:** `score`, `elapsed`, `rank`, `my-score`, `leave-count`에는 숫자만 있습니다. 단위는 머리글에만 씁니다.

---

# 4. 처리 결과(2026-12-10)

- 처리 순서: 지적마다 「고치기 전 재현(그때의 `git log -1 --oneline`과 출력 원문)」 → 「재현 시험을 먼저 커밋」 → 「고친 것을 따로 커밋」 → 「고친 뒤 같은 시험 통과」.
- 화면 시험의 고치기 전 재현은 배포 주소(`TEST_BASE_URL`, `build-sha` = `3b9dc3d`)에서 돌렸다. 고친 뒤 화면 시험은 푸시 뒤 배포 주소(`build-sha` = `c7686c5`, `origin/main`과 같음)에서 e2e 전체를 돌린 결과다(2026-12-10, `74 passed (31.6m)`, `2 skipped`). 건너뛴 2개는 조건부 시험(`QZ_LATE=1`일 때만, 역할 없는 계정이 있을 때만)이다.
- 단위·저장소·DB 시험은 앱이 도는 곳과 관계없이 Supabase와 코드만으로 돈다.
- 아래 출력은 원문에서 필요한 줄만 옮겼다(줄 안의 글은 바꾸지 않음).

## 4.1 지적별 표

| 지적 | 판단 | 근거 | 고친 커밋(재현 시험 → 고침) |
|---|---|---|---|
| S-11 오픈 리디렉트(`canonicalRedirect`) | **받아들이지 않음**(실제 요청에서 재현 안 됨). 함수 논리만 방어로 고침 | 사용자가 배포 주소에서 직접 시험: 해시 주소에 `//evil.example/x`, `/%5Cevil.example/x`를 붙여도 제출 주소의 404로 갔고 다른 사이트로 나가지 않음. 함수 단위로는 4.2-1처럼 `evil.example`로 감 | `4ad010b` → `2f4460e` |
| R-41 제출이 막힌 뒤 `submit-answers`가 아무 일도 안 함 | **받아들임** | 4.2-2: 막힌 뒤 다시 눌러도 요청이 나가지 않음(`waitForRequest` 10초 초과) | `9de4533` → `f26052a` |
| R-28 제출이 막힌 뒤 이탈을 세지 않음 | **받아들임** | 4.2-2: 막힌 뒤 벗어났다 와도 「0번」 그대로 | `9de4533` → `f26052a` |
| R-46 승인과 자료 저장의 동시 요청 | **받아들임** | 4.2-3: 동시 요청 100번 중 54번 근거 없는 승인이 남음. 차례로 보내면 `QZ_SOURCE_BREAKS_EVIDENCE`로 막힘(대조 시험) | `076cb17` → `3154e2c`(마이그레이션 `0006_sources_guard_lock`, MCP 이름 `sources_guard_lock`), 문서 `8a04c31` |
| S-07 AI 경로가 횟수 확인 전에 자료 저장 | **받아들임** | 4.2-4: 횟수(10분 5회)에 걸려 「막힘」인데 저장된 자료는 바뀜 | `40cd200` → `99e01ab` |
| `select('*')`(DESIGN 4장 규칙) | **받아들임** | 4.2-5: 저장소 시험이 `lib/contest-view.ts:40`을 찾음 | `59a097f` → `8e798e8` |
| S-09 길이를 밝히지 않은 큰 본문 | **받아들임** | 4.2-6: content-length 없는 4MB 스트림을 끝까지(4194304바이트) 읽은 뒤에야 400 | `8131935` → `b8fab7a` |
| R-39 advisor `anon_security_definer_function_executable`(`qz_leaderboard`) | **받아들이지 않음**(설계대로) | R-39는 외부인도 순위표를 보게 한다. 4.2-7: 돌려주는 열이 `rank, name, score, elapsed` 넷뿐, `search_path=""`, PUBLIC 실행 권한 없음 | 없음 |
| S-03 advisor `authenticated_security_definer_function_executable` 12건 | **받아들이지 않음**(설계대로) | 4.2-7: 12개 모두 PUBLIC 실행 권한 false, `search_path=""`. anon은 `qz_leaderboard`, `qz_server_now`(invoker)만 true. 함수 안에서 `auth.uid()`로 주인·역할을 확인(DESIGN 4.5절) | 없음 |
| S-01 advisor `rls_enabled_no_policy` INFO 2건 | **받아들이지 않음**(설계대로) | 4.2-7: `qz_attempt_items`, `qz_ai_requests`는 RLS 켜짐이고 anon·authenticated에 select·insert·update·delete 권한이 모두 없음. DESIGN 4.4절이 「행이 보이지 않게」 정한 그대로 | 없음 |
| S-12 advisor `auth_leaked_password_protection` | **이 요금제에서는 켤 수 없음** | 4.2-8: Supabase 문서 「Leaked password protection is available on the Pro Plan and above.」, 이 프로젝트의 조직 요금제는 `"plan":"free"`. PRD S-12는 이메일 확인만 요구하므로 규칙 위반은 아님 | 없음 |
| 문서의 「완료:」 표현(ui-rules-reviewer) | **받아들임** | PRD 8.2절은 넷만, DESIGN 5.1절은 「넷만 쓴다」와 「완료」를 함께, PLAN은 다섯으로 적어 서로 달랐음. 세 문서를 「다섯 가지. 공고가 정한 네 경우는 앞의 넷, 그 밖의 성공은 완료」로 맞춤. 코드는 바꾸지 않음 | `ad9b8ab` |

## 4.2 재현과 고친 뒤 출력

### 4.2-1 S-11 (단위 시험 `tests/unit/canonical.test.ts`)

고치기 전(`3b9dc3d 리뷰 1회차 지적 목록`):
```
 ❯ |unit| tests/unit/canonical.test.ts (8 tests | 3 failed) 14ms
   × 겹친 슬래시나 역슬래시로 시작하는 경로도 제출 주소로: https://abc-hash.vercel.app//evil.example/x 7ms
   × 겹친 슬래시나 역슬래시로 시작하는 경로도 제출 주소로: https://abc-hash.vercel.app/\evil.example/x 1ms
   × 겹친 슬래시나 역슬래시로 시작하는 경로도 제출 주소로: https://abc-hash.vercel.app///evil.example/x?y=1 1ms
AssertionError: expected 'evil.example' to be 'quiz.example.vercel.app' // Object.is equality
      Tests  3 failed | 5 passed (8)
```
고친 뒤(`2f4460e`의 작업 트리):
```
 Test Files  1 passed (1)
      Tests  8 passed (8)
```

### 4.2-2 R-41, R-28 (화면 시험 `tests/e2e/attempt.spec.ts`)

고치기 전(`2f4460e`, 배포 `build-sha` = `3b9dc3d`):
```
  1) [chromium] › tests\e2e\attempt.spec.ts:126:1 › 제출이 막힌 뒤 다시 누르면 새 요청이 나가 제출된다
    TimeoutError: page.waitForRequest: Timeout 10000ms exceeded while waiting for event "request"
  2) [chromium] › tests\e2e\attempt.spec.ts:138:1 › 제출이 막힌 뒤 화면을 벗어나면 이탈로 센다
    Expected substring: "응시 화면을 1번 벗어났습니다"
    Received string:    "… 응시 화면을 0번 벗어났습니다. … 답안 제출막힘: 권한이 없습니다"
  2 failed
```
고친 뒤(배포 주소, `build-sha` = `c7686c5`, e2e 전체 76개 중 74개 통과·2개 건너뜀):
```
  ok 11 [chromium] › tests\e2e\attempt.spec.ts:126:1 › 제출이 막힌 뒤 다시 누르면 새 요청이 나가 제출된다 (16.3s)
  ok 12 [chromium] › tests\e2e\attempt.spec.ts:138:1 › 제출이 막힌 뒤 화면을 벗어나면 이탈로 센다 (17.3s)
  2 skipped
  74 passed (31.6m)
```

### 4.2-3 R-46 (DB 시험 `tests/db/fast/approve-race.test.ts`, 동시 요청 100번)

고치기 전(`f26052a`):
```
동시 요청 100번 중 근거 없는 승인 54번 [
+   "라운드 18: 승인 204, 자료 저장 200",
      Tests  1 failed (1)
```
대조(차례로 보내면 막히는지, 임시 시험이라 커밋하지 않음): `Tests  1 passed (1)`(`QZ_SOURCE_BREAKS_EVIDENCE`를 기대).

고친 뒤(Supabase MCP `apply_migration` `{"success":true}` 다음):
```
동시 요청 100번 중 근거 없는 승인 0번 {
  '승인 성공 / 자료 저장 QZ_SOURCE_BREAKS_EVIDENCE': 68,
  '승인 QZ_EVIDENCE_NOT_IN_SOURCE / 자료 저장 성공': 32
} []
      Tests  1 passed (1)
```
두 순서가 모두 일어났고, 어느 쪽이든 나중 요청이 막혔다. 적용 뒤 `get_advisors(security)`는 리뷰 때와 같은 경고만 냈다(새 경고 없음). `db/schema.sql`은 바뀐 함수만 DB에서 다시 내보냈고, 함수 22개의 `md5(pg_get_functiondef)`가 파일과 같음을 확인했다.

### 4.2-4 S-07 (화면 시험 `tests/e2e/ai-draft.spec.ts`)

횟수는 `qz_ai_take_quota`를 직접 불러 채웠다(오픈라우터는 부르지 않음, 횟수 시험용 계정 출제자2).

고치기 전(`3154e2c`, 배포 `build-sha` = `3b9dc3d`):
```
  1) [chromium] › tests\e2e\ai-draft.spec.ts:105:1 › 횟수에 걸린 ai-draft는 「막힘」이고 저장된 자료를 바꾸지 않는다
    - 시험용 자료 첫 줄.
    - 시험용 자료의 근거 문장이다.
    - 끝 줄.
    + 횟수에 걸린 요청이 보낸 다른 자료
  1 failed
```
고친 뒤(배포 주소, `build-sha` = `c7686c5`, e2e 전체 76개 중 74개 통과·2개 건너뜀):
```
  ok  5 [chromium] › tests\e2e\ai-draft.spec.ts:105:1 › 횟수에 걸린 ai-draft는 「막힘」이고 저장된 자료를 바꾸지 않는다 (10.1s)
  2 skipped
  74 passed (31.6m)
```
바뀐 점: 횟수 확인 뒤 자료 저장이 막히면 그 1회는 돌아오지 않는다. 출제자·자기 대회·시작 전은 횟수 확인이 먼저 거르므로, 남는 경우는 승인 문항의 근거를 지우는 자료뿐이다(DESIGN 8.1절에 적음).

### 4.2-5 select('*') (저장소 시험 `tests/repo/no-select-star.test.ts`)

고치기 전(`99e01ab`):
```
+   "lib/contest-view.ts:40:    const r = await supabase.from('qz_attempts').select('*').eq('contest_id', id).maybeSingle()",
      Tests  1 failed (1)
```
고친 뒤: `Tests  1 passed (1)`. 응시자 화면 상태(`start-attempt`, 「이어 풀기」, `my-answers-link`)는 배포 주소, `build-sha` = `c7686c5`, e2e 전체 76개 중 74개 통과·2개 건너뜀에서 통과했다:
```
  ok 13 [chromium] › tests\e2e\attempt.spec.ts:147:1 › 제출 뒤 다시 들어오면 문항과 submit-answers가 없다 (18.0s)
  ok 52 [chromium] › tests\e2e\player.spec.ts:8:1 › 진행 중 대회에서 player1에게 start-attempt가 보이고, 누르면 응시 화면 (13.4s)
  ok 54 [chromium] › tests\e2e\player.spec.ts:25:1 › 응시한 뒤 대회 화면에는 start-attempt가 없고 '이어 풀기' 링크가 있다 (12.6s)
  ok 58 [chromium] › tests\e2e\player.spec.ts:69:1 › 외부인에게는 start-attempt가 없다 (4.4s)
```

### 4.2-6 S-09 (단위 시험 `tests/unit/request-guard.test.ts`)

고치기 전(`8e798e8`):
```
   × content-length 없는 4MB 스트림은 64KB 남짓만 읽고 400 12ms
AssertionError: expected 4194304 to be less than 262144
      Tests  1 failed | 9 passed (10)
```
고친 뒤: `Tests  10 passed (10)`.

### 4.2-7 advisor 경고 근거(Supabase MCP `execute_sql`, 2026-12-10)

```
qz_leaderboard: pub false, anon true, authn true, prosecdef true, proconfig ["search_path=\"\""], 결과 TABLE(rank integer, name text, score integer, elapsed integer)
qz_server_now: pub false, anon true, authn true, prosecdef false
나머지 11개(qz_ai_take_quota, qz_approve_question, qz_attempt_sheet, qz_contest_attempts, qz_my_answers, qz_record_leave,
  qz_set_role, qz_setter_questions, qz_start_attempt, qz_submit_attempt, qz_unapprove_question):
  pub false, anon false, authn true, prosecdef true, proconfig ["search_path=\"\""]
qz_ai_requests:   relrowsecurity true, anon_select false, authn_select/insert/update/delete false
qz_attempt_items: relrowsecurity true, anon_select false, authn_select/insert/update/delete false
```

### 4.2-8 leaked password protection

- Supabase MCP `search_docs`(Password security): 「Leaked password protection is available on the Pro Plan and above.」
- Supabase MCP `get_organization`(프로젝트 `quiz-contest-final`의 조직): `"plan":"free"`
- 그래서 지금 요금제에서는 대시보드에서도 켤 수 없다. 켜려면 조직을 Pro로 올려야 한다(유료).
