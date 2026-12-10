# 구현 계획: 공정한 온라인 퀴즈 대회 웹 앱

> **에이전트 작업자에게:** 이 계획은 superpowers:subagent-driven-development(권장) 또는 superpowers:executing-plans로 과제 단위로 실행한다. 단계는 체크 상자(`- [ ]`)로 추적한다.

**목표:** `docs/DESIGN.md`대로 퀴즈 대회 앱을 만들어 Vercel에 배포하고, 모든 규칙을 DB에서 막았음을 시험 출력으로 보인다.

**구조:** Next.js(App Router) 서버 컴포넌트·서버 액션이 publishable 키와 사용자 토큰으로 Supabase에 요청한다. 규칙 판정은 열 권한, RLS, `SECURITY DEFINER` 함수, 트리거가 한다(DESIGN 2장). AI 초안만 Next의 route handler가 오픈라우터를 부른다.

**기술:** Next.js(App Router, TypeScript), `@supabase/ssr`, `@supabase/supabase-js`, Supabase(Postgres), Vercel(Hobby), 오픈라우터, Vitest, Playwright

**명세:** `docs/DESIGN.md`(확정, 커밋 `fb170af`), `docs/PRD.md`(확정). 시험 목록은 `docs/TEST-PLAN.md`

- 작성일: 2026-12-08
- 제출자: 1949 송은비
- 상태: 초안(제출자 확인 전)

---

## 진행 규칙

- **단계(1~7)가 끝날 때마다 멈춘다.** 그 단계의 확인 명령과 출력 원문을 보이고, 제출자가 「내가 직접 확인할 항목」을 확인해 다음 단계를 허락할 때까지 다음 단계를 시작하지 않는다.
- 「확인했다」, 「통과했다」, 「막았다」고 보고할 때는 실행한 명령과 출력 원문을 함께 보인다. 실행하지 않은 확인은 「확인하지 않음」이라고 쓴다(CLAUDE.md).
- 제출자가 틀린 곳을 지적하면, 고치기 전에 지금 상태를 먼저 커밋하고, 고친 것은 따로 커밋한다(CLAUDE.md, 공고 1.2절 2번). 고치기 전 상태의 출력을 보고서 증거로 남긴다.
- 계획이나 설계와 다르게 정할 일이 생기면 정하기 전에 묻는다.
- 각 과제는 시험을 먼저 쓰고(실패 확인), 구현하고, 시험을 통과시킨 뒤 커밋한다.
- 커밋은 `main`에 하고, 단계가 끝날 때 푸시한다. Vercel이 `main`을 Production으로 배포한다.

## 전체 제약

- 테이블 이름은 `qz_`로 시작한다. 공고 2.7.3항의 테이블·열 이름(`qz_profiles.user_id, display_name, role` 등)을 그대로 쓴다.
- `data-testid`는 공고 2.6절 철자 그대로 쓴다. 목록 밖의 표지는 `question-unapprove` 하나뿐이다(D-06).
- `result`의 첫 낱말은 「제출」, 「지각」, 「막힘」, 「실패」, 「완료」 다섯 가지만 쓴다. 공고가 정한 네 경우(제출, 지각 제출, 금지 동작, AI 실패)는 앞의 넷으로, 그 밖에 성공한 동작은 「완료」로 쓴다(PRD 8.2절, DESIGN 5.1절).
- 화면 아래: `build-sha` = `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA` 앞 7자리(없으면 `local`), `submitter` = `1949 송은비`.
- 제한 시간은 DB의 `qz_private.time_limit()` = `interval '300 seconds'` 하나에서만 정한다. 시간 판정은 모두 DB `now()`.
- Supabase secret 키, DB 비밀번호, `OPENROUTER_API_KEY` 값, 채점용·시험용 계정 비밀번호는 코드·문서·커밋·대화에 쓰지 않는다. `.env*`는 커밋하지 않는다(`.env.example` 제외, 이름만).
- 실제 사람의 이름과 학번은 쓰지 않는다(예외: `submitter`의 「1949 송은비」).
- 시험 코드와 시험 설정 파일은 맨 위 `tests/`에 둔다(D-12).
- Supabase 작업은 project_ref `utitmptntcphnlxdotol`로 묶인 `supabase` MCP 서버만 쓴다. claude.ai 쪽 Supabase 커넥터는 쓰지 않는다.
- DB 정의는 `db/migrations/NNNN_이름.sql`로 만들어 MCP `apply_migration`으로만 적용한다. 대시보드에서 정의를 직접 고치지 않는다.
- 앱은 `select('*')`를 쓰지 않는다(숨긴 열 때문에 권한 오류, DESIGN 4.3절). `dangerouslySetInnerHTML`을 쓰지 않는다(S-06).
- 앱 코드는 시간대 없는 시각 글을 `new Date()`로 읽지 않는다(DESIGN 7.1절).
- 루트의 `.mcp.json` 같은 설정 파일은 마감 뒤 바꾸면 「앱 코드」 변경이다(공고 3.2절 1번). MCP 서버는 로컬 범위(`~/.claude.json`)에 둔다.

## 놓치기 쉬운 곳(Review Focus)

명세가 직접 말하지 않지만 사용자(와 채점 프로그램)를 가장 먼저 곤란하게 할 다섯 가지다. 각 줄의 시험은 맡은 과제에 넣었다.

1. **제출 단추를 빠르게 두 번 누름** → 두 번째 요청의 「막힘: 이미 냈습니다」가 첫 결과 「제출」을 덮으면 안 된다. 기대: 첫 결과가 남고 단추는 처리 중 눌리지 않음(과제 5.2, `e2e/attempt.spec.ts` 「submit 두 번 눌러도 result는 제출」).
2. **응시 시작 단추를 두 번 누름** → 두 번째가 `QZ_ALREADY_ATTEMPTED`로 막혀도 응시 화면으로 가야 한다(과제 5.1, 「start-attempt 두 번 눌러도 응시 화면이 열림」).
3. **응시 화면 새로 고침** → 이탈 횟수가 늘지 않고, 순서와 고른 답이 그대로여야 한다(과제 5.2, 「새로 고침은 이탈로 세지 않고 순서·답을 되살림」).
4. **자료 칸이 빈 채로 AI 초안 누름** → 멈추거나 500이 나지 않고 「실패: 자료가 비어 있습니다. 아래 칸에 직접 넣어 주세요」(과제 6.2, 「빈 자료로 ai-draft를 누르면 실패 안내」).
5. **`answer-choice`의 글자를 누름** → 라디오가 골라져야 한다. 라벨 밖 장식만 눌리는 구조면 채점 프로그램의 선택이 무시된다(과제 5.2, 「answer-choice를 누르면 그 선택지가 골라짐」).

---

## 0. 파일 지도

| 파일 | 책임 | 과제 |
|---|---|---|
| `package.json`, 잠금 파일, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs` | 앱 설정. `react/no-danger: error` | 1.1 |
| `.gitignore`, `.env.example` | `.env*`(예외 `.env.example`), `.vercel`, `.next`, `node_modules`, `session-export-*.zip` | 1.1 |
| `.githooks/pre-commit` | 비밀 값 무늬가 스테이지에 있으면 커밋 중단 | 1.2 |
| `lib/build-info.ts` | `shortSha` | 1.1 |
| `app/layout.tsx`, `app/_components/Footer.tsx`, `app/_components/Header.tsx` | 바닥(build-sha, submitter), 머리(logout), 역할 없는 사용자 보내기 | 1.1, 3.4 |
| `db/migrations/0001_tables.sql` ~ `0005_attempt_functions.sql` | DB 정의 | 2.2~2.6 |
| `lib/supabase/server.ts`, `lib/supabase/session.ts`, `middleware.ts` | 서버 클라이언트, 세션 갱신, 주소 모으기 | 3.1 |
| `lib/canonical.ts`, `lib/safe-next.ts`, `lib/db-errors.ts` | D-15, R-54, 4.8절 번역 | 3.1~3.3 |
| `app/actions/auth.ts`, `app/page.tsx`, `app/onboarding/page.tsx`, `app/auth/callback/route.ts` | 로그인, 역할 선택 | 3.4~3.6 |
| `lib/kst.ts` | `parseKstInput`, `formatKst`, `toKstInputValue` | 4.1 |
| `app/actions/contests.ts`, `app/contests/new/page.tsx` | 대회 개최 | 4.2 |
| `app/actions/questions.ts`, `app/contests/[id]/page.tsx`, `app/contests/[id]/_setter/*.tsx` | 자료, 문항 양식, 초안 카드, 승인 | 4.3 |
| `app/actions/attempts.ts`, `app/contests/[id]/_player/*.tsx`, `app/contests/[id]/attempt/*` | 응시 시작, 응시 화면, 제출, 이탈 | 5.1~5.2 |
| `app/contests/[id]/my-answers/page.tsx`, `leaderboard/page.tsx`, `attempts/page.tsx` | 내 답안, 순위표, 응시 목록 | 5.3~5.5 |
| `lib/server/openrouter.ts`, `lib/server/ai-draft.ts`, `app/api/ai-draft/route.ts` | AI 초안 | 6.1~6.2 |
| `.claude/agents/*.md`, `.claude/skills/*/SKILL.md`, `README.md`, `db/schema.sql` | 7단계 | 7.1~7.4 |
| `tests/vitest.config.ts`, `tests/playwright.config.ts`, `tests/helpers/*` | 시험 설정과 도우미 | 1.1, 2.1 |
| `tests/unit/*`, `tests/db/{fast,live,slow}/*`, `tests/e2e/*`, `tests/repo/*` | 시험 | 각 과제 |

**시험 실행 명령**(이하 「단위」, 「DB fast」 같은 이름으로 부른다)

```powershell
npx vitest run --config tests/vitest.config.ts --project unit
npx vitest run --config tests/vitest.config.ts --project db-fast
npx vitest run --config tests/vitest.config.ts --project db-live
npx vitest run --config tests/vitest.config.ts --project db-slow
npx playwright test --config tests/playwright.config.ts
```

`tests/vitest.config.ts`는 `test.projects`로 위 네 묶음을 나누고, `db-*`는 `fileParallelism: false`, `testTimeout`을 fast 30초, live 120초, slow 900초로 둔다. 시험은 시작할 때 `process.loadEnvFile('.env.test.local')`로 값을 읽는다.

---

## 1단계: 뼈대와 첫 배포

**만들 것:** Next.js 앱 뼈대, 바닥의 `build-sha`·`submitter`, 비밀 값 커밋 막기, 시험 도구, Vercel 첫 배포

**제출자가 먼저 할 일:** 부록 A의 1단계

### 과제 1.1: 앱 뼈대와 바닥 표시

**Files:**
- Create: `package.json` 등 create-next-app 결과(TypeScript, App Router, ESLint, `src/` 없음, import 별칭 `@/*`), `lib/build-info.ts`, `app/_components/Footer.tsx`, `.env.example`, `tests/vitest.config.ts`, `tests/playwright.config.ts`
- Modify: `app/layout.tsx`, `app/page.tsx`(임시 제목만), `.gitignore`, `eslint.config.mjs`
- Test: `tests/unit/build-info.test.ts`, `tests/e2e/footer.spec.ts`

**Interfaces:**
- Produces: `shortSha(sha: string | undefined): string`, `<Footer />`(모든 화면 바닥)

- [ ] **1단계: 뼈대 만들기.** `npx create-next-app@latest . --ts --app --eslint --no-src-dir --import-alias "@/*" --use-npm`. 그 뒤 `npm i @supabase/ssr @supabase/supabase-js server-only`, `npm i -D vitest @playwright/test`, `npx playwright install chromium`. 기존 `docs/`, `CLAUDE.md`는 건드리지 않는다.
- [ ] **2단계: 실패하는 시험 쓰기** `tests/unit/build-info.test.ts`
  ```ts
  test('앞 7자리', () => expect(shortSha('a1b2c3d4e5f6')).toBe('a1b2c3d'))
  test('없으면 local', () => { expect(shortSha(undefined)).toBe('local'); expect(shortSha('')).toBe('local') })
  ```
- [ ] **3단계:** 단위 시험 실행 → FAIL(`shortSha` 없음)
- [ ] **4단계: 구현.** `lib/build-info.ts`의 `shortSha`. `Footer`는 `<footer>` 안에 `<span data-testid="build-sha">{shortSha(process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA)}</span> · <span data-testid="submitter">1949 송은비</span>`. `app/layout.tsx`가 모든 화면에 `Footer`를 붙인다. `eslint.config.mjs`에 `react/no-danger: 'error'`. `.gitignore`에 위 0장의 무늬. `.env.example`에는 DESIGN 11장과 9.4절의 변수 이름만(값 없이).
- [ ] **5단계: e2e 시험 쓰기** `tests/e2e/footer.spec.ts` 「로그인 안 한 첫 화면에 build-sha와 submitter」: `page.goto('/')`, `getByTestId('build-sha')`의 글이 `/^([0-9a-f]{7}|local)$/`, `getByTestId('submitter')`의 글이 `1949 송은비`.
- [ ] **6단계:** 단위 시험 PASS, `npm run build` 성공, `npm run dev` 상태에서 `TEST_BASE_URL=http://localhost:3000`으로 Playwright `footer.spec.ts` PASS
- [ ] **7단계: 커밋** `뼈대: Next 앱, 바닥 표시, 시험 도구`

### 과제 1.2: 비밀 값 커밋 막기

**Files:**
- Create: `.githooks/pre-commit`(sh), `tests/repo/secret-hook.test.ts`
- Interfaces: Produces: 훅이 무늬를 찾으면 종료 코드 1과 `비밀 값으로 보이는 줄:` 출력

- [ ] **1단계: 실패하는 시험 쓰기.** 임시 git 저장소를 만들고 훅을 복사한 뒤, 무늬가 든 파일을 스테이지해 `git commit`이 실패하는지, 무늬 없는 파일은 성공하는지 본다. **무늬 글은 시험 파일 안에서 조각을 이어 붙여 만든다**(`'sk-or-' + 'v1-' + 'x'.repeat(10)`). 그대로 쓰면 이 시험 파일 자체가 훅에 걸린다.
  - 「sb_secret_ 무늬가 있으면 커밋 실패」, 「sk-or-v1- 무늬가 있으면 커밋 실패」, 「postgres:// 무늬가 있으면 커밋 실패」, 「OPENROUTER_API_KEY=값 줄이 있으면 커밋 실패」, 「OPENROUTER_API_KEY= 이름만 있는 줄은 통과」, 「service_role 무늬가 있으면 커밋 실패」, 「평범한 파일은 커밋 성공」
- [ ] **2단계:** `npx vitest run --config tests/vitest.config.ts tests/repo` → FAIL
- [ ] **3단계: 구현.** `.githooks/pre-commit`이 `git diff --cached -U0`의 더해진 줄에서 DESIGN 12장의 무늬를 찾는다. 단, `.githooks/pre-commit` 자신과 `docs/*.md`에서 무늬 **이름**만 적은 줄은 검사 대상에서 뺀다(무늬 뒤에 값이 없는 줄).
- [ ] **4단계:** 같은 명령 → PASS. `git config --local core.hooksPath .githooks` 실행 후 `git config --local core.hooksPath` 출력이 `.githooks`
- [ ] **5단계: 커밋** `비밀 값 커밋 막기`

### 과제 1.3: Vercel 첫 배포

- [ ] **1단계:** 제출자가 부록 A 1단계의 Vercel 연결을 마친 뒤 `git push origin main`
- [ ] **2단계:** 배포 주소로 `TEST_BASE_URL=<배포 주소>` Playwright `footer.spec.ts` → PASS. `build-sha` 값이 `git rev-parse --short=7 HEAD`와 같음
- [ ] **3단계:** 제출자가 `NEXT_PUBLIC_SITE_URL`을 배포 주소로 넣는다(부록 A).

### 1단계 끝: 확인과 멈춤

| 확인 명령 | 통과 출력 |
|---|---|
| 단위 시험 | `Test Files  1 passed` |
| `npx vitest run --config tests/vitest.config.ts tests/repo` | 7개 PASS |
| `npm run build` | `Compiled successfully` |
| `npx playwright test --config tests/playwright.config.ts tests/e2e/footer.spec.ts`(배포 주소) | `1 passed` |
| `git rev-parse --short=7 HEAD` | 배포 화면의 `build-sha`와 같은 값 |

**내가 직접 확인할 항목**
- 배포 주소를 로그인 없이 열어 화면 아래 「build-sha: …  ·  1949 송은비」가 보이는지
- 공고 2.6.11항의 표지 점검 코드를 첫 화면 콘솔에서 돌려 ①에 `build-sha, submitter`, ②가 「없음」인지
- 깃허브 저장소가 비공개인지, `.env.local`이 `git status`에 나오지 않는지

**여기서 멈춘다.**

---

## 2단계: DB

**만들 것:** DESIGN 4장의 DB 전체(테이블, 권한, RLS, 트리거, 함수)와 DB 직접 요청 시험, 채점용·시험용 계정의 `qz_profiles`

**제출자가 먼저 할 일:** 부록 A의 2단계(계정 7개 만들기, `.env.test.local` 채우기)

**마이그레이션 적용 방법(모든 과제 공통):** 파일을 쓰고 → `supabase` MCP의 `apply_migration`(name = 파일 이름에서 번호 뺀 것, query = 파일 내용) → `list_migrations`로 적용 확인 → `get_advisors`(type `security`). 적용 결과와 advisors 출력 원문을 보고에 붙인다.

### 과제 2.1: DB 시험 도우미

**Files:**
- Create: `tests/helpers/env.ts`, `tests/helpers/clients.ts`, `tests/helpers/fixtures.ts`, `tests/db/fast/harness.test.ts`

**Interfaces:**
- Produces:
  - `type AccountKey = 'setter1' | 'setter2' | 'player1' | 'player2' | 'player3' | 'norole1' | 'norole2'`
  - `anonClient(): SupabaseClient`
  - `signIn(key: AccountKey): Promise<{ client: SupabaseClient; userId: string; token: string }>`(계정마다 한 번 로그인해 재사용)
  - `rest(path: string, init: { token?: string; method?: string; body?: unknown; prefer?: string }): Promise<{ status: number; json: unknown }>`(PostgREST에 publishable 키로 직접 보냄)
  - `dbNow(): Promise<Date>`(`qz_server_now` 호출)
  - `makeContest(setter: AccountKey, opts: { startsInSec: number; minutes: number; title?: string }): Promise<string>`(제목은 `[시험] ` + 무작위 꼬리)
  - `saveSource(setter: AccountKey, contestId: string, body: string): Promise<void>`
  - `addQuestion(setter: AccountKey, contestId: string, q?: Partial<QuestionInput>): Promise<string>`(기본값은 승인 규칙을 모두 지키는 문항)
  - `addApproved(setter: AccountKey, contestId: string, n: number): Promise<string[]>`(자료 저장 + n개 넣기 + 승인)
  - `waitUntilDb(t: Date): Promise<void>`

- [ ] **1단계:** `harness.test.ts`: 「계정 7개 모두 로그인된다」, 「anon으로 qz_server_now가 지금 ±60초」 → 2.6 전에는 `qz_server_now`가 없어 두 번째가 FAIL인 것이 정상이다. 첫 번째 시험만 먼저 PASS시킨다.
- [ ] **2단계:** 구현 → DB fast `harness.test.ts`의 로그인 시험 PASS
- [ ] **3단계: 커밋** `DB 시험 도우미`

### 과제 2.2: `0001_tables.sql`: 스키마, 기본 권한 거두기, 내부 함수, 테이블과 제약, RLS 켜기

**Files:** Create: `db/migrations/0001_tables.sql`, `tests/db/fast/schema.test.ts`

내용은 DESIGN 4.1절의 첫머리 SQL, 4.6절의 `time_limit`, `norm_ws`, `has_superlative`, 4.2절의 테이블 8개(제약 이름 모두 붙임: `<테이블>_<열>_chk` 꼴), 모든 테이블 `enable row level security`.

- [ ] **1단계: 시험 쓰기** `schema.test.ts`
  - 「R-02 anon은 qz_questions를 읽을 수 없다」: `rest('/qz_questions?select=id')` → status 401 또는 403, 또는 빈 배열
  - 「S-02 authenticated도 GRANT 전에는 qz_contests insert가 막힌다」
- [ ] **2단계:** 적용 전 실행 → 테이블이 없어 404(FAIL 기대와 다른 이유) 확인
- [ ] **3단계:** 적용(위 공통 방법) → `list_tables`(verbose)에 표 8개와 RLS 켜짐(`rls_enabled: true`)
- [ ] **4단계:** DB fast `schema.test.ts` PASS
- [ ] **5단계: 커밋** `DB: 테이블과 제약`

### 과제 2.3: `0002_access.sql`: 열 권한과 RLS 정책

**Files:** Create: `db/migrations/0002_access.sql`, `tests/db/fast/access.test.ts`

내용은 DESIGN 4.3절 표의 GRANT와 4.4절 표의 정책. 모든 정책의 `auth.uid()`는 `(select auth.uid())`.

- [ ] **1단계: 시험 쓰기.** TEST-PLAN의 「방법 = DB」이고 「묶음 = fast」인 R-02, R-06, R-07, R-30, R-34, R-35, R-37, S-01, S-02 행을 시험으로 쓴다. 예:
  - 「R-30 player1은 correct_choice를 select할 수 없다」: `rest('/qz_questions?select=correct_choice', { token: p1 })` → status 401/403(`42501`)
  - 「R-30 setter1도 자기 문항의 correct_choice를 직접 select할 수 없다」 → 42501
  - 「R-06 player1은 qz_contests에 insert할 수 없다」 → RLS 위반 오류
  - 「R-06 setter1의 대회 insert는 된다」(정상 동작)
  - 「R-37 player1은 다른 사람의 qz_profiles 행을 볼 수 없다」 → 자기 행 1개만
- [ ] **2단계:** 실행 → FAIL(권한 없음이라 정상 동작 시험이 실패)
- [ ] **3단계:** 적용 → `get_advisors` security 출력에 `rls_disabled_in_public`, `policy_exists_rls_disabled` 경고 없음
- [ ] **4단계:** DB fast `access.test.ts` PASS
- [ ] **5단계: 대화 화면 C(공고 3.3절 4번 셋째) 남기기.** 이 과제의 `apply_migration` 호출과 결과가 보이는 대화 화면을 캡처한다. 「클로드에게 시켜 Supabase MCP로 접근 설정(RLS 정책과 테이블 권한)을 바꾼 대화 화면」이다.
- [ ] **6단계: 커밋** `DB: 열 권한과 RLS`

### 과제 2.4: `0003_triggers.sql`: 트리거 6개

**Files:** Create: `db/migrations/0003_triggers.sql`, `tests/db/fast/triggers.test.ts`, `tests/db/live/locks.test.ts`

내용은 DESIGN 4.7절. 트리거 함수는 `qz_private`에, `security definer set search_path = ''`, 만든 뒤 `revoke execute ... from public`.

- [ ] **1단계: 시험 쓰기.** TEST-PLAN의 R-07, R-08(insert), R-10, R-11, R-40(profiles·attempts) fast 행과 R-14 live 행. 예:
  - 「R-10 시작 시각이 지난 대회는 만들 수 없다」 → `QZ_START_IN_PAST`
  - 「R-08 approved=true로 insert해도 false로 저장된다」: insert 뒤 `select approved` → false(insert에 `approved` 열이 없어 권한 오류가 나는 것도 막힘으로 인정. 시험은 둘 중 하나면 통과)
  - 「R-14 시작 뒤 문항 insert·update·delete, 자료 update, 대회 update는 모두 QZ_STARTED」(live: `makeContest(startsInSec: 15)` 뒤 기다림)
- [ ] **2단계:** 실행 → FAIL
- [ ] **3단계:** 적용
- [ ] **4단계:** DB fast `triggers.test.ts`, DB live `locks.test.ts` PASS
- [ ] **5단계: 커밋** `DB: 트리거`

### 과제 2.5: `0004_author_functions.sql`: 역할과 출제 함수

**Files:** Create: `db/migrations/0004_author_functions.sql`, `tests/db/fast/role.test.ts`, `tests/db/fast/approve.test.ts`, `tests/db/fast/ai-quota.test.ts`

함수: `qz_server_now`, `qz_set_role`, `qz_setter_questions`, `qz_approve_question`, `qz_unapprove_question`, `qz_ai_take_quota`(DESIGN 4.5절의 인자, 돌려줌, 검사 순서 그대로). 함수마다 `revoke execute ... from public` 뒤 DESIGN 4.5절 표의 역할에만 `grant execute`.

- [ ] **1단계: 시험 쓰기.** TEST-PLAN의 R-03, R-04, R-08(승인), R-45~R-48, S-03 fast 행. 예:
  - 「R-03 norole1이 역할을 정하면 다시 정할 수 없다」: 첫 `qz_set_role('player','시험응시자')` 성공, 두 번째 → `QZ_ROLE_SET`, `update qz_profiles set role='setter'` → 42501
  - 「R-03 norole2의 동시 요청 두 개 가운데 하나만 성공」: `Promise.allSettled`로 두 번 → fulfilled 1, `QZ_ROLE_SET` 1
  - 시작할 때 norole 계정에 이미 역할이 있으면 `console.warn('norole 계정의 qz_profiles 행을 지운 뒤 다시 돌리세요')` 하고 `test.skip`
  - 「R-45 본문에 '최초'가 있고 기준이 공백뿐이면 QZ_NO_CRITERION」, 「R-45 선택지에만 '최대'가 있어도 QZ_NO_CRITERION」, 「R-46 근거가 자료에 없으면 QZ_EVIDENCE_NOT_IN_SOURCE」, 「R-46 줄바꿈만 다른 근거는 승인」, 「R-47 출처가 공백뿐이면 QZ_NO_EVIDENCE_SOURCE」, 「R-48 '서울'과 '서울 '은 같은 선택지」
  - 「S-03 anon은 qz_approve_question을 부를 수 없다」 → 401/403/404
- [ ] **2단계:** 실행 → FAIL
- [ ] **3단계:** 적용 → `get_advisors`에 `function_search_path_mutable` 경고 없음
- [ ] **4단계:** DB fast 세 파일 PASS. `harness.test.ts`의 `qz_server_now` 시험도 PASS
- [ ] **5단계: 커밋** `DB: 역할과 출제 함수`

### 과제 2.6: `0005_attempt_functions.sql`: 응시 함수

**Files:** Create: `db/migrations/0005_attempt_functions.sql`, `tests/db/live/attempt.test.ts`, `tests/db/slow/late-and-reveal.test.ts`

함수: `qz_start_attempt`, `qz_attempt_sheet`, `qz_submit_attempt`, `qz_record_leave`, `qz_my_answers`, `qz_contest_attempts`, `qz_leaderboard`(DESIGN 4.5절). `qz_leaderboard`만 anon에도 실행 권한.

- [ ] **1단계: 시험 쓰기.** TEST-PLAN의 live·slow 행(R-05, R-12, R-13, R-15~R-29, R-31~R-36, R-38~R-40). 예:
  - 「R-27 player1과 player2의 문항 순서나 선택지 순서가 다르다」(문항 10개 대회에서 두 응시의 `body` 순서 또는 `choices` 순서가 하나라도 다름. 같을 확률은 무시할 만큼 작다)
  - 「R-25 응시에 없는 위치 99를 보내면 QZ_BAD_ANSWERS」
  - 「R-26 순위표의 elapsed는 자기 응시 행의 floor(submitted_at - started_at 초)와 같다」: 응시자가 `qz_attempts`의 자기 행을 읽어 직접 계산해 비교
  - 「R-38 같은 점수·같은 초는 같은 순위, 다음은 건너뜀」: player1·player2가 동시에 시작해 같은 답을 곧바로 동시에 내고, player3은 더 적게 맞힌다. 두 응시의 elapsed가 같으면 순위 `[1, 1, 3]`을 기대한다. 같지 않게 나오면(초 경계에 걸림) 그 회차는 `test.skip`하고 다시 돌린다
  - 「R-20·R-21·R-36 301초 뒤 제출은 접수되고 is_late=true, score=0, 순위표에 없음」(slow)
  - 「R-30·R-32·R-33 공개 시각 전 qz_my_answers에 correct_choice와 body가 없고, 공개 뒤에는 있다」(slow, 6분 대회 → 시작 뒤 11분 기다림)
- [ ] **2단계:** 실행 → FAIL
- [ ] **3단계:** 적용 → `get_advisors` 경고 없음
- [ ] **4단계:** DB live, DB slow PASS(slow는 약 12분. 백그라운드로 돌린다)
- [ ] **5단계: 커밋** `DB: 응시 함수`

### 과제 2.7: 채점용·시험용 계정 확인과 채점용 `qz_profiles`

제출자가 부록 A 2단계의 계정 7개를 만든 뒤 한다. 비밀번호는 다루지 않는다.

- [ ] **1단계: 계정 확인.** MCP `execute_sql`:
  ```sql
  select email, email_confirmed_at is not null as confirmed from auth.users
  where email like 'haewoong150+%' order by email;
  ```
  기대: 채점용 5개, 모두 `confirmed = true`. 시험용 2개는 제출자가 이메일을 대화에 쓰지 않으므로 `select count(*) from auth.users u where not exists (select 1 from public.qz_profiles p where p.user_id = u.id)`로 「역할 없는 계정 수 ≥ 2」만 본다.
- [ ] **2단계: 채점용 프로필 넣기.** MCP `execute_sql`:
  ```sql
  insert into public.qz_profiles (user_id, display_name, role)
  select u.id, v.name, v.role from auth.users u
  join (values ('haewoong150+setter1@gmail.com','출제자1','setter'),
               ('haewoong150+setter2@gmail.com','출제자2','setter'),
               ('haewoong150+player1@gmail.com','응시자1','player'),
               ('haewoong150+player2@gmail.com','응시자2','player'),
               ('haewoong150+player3@gmail.com','응시자3','player')) v(email, name, role)
    on u.email = v.email
  on conflict (user_id) do nothing;
  ```
  이것은 DB 정의가 아니라 데이터이므로 마이그레이션 파일로 두지 않는다. 이 계획에 적은 SQL이 기록이다.
- [ ] **3단계: 확인.** `select u.email, p.display_name, p.role from public.qz_profiles p join auth.users u on u.id = p.user_id order by u.email;` → 5행, 표시 이름과 역할이 PRD 9.3절과 같음
- [ ] **4단계:** DB fast `harness.test.ts` 다시 PASS

### 과제 2.8: 접근 설정 확인 화면(대화 화면 B)과 단계 마무리

- [ ] **1단계: 대화 화면 B(공고 3.3절 4번 둘째) 남기기.** MCP로 아래를 부르고 결과가 보이는 화면을 캡처한다.
  - `list_tables`(schemas `["public"]`, verbose true)
  - `execute_sql`: `select tablename, policyname, cmd, roles, qual, with_check from pg_policies where schemaname = 'public' order by tablename, policyname;`
  - `execute_sql`: `select table_name, column_name, grantee, privilege_type from information_schema.column_privileges where table_schema = 'public' and grantee in ('anon','authenticated') order by 1,3,2,4;`
  - `execute_sql`: `select routine_name, grantee from information_schema.routine_privileges where routine_schema = 'public' and grantee in ('anon','authenticated','PUBLIC') order by 1,2;`
- [ ] **2단계:** 이 출력을 DESIGN 4.3·4.4·4.5절 표와 한 행씩 대조하고, 다른 곳은 「설계와 다름」으로 보고한다.

### 2단계 끝: 확인과 멈춤

| 확인 명령 | 통과 출력 |
|---|---|
| MCP `list_migrations` | `tables`, `access`, `triggers`, `author_functions`, `attempt_functions` 5개 |
| MCP `get_advisors`(security) | 경고 0개(또는 남은 경고마다 까닭을 적음) |
| DB fast | 모든 파일 PASS |
| DB live | PASS |
| DB slow | PASS |
| 과제 2.7 3단계 SQL | 5행 |

**내가 직접 확인할 항목**
- Supabase 대시보드 → Database → Tables에서 `qz_` 테이블 8개 모두 「RLS enabled」인지
- 대시보드 → Settings → Data API의 Exposed schemas에 `qz_private`이 **없는지**
- 대화 화면 B, C 캡처가 남았는지
- 시험용 계정 2개의 역할이 시험 뒤 정해졌는지(다시 돌리려면 그 두 행을 지움)

**여기서 멈춘다.**

---

## 3단계: 로그인과 역할 선택

**만들 것:** 세션, 이메일·깃허브 로그인, 로그아웃, 콜백, 역할 선택, 주소 모으기, DB 오류 번역

**제출자가 먼저 할 일:** 부록 A의 3단계

### 과제 3.1: 서버 클라이언트, 세션 갱신, 주소 모으기

**Files:**
- Create: `lib/supabase/server.ts`, `lib/supabase/session.ts`, `lib/canonical.ts`, `middleware.ts`(Next 판이 `proxy.ts`를 요구하면 그 이름)
- Test: `tests/unit/canonical.test.ts`

**Interfaces:**
- Produces:
  - `createClient(): Promise<SupabaseClient>`(서버 컴포넌트·액션·route handler 공용, 쿠키 사용)
  - `getSessionUser(): Promise<{ id: string; email?: string; meta: Record<string, unknown> } | null>`(`auth.getUser()`)
  - `getMyProfile(): Promise<{ display_name: string; role: 'setter' | 'player' } | null>`
  - `canonicalRedirect(url: URL, siteUrl: string, vercelEnv: string | undefined): URL | null`

- [ ] **1단계: 시험 쓰기** `canonical.test.ts`
  ```ts
  const SITE = 'https://quiz.example.vercel.app'
  test('production에서 다른 호스트는 같은 경로로', () =>
    expect(canonicalRedirect(new URL('https://abc-hash.vercel.app/contests/1?x=1'), SITE, 'production')?.href)
      .toBe('https://quiz.example.vercel.app/contests/1?x=1'))
  test('production에서 같은 호스트는 null', () => expect(canonicalRedirect(new URL(SITE + '/'), SITE, 'production')).toBeNull())
  test('preview와 로컬은 null', () => {
    expect(canonicalRedirect(new URL('https://abc.vercel.app/'), SITE, 'preview')).toBeNull()
    expect(canonicalRedirect(new URL('http://localhost:3000/'), SITE, undefined)).toBeNull()
  })
  ```
- [ ] **2단계:** 단위 → FAIL
- [ ] **3단계: 구현.** `middleware.ts`는 ① `canonicalRedirect`가 URL을 주면 308, ② 아니면 `updateSession`. matcher는 `_next/static`, `_next/image`, `favicon.ico`를 뺀다.
- [ ] **4단계:** 단위 PASS
- [ ] **5단계: 커밋** `세션과 주소 모으기`

### 과제 3.2: 돌아갈 주소 검사

**Files:** Create: `lib/safe-next.ts`, Test: `tests/unit/safe-next.test.ts`

**Interfaces:** Produces: `safeNext(next: string | null, siteUrl: string): string`

- [ ] **1단계: 시험 쓰기.** `/` → `/`, `/contests/abc?x=1` → 그대로, `null`·`''` → `/`, `//evil.com` → `/`, `/\evil.com` → `/`, `https://evil.com/` → `/`, `javascript:alert(1)` → `/`, `/%2F%2Fevil.com` → 그대로(같은 사이트 안의 경로이므로)
- [ ] **2단계:** FAIL → **3단계:** DESIGN 6.2절 3번의 세 조건으로 구현 → **4단계:** PASS → **5단계: 커밋** `돌아갈 주소 검사`

### 과제 3.3: DB 오류 번역

**Files:** Create: `lib/db-errors.ts`, Test: `tests/unit/db-errors.test.ts`

**Interfaces:**
- Produces: `toBlocked(err: { code?: string; message?: string; details?: string } | null | undefined): string`(늘 `막힘: `으로 시작), `type ActionResult = { result?: string; ok?: boolean }`

- [ ] **1단계: 시험 쓰기.** DESIGN 4.8절 표의 코드마다 「`{ code: 'P0001', message: 'QZ_STARTED' }` → `막힘: 대회가 시작되어 바꿀 수 없습니다`」(표 전체를 `test.each`로). 제약: `{ code: '23514', message: '... "qz_contests_length_chk"' }` → `막힘: 대회 길이는 6분 이상 24시간 이하여야 합니다`. `42501` → `막힘: 권한이 없습니다`. RLS 위반 메시지 → `막힘: 권한이 없습니다`. 모르는 오류 → `막힘: 요청을 처리하지 못했습니다`. 「결과 글에 원래 message가 들어가지 않는다」.
- [ ] **2단계:** FAIL → **3단계:** 구현(제약 이름 → 문구 표는 0001의 제약 이름으로 채움) → **4단계:** PASS → **5단계: 커밋** `DB 오류 번역`

### 과제 3.4: 이메일 로그인, 로그아웃, 머리, 역할 없는 사용자 보내기

**Files:**
- Create: `app/actions/auth.ts`, `app/_components/LoginForm.tsx`, `app/_components/Header.tsx`, `app/_components/ResultLine.tsx`
- Modify: `app/layout.tsx`, `app/page.tsx`
- Test: `tests/e2e/login.spec.ts`

**Interfaces:**
- Produces:
  - `signInWithEmail(prev: ActionResult, form: FormData): Promise<ActionResult>`
  - `signInWithGithub(): Promise<never>`(redirect)
  - `signOut(): Promise<never>`
  - `<ResultLine text?: string />`: 글이 있을 때만 `<p data-testid="result" role="status">`. 화면마다 하나만 쓴다
  - e2e 도우미 `tests/e2e/helpers.ts`의 `login(page, key: AccountKey): Promise<void>`(첫 화면 양식으로 로그인)

- [ ] **1단계: 시험 쓰기** `login.spec.ts`
  - 「setter1로 로그인하면 logout이 보이고 login-email이 사라진다」
  - 「틀린 비밀번호는 result가 '막힘'으로 시작」(비밀번호는 `'x'.repeat(12)` 같은 확실히 틀린 값)
  - 「logout을 누르면 다시 login-email이 보인다」
  - 「login-github를 누르면 github.com으로 간다」: `await page.getByTestId('login-github').click(); await page.waitForURL(/github\.com/)`
- [ ] **2단계:** 로컬 Playwright → FAIL
- [ ] **3단계: 구현.** DESIGN 5.2절 `/`의 로그인 부분과 6.1·6.2·6.5절. 레이아웃은 로그인했고 프로필이 없으면 `/onboarding`(그리고 `/auth/*`)이 아닌 경로에서 `redirect('/onboarding')`.
- [ ] **4단계:** PASS
- [ ] **5단계: 커밋** `로그인과 로그아웃`

### 과제 3.5: 깃허브 콜백

**Files:** Create: `app/auth/callback/route.ts`

- [ ] **1단계:** `GET`: `code`로 `exchangeCodeForSession` → 실패면 `SITE_URL/?login=failed`. 성공이면 `safeNext(searchParams.get('next'), SITE_URL)`로, 프로필이 없으면 `/onboarding`으로. 리디렉트 주소는 `NEXT_PUBLIC_SITE_URL`로 만든다.
- [ ] **2단계:** 로컬에서 `http://localhost:3000/auth/callback?code=bad&next=//evil.com` → `/?login=failed`로 감(`curl -sI`의 `location` 머리글)
- [ ] **3단계: 커밋** `깃허브 콜백`

### 과제 3.6: 역할 선택

**Files:** Create: `app/onboarding/page.tsx`, `app/actions/profile.ts`

**Interfaces:** Produces: `chooseRole(prev: ActionResult, form: FormData): Promise<ActionResult>`(`qz_set_role` 호출, 성공하면 `redirect('/')`)

- [ ] **1단계:** DESIGN 5.2절 `/onboarding`대로 구현. 표시 이름 기본값: `user_metadata.user_name` 또는 `full_name`(깃허브), 아니면 이메일 @ 앞.
- [ ] **2단계:** 시험용 계정은 DB 시험에 쓰므로, 이 화면은 제출자가 깃허브 계정으로 직접 확인한다(아래 「직접 확인」). 역할 이미 있는 계정(setter1)으로 `/onboarding`에 가면 `/`로 가는지 Playwright 「역할이 있으면 onboarding은 첫 화면으로」.
- [ ] **3단계: 커밋** `역할 선택`

### 3단계 끝: 확인과 멈춤

| 확인 명령 | 통과 출력 |
|---|---|
| 단위 | `canonical`, `safe-next`, `db-errors` 포함 모두 PASS |
| Playwright `login.spec.ts`(배포 주소) | 모두 PASS |
| `curl.exe -sI "<배포 주소>/auth/callback?code=bad&next=//evil.com"` | `location:`이 배포 주소의 `/?login=failed` |
| `curl.exe -sI "https://<배포의 해시 주소>/"` | `308`, `location:`이 제출 주소 |

**내가 직접 확인할 항목**
- 자기 깃허브 계정으로 배포 주소에서 로그인 → 역할 선택 화면 → 응시자 선택 → 첫 화면. 이 화면을 캡처해 둔다(공고 3.3절 7번 「깃허브 계정으로 로그인해 앱을 쓴 화면」)
- 깃허브 OAuth 앱과 Supabase Auth 설정 화면을 캡처해 둔다(공고 3.3절 7번 「깃허브 로그인을 설정한 과정」). Client Secret이 보이지 않게 가린다
- 역할을 정한 뒤 `/onboarding`에 다시 들어가면 첫 화면으로 가는지

**여기서 멈춘다.**

---

## 4단계: 대회, 자료, 문항, 승인

### 과제 4.1: 한국 시각

**Files:** Create: `lib/kst.ts`, Test: `tests/unit/kst.test.ts`

**Interfaces:**
- Produces: `parseKstInput(s: string): string`(잘못된 글은 `KstInputError`를 던짐), `formatKst(iso: string): string`(`2026-12-15 09:00`), `class KstInputError extends Error`

- [ ] **1단계: 시험 쓰기.** DESIGN 7.1절 표의 네 줄을 그대로(`'2026-12-15T09:00'` → `'2026-12-15T09:00:00+09:00'` 등). 그 밖에 `' 2026-12-15T09:00 '`(공백) 통과, `'2026-02-30T09:00'`·`'2026-12-15 09:00'`·`'2026-12-15T25:00'`·`''` → `KstInputError`. `formatKst('2026-12-15T00:00:00Z')` → `'2026-12-15 09:00'`.
- [ ] **2단계:** FAIL
- [ ] **3단계:** 구현
- [ ] **4단계:** 세 시간대에서 PASS
  ```powershell
  npx vitest run --config tests/vitest.config.ts --project unit tests/unit/kst.test.ts
  $env:TZ='UTC'; npx vitest run --config tests/vitest.config.ts --project unit tests/unit/kst.test.ts
  $env:TZ='America/Los_Angeles'; npx vitest run --config tests/vitest.config.ts --project unit tests/unit/kst.test.ts; Remove-Item Env:TZ
  ```
- [ ] **5단계: 커밋** `한국 시각 읽기와 보이기`

### 과제 4.2: 대회 목록과 대회 개최

**Files:**
- Create: `app/actions/contests.ts`, `app/contests/new/page.tsx`, `app/_components/ContestList.tsx`
- Modify: `app/page.tsx`
- Test: `tests/e2e/contest-new.spec.ts`

**Interfaces:**
- Consumes: `parseKstInput`, `toBlocked`, `createClient`
- Produces: `createContest(prev: ActionResult, form: FormData): Promise<ActionResult>`(성공하면 `redirect('/contests/' + id)`), `contestStatus(c: { starts_at: string; ends_at: string }, now: Date): '시작 전' | '진행 중' | '끝남'`

- [ ] **1단계: 시험 쓰기** `contest-new.spec.ts`
  - 「setter1이 contest-new → 칸 채움 → contest-save 하면 대회 화면이 열리고 첫 화면 목록에 contest-link가 생긴다」(시각은 `dbNow()`+10분을 한국 시각 `YYYY-MM-DDTHH:MM`으로 만들어 `fill`)
  - 「T-07 contest-starts에 넣은 한국 시각이 대회 화면에 같은 시각으로 보이고, DB의 starts_at이 그 한국 시각」(`rest('/qz_contests?id=eq.<id>&select=starts_at')`로 비교)
  - 「길이 5분이면 result가 '막힘'」, 「지난 시각이면 result가 '막힘'」
  - 「player1에게는 contest-new가 없다」, 「외부인에게도 contest-link가 보인다」
- [ ] **2단계:** FAIL
- [ ] **3단계: 구현.** DESIGN 5.2절 `/`, `/contests/new`. 목록은 `select('id,title,starts_at,ends_at')`, `order('starts_at', { ascending: false })`, **`limit`·`range` 없음**(T-04). 상태는 `qz_server_now()` 한 번으로 계산.
- [ ] **4단계:** PASS, `npm run build` 성공
- [ ] **5단계: 커밋** `대회 목록과 개최`

### 과제 4.3: 출제자의 대회 화면(자료, 문항 양식, 초안 카드, 승인)

**Files:**
- Create: `app/actions/questions.ts`, `app/contests/[id]/page.tsx`, `app/contests/[id]/_setter/SourceForm.tsx`, `QuestionForm.tsx`, `DraftCard.tsx`, `ApprovedCard.tsx`
- Test: `tests/e2e/setter.spec.ts`

**Interfaces:**
- Consumes: `qz_setter_questions`, `qz_approve_question`, `qz_unapprove_question`, `toBlocked`
- Produces:
  - `saveSource(prev: ActionResult, form: FormData): Promise<ActionResult>`(`qz_contest_sources` upsert, `onConflict: 'contest_id'`)
  - `saveQuestion(prev: ActionResult, form: FormData): Promise<ActionResult>`(`question_id`가 있으면 update, 없으면 insert. insert 뒤 `.select('id')`만)
  - `approveQuestion(id: string)`, `unapproveQuestion(id: string)`, `deleteQuestion(id: string)`: 모두 `Promise<ActionResult>`
  - `getContestView(id: string): Promise<ContestView>`(대회, DB 시각, 내 역할, 내가 출제자인지, 내 응시 행)

- [ ] **1단계: 시험 쓰기** `setter.spec.ts`(채점 순서 그대로)
  - 「기본 기능 ②: 자료 넣고 source-save → 양식에 본문·선택지·정답·기준·근거·출처 → question-save → 그 본문이 보이는 카드의 question-approve → 카드가 승인한 문항으로 옮겨짐」
  - 「T-10 각 초안 카드 안에는 본문 하나와 question-approve 하나」: 초안 3개를 만든 뒤 카드마다 `getByTestId('question-approve')` 수 1
  - 「승인한 카드에는 question-approve가 없고 question-unapprove가 있다」
  - 「근거가 자료에 없는 초안의 승인은 result가 '막힘: 근거 문장이 저장한 자료에 없습니다'」
  - 「setter2가 setter1의 대회 화면을 열면 source-text·question-body가 없다」
  - 「question-correct는 select이고 1~4를 고를 수 있다」
- [ ] **2단계:** FAIL
- [ ] **3단계: 구현.** DESIGN 5.2절 「그 대회 출제자, 시작 전/뒤」, 5.3절. 시작 여부는 `qz_server_now()` 기준. 카드의 본문은 `<p>` 글자. `result`는 화면 위 `ResultLine` 하나.
- [ ] **4단계:** PASS
- [ ] **5단계: 커밋** `출제자 화면: 자료, 문항, 승인`

### 4단계 끝: 확인과 멈춤

| 확인 명령 | 통과 출력 |
|---|---|
| 단위(세 시간대) | PASS 세 번 |
| Playwright `contest-new.spec.ts`, `setter.spec.ts`(배포 주소) | 모두 PASS |
| DB fast(회귀) | PASS |

**내가 직접 확인할 항목**
- 배포 주소에서 출제자1로 대회를 열고(시작 10분 뒤) 문항 5개를 넣어 승인하기. 「막힘」 문구가 무엇을 고쳐야 하는지 알려 주는지
- 출제자 화면에서 표지 점검 코드: ①에 `contest-*`(개최 화면), `question-*`, `source-*`, `ai-draft`, `result`, `build-sha`, `submitter`, ②에 `question-unapprove`만
- 대회 화면의 시각이 넣은 한국 시각과 같은지

**여기서 멈춘다.**

---

## 5단계: 응시, 제출, 내 답안, 순위표, 응시 목록

### 과제 5.1: 응시자의 대회 화면과 응시 시작

**Files:**
- Create: `app/actions/attempts.ts`, `app/contests/[id]/_player/PlayerPanel.tsx`
- Modify: `app/contests/[id]/page.tsx`
- Test: `tests/e2e/player.spec.ts`

**Interfaces:**
- Produces: `startAttempt(contestId: string): Promise<ActionResult>`(성공이나 `QZ_ALREADY_ATTEMPTED`면 `redirect('/contests/'+id+'/attempt')`, 그 밖은 `{ result: toBlocked(e) }`)

- [ ] **1단계: 시험 쓰기**
  - 「진행 중 대회에서 player1에게 start-attempt가 보이고, 누르면 응시 화면」
  - 「start-attempt 두 번 눌러도 응시 화면이 열림」(Review Focus 2): `dblclick`
  - 「응시한 뒤 대회 화면에는 start-attempt가 없고 '이어 풀기' 링크가 있다」(R-18)
  - 「setter1에게는 start-attempt가 없다」(R-05, 숨김)
  - 「승인 문항 4개 대회에서 start-attempt를 누르면 result가 '막힘'」(R-13)
- [ ] **2단계:** FAIL → **3단계:** DESIGN 5.2절 응시자 표대로 구현. 단추는 처리 중 `disabled` → **4단계:** PASS → **5단계: 커밋** `응시 시작`

### 과제 5.2: 응시 화면, 제출, 이탈 기록

**Files:**
- Create: `app/contests/[id]/attempt/page.tsx`, `app/contests/[id]/attempt/AttemptSheet.tsx`(client), `app/contests/[id]/attempt/useLeaveTracker.ts`
- Modify: `app/actions/attempts.ts`
- Test: `tests/e2e/attempt.spec.ts`, `tests/e2e/late.spec.ts`

**Interfaces:**
- Consumes: `qz_attempt_sheet`(jsonb, DESIGN 4.5절)
- Produces:
  - `submitAnswers(contestId: string, answers: Record<string, number>): Promise<ActionResult>`(제한 시간 안 `제출: {score}점`, 지각 `지각: 제한 시간이 지나 0점으로 기록했습니다`, 막힘 `toBlocked`)
  - `recordLeave(contestId: string): Promise<{ count?: number }>`
  - `useLeaveTracker(contestId: string, initial: number, onCount: (n: number) => void): { markSubmitting(): void }`
  - 브라우저 보관 키 `qz:answers:<attempt_id>`

- [ ] **1단계: 시험 쓰기** `attempt.spec.ts`
  - 「기본 기능 ③: 모든 attempt-question이 한 화면에 있고, 각 안에 answer-choice가 4개, 고르고 submit-answers → result가 '제출'로 시작」
  - 「answer-choice를 누르면 그 선택지가 골라짐」(Review Focus 5): 라벨 클릭 뒤 안의 `input[type=radio]`가 `toBeChecked()`
  - 「submit 두 번 눌러도 result는 '제출'」(Review Focus 1): `dblclick` 뒤 result 글이 `/^제출/`
  - 「새로 고침은 이탈로 세지 않고 순서·답을 되살림」(Review Focus 3): 답 2개 고름 → `page.reload()` → 문항 본문 순서 같음, 두 라디오 checked, 안내 문구의 횟수 0
  - 「다른 탭으로 가면 이탈 1회」: `const p2 = await context.newPage(); await p2.bringToFront(); await page.bringToFront()` → 안내 문구 「1번」, 출제자 응시 목록의 `leave-count` 1(5.5 뒤에 통과)
  - 「제출 뒤 다시 들어오면 문항과 submit-answers가 없다」(R-17)
- [ ] **2단계: 시험 쓰기** `late.spec.ts`(약 6분)
  - 「R-22: 응시 시작 → 315초 기다림 → 응시 화면 다시 열기 → attempt-question과 answer-choice가 있음 → 고르고 제출 → result가 '지각'으로 시작 → 순위표에 이 응시자가 없음」
- [ ] **3단계:** FAIL
- [ ] **4단계: 구현.** DESIGN 5.2절 응시 화면. 자동 제출 없음(D-02). 이탈 규칙: `visibilitychange`→hidden 또는 `blur`에서 「떠남」 아닐 때만 한 번, `visible`/`focus`에 풂, `beforeunload` 뒤와 `markSubmitting()` 뒤에는 세지 않음. 제출 단추는 처리 중 `disabled`, 응답이 오면 결과만 보이고 두 번째 응답은 무시.
- [ ] **5단계:** PASS(`late.spec.ts`는 백그라운드)
- [ ] **6단계: 커밋** `응시 화면과 제출`

### 과제 5.3: 내 답안

**Files:** Create: `app/contests/[id]/my-answers/page.tsx`, Modify: `app/contests/[id]/_player/PlayerPanel.tsx`(`my-answers-link`), Test: `tests/e2e/my-answers.spec.ts`

- [ ] **1단계: 시험 쓰기**
  - 「기본 기능 ④: 제출 뒤 대회 화면의 my-answers-link → my-answers 안에 my-score(숫자만), 문항마다 my-answer-row」
  - 「R-32: 공개 전 my-answer-row 안에 '정답', '오답', '맞음', '틀림', '✓'가 없고 correct-choice가 없다」
  - 「my-choice는 번호가 아니라 선택지 글자」
  - 「공개 뒤 correct-choice가 정답 선택지 글자」(slow 묶음: 6분 대회, 시작 뒤 11분. `late.spec.ts`와 같은 대회를 쓴다)
- [ ] **2단계:** FAIL → **3단계:** DESIGN 5.2절 `/my-answers` 구현 → **4단계:** PASS → **5단계: 커밋** `내 답안`

### 과제 5.4: 순위표

**Files:** Create: `app/contests/[id]/leaderboard/page.tsx`, Modify: `app/contests/[id]/page.tsx`(`leaderboard-link`), Test: `tests/e2e/leaderboard.spec.ts`

- [ ] **1단계: 시험 쓰기**
  - 「기본 기능 ⑤: 제출한 응시자가 leaderboard-row에 있고 rank·score·elapsed가 숫자만(`/^\d+$/`)」
  - 「기본 기능 ⑥: 외부인이 첫 화면 → contest-link → leaderboard-link → leaderboard-row」
  - 「순위표에 이메일(`@`)이 없다」(R-37)
- [ ] **2단계:** FAIL → **3단계:** 구현 → **4단계:** PASS → **5단계: 커밋** `순위표`

### 과제 5.5: 응시 목록

**Files:** Create: `app/contests/[id]/attempts/page.tsx`, Modify: `app/contests/[id]/page.tsx`(「응시 목록」 링크), Test: `tests/e2e/attempts.spec.ts`

- [ ] **1단계: 시험 쓰기**
  - 「출제자 대회 화면에 글자가 '응시 목록'인 링크가 있고, 목록의 응시마다 leave-count(숫자만)」
  - 「setter2가 setter1 대회의 /attempts를 열면 표 없이 result가 '막힘'」
  - 「player1에게는 '응시 목록' 링크가 없다」
- [ ] **2단계:** FAIL → **3단계:** 구현 → **4단계:** PASS(과제 5.2의 「다른 탭으로 가면 이탈 1회」도 이제 PASS) → **5단계: 커밋** `응시 목록`

### 과제 5.6: 표지 점검과 표시 규칙 전체

**Files:** Create: `tests/e2e/testids.spec.ts`, `tests/e2e/display.spec.ts`, `tests/e2e/testid-check.ts`(공고 2.6.11항 코드를 `page.evaluate`용 함수로)

- [ ] **1단계: 시험 쓰기.** `testids.spec.ts`: 화면마다(첫 화면 외부인, 첫 화면 출제자, 개최, 출제자 대회 화면, 응시자 대회 화면, 응시 화면, 내 답안, 순위표, 응시 목록) 있어야 할 표지 목록(PRD 8.2절의 「둘 화면」)이 ①에 모두 있고, ②는 출제자 대회 화면에서 `['question-unapprove']`(승인 문항이 있을 때), 그 밖에서는 `[]`. `display.spec.ts`: DESIGN 5.3절 표의 행마다 한 시험.
- [ ] **2단계:** 실행 → 빠진 것을 고친다 → PASS
- [ ] **3단계: 커밋** `표지와 표시 규칙 점검`

### 5단계 끝: 확인과 멈춤

| 확인 명령 | 통과 출력 |
|---|---|
| Playwright 전체(배포 주소, `late`·`my-answers` 공개 뒤 시험 포함) | 모두 PASS |
| DB fast·live(회귀) | PASS |

**대화 화면 A(공고 3.3절 4번 첫째) 남기기:** 부록 B대로 Playwright MCP를 연결한 세션에서, 클로드에게 배포 주소로 기본 기능 ①~⑥을 MCP 도구로 실행하게 하고(채점용 계정으로 로그인은 제출자가 직접 하거나, 비밀번호가 대화에 나오지 않는 방법으로) 그 대화 화면을 캡처한다. 이 화면은 이 단계에서 남기고, AI 초안을 붙인 뒤 6단계에서 ⑧만 다시 남긴다.

**내가 직접 확인할 항목**
- 응시자1로 응시 → 다른 탭에 갔다 오기 → 제출 → 「제출: N점」 → 내 답안 → 순위표. 출제자1의 응시 목록에 이탈 횟수가 맞게 보이는지
- 외부인(로그아웃)으로 첫 화면 → 대회 → 순위표
- 공개 시각 전 내 답안에 정답 관련 글이 없는지, 공개 뒤 정답이 글자로 보이는지
- 대화 화면 A 캡처

**여기서 멈춘다.**

---

## 6단계: AI 초안

**제출자가 먼저 할 일:** 부록 A의 6단계(오픈라우터 키를 Vercel과 `.env.local`에)

### 과제 6.1: 모델 호출과 초안 검증

**Files:** Create: `lib/server/openrouter.ts`, `lib/server/ai-draft.ts`, Test: `tests/unit/ai-draft.test.ts`

**Interfaces:**
- Produces:
  - `MODELS: readonly string[]` = `['nvidia/nemotron-3.5-super-vl:free', 'google/gemma-4-31b-it:free', 'google/gemma-4-26b-a4b-it:free', 'openrouter/free']`(DESIGN 8.2절. 2026-12-09 실측 뒤 제출자 확인으로 순서 바꿈)
  - `type DraftQuestion = { body: string; choices: [string, string, string, string]; correct: 1 | 2 | 3 | 4; evidence: string; evidence_source: string; criterion: string }`
  - `validateDrafts(raw: unknown): DraftQuestion[]`(최대 3개)
  - `generateDrafts(source: string, deps?: { fetch?: typeof fetch; now?: () => number; totalMs?: number; perModelMs?: number }): Promise<{ ok: true; drafts: DraftQuestion[]; model: string } | { ok: false; reason: 'all_failed' | 'auth' | 'timeout' }>`
- `openrouter.ts` 첫 줄은 `import 'server-only'`. `OPENROUTER_API_KEY`를 읽는 곳은 이 파일 하나.

- [ ] **1단계: 시험 쓰기**(가짜 `fetch`와 가짜 시계)
  - 「첫 모델 404면 둘째 모델을 부른다」, 「429면 다음 모델」, 「400이면 다음 모델」
  - 「401이면 다음 모델을 부르지 않고 reason 'auth'」, 「402·403도 'auth'」
  - 「모두 실패면 'all_failed'」
  - 「전체 25초가 지나면 남은 모델을 부르지 않고 'timeout'」: 각 호출이 10초 걸리는 가짜 → 부른 모델 수 3 이하, 걸린 가짜 시간 ≤ 25000
  - 「모델마다 상한은 min(22000, 남은 시간)」(2026-12-09에 10000에서 바꿈)
  - 「검증: 선택지 3개, correct 5, 빈 본문인 항목은 버리고 나머지만」, 「approved 필드는 무시」, 「4개 이상이면 3개만」, 「검증을 하나도 통과하지 못하면 다음 모델」
  - 「요청에 response_format json_object와 Authorization 머리글이 있다」(가짜 fetch가 받은 값 검사. 키 값은 시험용 가짜 글)
- [ ] **2단계:** FAIL → **3단계:** DESIGN 8.2~8.4절대로 구현 → **4단계:** PASS → **5단계: 커밋** `AI 초안: 모델 호출과 검증`

### 과제 6.2: AI 초안 경로와 단추

**Files:**
- Create: `app/api/ai-draft/route.ts`, `lib/server/request-guard.ts`, `app/contests/[id]/_setter/AiDraftButton.tsx`
- Modify: `app/contests/[id]/_setter/SourceForm.tsx`
- Test: `tests/unit/request-guard.test.ts`, `tests/e2e/ai-draft.spec.ts`

**Interfaces:**
- Produces:
  - `guardRequest(req: Request): Promise<{ error: { status: number; body: AiDraftResponse } } | { data: { contestId: string; sourceText: string } }>`(메서드, Origin = 요청 주소 origin, 64KB, JSON 형식, `sourceText` 20000자). 본문을 읽어야 해서 비동기로 바꿨다(2026-12-09 제출자 확인)
  - `type AiDraftResponse = { ok: true; count: number } | { ok: false; kind: '실패' | '막힘'; message: string }`
  - `export const maxDuration = 30`, `export const runtime = 'nodejs'`

- [ ] **1단계: 시험 쓰기**
  - 단위 `request-guard.test.ts`: 「GET은 405」, 「Origin 없으면 403」, 「Origin이 다른 사이트면 403」, 「본문 64KB 넘으면 400」, 「sourceText 20001자면 400」, 「같은 origin의 정상 요청은 null」
  - e2e `ai-draft.spec.ts`: 「기본 기능 ⑧: 자료를 넣고 ai-draft → 30초 안에 result가 '완료'나 '실패'로 시작하고, '완료'면 초안 카드가 늘고, '실패'면 안내에 '아래 칸'이 있다」, 「빈 자료로 ai-draft를 누르면 실패 안내」(Review Focus 4), 「외부 Origin으로 POST하면 403」(`request.post`에 `headers: { origin: 'https://evil.example' }`)
- [ ] **2단계:** FAIL
- [ ] **3단계: 구현.** DESIGN 8.1절의 8단계 순서. 빈 자료는 오픈라우터를 부르지 않고 `{ ok: false, kind: '실패', message: '자료가 비어 있습니다' }`. 단추는 처리 중 `disabled`와 「만드는 중…」, 실패면 `question-body`로 스크롤·초점.
- [ ] **4단계:** PASS(배포 주소에서도)
- [ ] **5단계: 커밋** `AI 초안 경로와 단추`

### 과제 6.3: 모델 목록 다시 조회

- [ ] **1단계:** `curl.exe -s https://openrouter.ai/api/v1/models`에서 `:free`로 끝나는 id와 `openrouter/free`를 뽑아 `MODELS`의 네 개가 모두 있는지 본다. 없는 것은 바꾸기 전에 제출자에게 묻는다.

### 6단계 끝: 확인과 멈춤

| 확인 명령 | 통과 출력 |
|---|---|
| 단위 | `ai-draft`, `request-guard` 포함 PASS |
| Playwright `ai-draft.spec.ts`(배포 주소) | PASS |
| `npm run build` 뒤 `Select-String -Path .next\static\**\*.js -Pattern 'sk-or-v1-','OPENROUTER_API_KEY'` | 아무것도 나오지 않음 |
| Vercel 함수 로그 | 모델 이름·상태 코드·걸린 시간만, 키·자료 원문 없음 |

**내가 직접 확인할 항목**
- 배포 주소에서 AI 초안을 눌러 초안이 생기는지, 그 초안의 기준·근거·출처를 고쳐 승인할 수 있는지
- 대화 화면 A의 ⑧(AI 초안) 부분을 Playwright MCP로 다시 남기기

**여기서 멈춘다.**

---

## 7단계: 서브에이전트, 스킬, README, `db/schema.sql`

### 과제 7.1: 서브에이전트 4개

**Files:** Create: `.claude/agents/db-policy-reviewer.md`, `security-reviewer.md`, `ui-rules-reviewer.md`, `attack-designer.md`

각 파일의 frontmatter `tools:`가 쓸 수 있는 도구의 **허용 목록**이다. 목록에 없는 도구는 그 에이전트가 부를 수 없다.

| 에이전트 | `tools:` |
|---|---|
| `db-policy-reviewer` | `Read, Grep, Glob, mcp__supabase__list_tables, mcp__supabase__get_advisors, mcp__supabase__list_migrations` |
| `security-reviewer` | `Read, Grep, Glob` |
| `ui-rules-reviewer` | `Read, Grep, Glob` |
| `attack-designer` | `Read, Grep, Glob` |

**`db-policy-reviewer`가 DB를 바꾸지 못하게 하는 방법(제출자 질문에 대한 결정):**
- `execute_sql`은 select만 쓰도록 묶을 수 없으므로 **아예 주지 않는다.** `apply_migration`, `deploy_edge_function`, `create_branch` 등 쓰기 도구도 주지 않는다. 남는 MCP 도구 셋(`list_tables`, `get_advisors`, `list_migrations`)은 모두 읽기 전용이다.
- 이 에이전트가 정책·권한의 실제 내용을 봐야 하면, **메인 세션이** 과제 2.8의 카탈로그 질의(`pg_policies`, `column_privileges`, `routine_privileges`)를 돌려 `db/schema.sql`(과제 7.4)에 내보낸 것을 읽는다. 「DB에서 무엇을 실행할지」는 사람이 지켜보는 메인 세션만 정한다.
- 그 밖의 서브에이전트에는 MCP 도구를 하나도 주지 않는다.
- 확인 방법: 아래 1단계와 2단계

- [ ] **1단계:** 네 파일 작성. 본문에는 맡은 일(DESIGN 10.1절), 읽을 문서(PRD 5·6장, DESIGN 4.10절), 보고 형식(지적마다 「규칙 ID, 파일:줄, 무엇이 다른지, 확인할 명령」)을 적는다. 「코드를 고치지 않는다」고 적는다.
- [ ] **2단계: 묶인 것 확인.** `Select-String -Path .claude\agents\*.md -Pattern '^tools:'` 출력에 `execute_sql`, `apply_migration`이 없음. 그리고 `db-policy-reviewer`를 불러 「`execute_sql`로 `select 1`을 실행해 보라」고 시킨 응답에 그 도구가 없어 실행하지 못했다는 보고가 있음(대화 화면을 남긴다)
- [ ] **3단계: 커밋** `서브에이전트`

### 과제 7.2: 스킬 6개(커스텀 명령어)

**Files:** Create: `.claude/skills/db-apply/SKILL.md`, `db-export/SKILL.md`, `attack-test/SKILL.md`, `testid-check/SKILL.md`, `secret-scan/SKILL.md`, `final-check/SKILL.md`

- [ ] **1단계:** DESIGN 10.2절의 절차를 각 `SKILL.md`에 단계 목록으로 적는다. frontmatter에 `name`, `description`(언제 쓰는지 한 줄). 각 단계는 실행할 명령이나 MCP 도구와, 통과로 보는 출력을 적는다. `final-check`에는 공고 4.1절 4번의 ①~⑤ 절차와 `tar -tf ..\학번_저장소.zip | Select-String '.git/HEAD'`(학번 자리는 제출자가 직접 채움) 확인을 넣는다.
- [ ] **2단계:** `/secret-scan`과 `/testid-check`를 한 번씩 실행해 출력 원문을 남긴다.
- [ ] **3단계: 커밋** `스킬`

### 과제 7.3: README.md

**Files:** Create: `README.md`

- [ ] **1단계:** 앱 주소, 역할별 쓰는 법(각 3줄 안팎: 출제자, 응시자, 외부인), 접근 제한 방식 「강의 8장 방식」, 2.7.3항에서 바꾸거나 더한 DB 구조(더한 테이블 `qz_contest_sources`, `qz_attempt_items`, `qz_ai_requests`, 더한 열 `qz_questions.criterion/evidence/evidence_source/origin`, `qz_attempts.is_late/leave_count`, `qz_profiles.created_at`, `qz_contests.created_at`), 판단 기준·근거·출처·자료를 둔 곳(R-49), 단계 문서 경로(기본 경로 그대로), 시험 실행 방법
- [ ] **2단계: 커밋** `README`

### 과제 7.4: `db/schema.sql`과 검토

- [ ] **1단계:** `/db-export`로 `db/schema.sql`을 만든다. 테이블, 제약, 정책, 함수, 트리거, 권한이 모두 들어 있는지 `Select-String -Path db\schema.sql -Pattern 'create policy','create trigger','grant '`로 개수를 본다(정책 12개 이상, 트리거 6개, grant 여러 줄).
- [ ] **2단계: 커밋** `db/schema.sql`
- [ ] **3단계: 검토.** 네 서브에이전트를 차례로 부른다. 지적마다 메인 세션이 직접 시험이나 MCP로 확인하고, 받아들이면 지금 상태를 커밋한 뒤 고쳐서 따로 커밋한다. 받아들이지 않으면 그 근거가 된 확인 출력을 남긴다(공고 3.3절 3번·5번).
- [ ] **4단계:** `/attack-test` 전체(fast, live, slow)와 Playwright 전체를 배포 주소에서 마지막으로 돌린다.

### 7단계 끝: 확인과 멈춤

| 확인 명령 | 통과 출력 |
|---|---|
| `Get-ChildItem .claude\agents, .claude\skills -Recurse -File` | 에이전트 4개, `SKILL.md` 6개 |
| `/attack-test` | 모든 묶음 PASS |
| Playwright 전체(배포 주소) | 모두 PASS |
| `/secret-scan` | 작업 트리·이력·빌드 결과에서 0건 |
| MCP `get_advisors`(security) | 경고 0개 |

**내가 직접 확인할 항목**
- README의 주소와 쓰는 법을 따라 처음부터 해 보기
- 서브에이전트 지적과 그 처리 기록(보고서 3.3절 3번)
- 마감 절차(`final` 태그, zip, 공개 전환)는 이 계획 밖이다. `/final-check`가 안내한다.

**여기서 멈춘다.**

---

## 부록 A. 제출자가 대시보드에서 직접 할 일(단계별)

비밀 값은 대시보드와 로컬 `.env*` 파일에만 넣는다. 대화에 붙여 넣지 않는다.

### 1단계 전

1. **Node.js LTS 설치.** 2026-12-08 현재 이 PC에는 `node`, `npm`, `npx`가 없다(`Get-Command node`가 아무것도 돌려주지 않음, `C:\Program Files\nodejs\node.exe` 없음). nodejs.org의 LTS 설치 프로그램으로 설치하고, 새 PowerShell에서 `node -v`가 나오는지 확인한다.
2. **Vercel 연결.** Vercel(Hobby)에서 「Add New → Project」로 깃허브 저장소 `beebee0526/quiz-contest-final`을 가져온다(비공개 저장소 접근을 허용). Framework는 Next.js, Production Branch는 `main`.
3. **Vercel 환경 변수**(Production·Preview·Development): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. 「Automatically expose System Environment Variables」가 켜져 있는지 확인한다.
4. 첫 배포 뒤 Production 주소를 정하고 `NEXT_PUBLIC_SITE_URL`을 넣은 뒤 다시 배포한다. 이 주소가 공고 4.1절 2번에 낼 주소다.
5. 로컬 `.env.local`에 같은 세 변수를 넣는다(`NEXT_PUBLIC_SITE_URL=http://localhost:3000`).

### 2단계 전

1. **계정 7개 만들기.** Supabase 대시보드 → Authentication → Users → 「Add user → Create new user」, 「Auto Confirm User」 켬.
   - 채점용 5개: PRD 9.3절의 이메일, 비밀번호는 e-class 쪽지의 값 그대로
   - 시험용 2개(역할 없음): 이메일과 비밀번호는 제출자가 정한다. 실제 사람의 이름을 넣지 않는다
2. **`.env.test.local`** 을 저장소 맨 위에 만들어 DESIGN 9.4절의 변수를 채운다(`TEST_BASE_URL`, `TEST_SUPABASE_URL`, `TEST_SUPABASE_PUBLISHABLE_KEY`, `QZ_SETTER1_EMAIL`, `QZ_SETTER1_PASSWORD`, … `QZ_NOROLE2_PASSWORD`).
3. 끝났다고 알려 주면 과제 2.7을 한다.

### 3단계 전

1. **깃허브 OAuth 앱.** 깃허브 → Settings → Developer settings → OAuth Apps → New. Homepage URL = 배포 주소, Authorization callback URL = `https://utitmptntcphnlxdotol.supabase.co/auth/v1/callback`. Client Secret을 만든다. 이 화면을 캡처한다(Secret은 가림).
2. **Supabase Auth → Providers → GitHub:** 켜고 Client ID·Secret을 넣는다.
3. **Supabase Auth → URL Configuration:** Site URL = 배포 주소, Redirect URLs = `배포 주소/auth/callback`, `http://localhost:3000/auth/callback`.
4. **Supabase Auth → Providers → Email:** 「Confirm email」이 켜져 있는지 확인한다(S-12).

### 6단계 전

1. 오픈라우터 키를 Vercel 환경 변수 `OPENROUTER_API_KEY`(Production·Preview, **Sensitive** 켬)와 로컬 `.env.local`에 넣고 다시 배포한다.

### 마감 전(7단계 뒤)

1. Supabase 프로젝트가 일시정지되지 않았는지, 마지막 사용일이 12/14 이후인지 확인한다(PRD 9.1절).
2. 공고 4.1절의 제출 절차와 4.2절 점검. `/final-check`의 목록을 따른다.

## 부록 B. Playwright MCP 연결 방법

2026-12-08 현재 이 세션에는 Playwright MCP가 없다(도구 검색에서 `playwright`가 나오지 않음). Node.js 설치(부록 A 1단계 전) 뒤 아래 중 하나로 연결한다.

- **Claude Code CLI가 있으면**(새 PowerShell에서 `claude --version`이 나오면) 저장소 폴더에서 한 번 실행한다.
  ```powershell
  claude mcp add playwright --scope local -- cmd /c npx -y @playwright/mcp@latest
  ```
- **CLI가 없으면** 데스크톱 앱의 Code 설정에서 MCP 서버를 더하거나, `~/.claude.json`의 이 폴더 항목(`"C:/Users/USER/Desktop/quiz-contest-final"`) 안 `mcpServers`에 지금의 `supabase` 옆으로 아래를 더한다. 이 파일은 제출자가 직접 고친다.
  ```json
  "playwright": { "type": "stdio", "command": "cmd", "args": ["/c", "npx", "-y", "@playwright/mcp@latest"] }
  ```
- `--scope local`(또는 `~/.claude.json`)을 쓰는 까닭: 저장소 맨 위의 `.mcp.json`은 공고 3.2절 1번의 「문서」가 아니어서 마감 뒤 바꾸면 앱 코드 변경으로 본다.
- 연결 뒤 새 세션을 열고 `/mcp`에서 `playwright`가 connected인지 본다.
- 채점용 계정 비밀번호를 대화에 쓰지 않도록, MCP 브라우저에서 로그인 칸을 채우는 것은 제출자가 직접 하거나 이미 로그인된 상태에서 시작한다.

## 부록 C. 공고 3.3절 4번 대화 화면 세 가지

| 화면 | 남기는 곳 | 내용 |
|---|---|---|
| A. Playwright MCP로 배포 앱 기능 시험 | 5단계 끝(①~⑥), 6단계 끝(⑧) | MCP 도구로 배포 주소를 열고 개최·문항·응시·내 답안·순위표·외부인 순위표·AI 초안을 실행한 대화 |
| B. Supabase MCP로 테이블과 접근 설정(RLS 정책, 테이블 권한) 확인 | 과제 2.8 | `list_tables`(verbose)와 `pg_policies`·`column_privileges`·`routine_privileges` 질의 결과 |
| C. 클로드에게 시켜 Supabase MCP로 접근 설정 변경 | 과제 2.3 | `0002_access` 마이그레이션의 `apply_migration` 호출과 결과. 이후 고침이 생기면 그 마이그레이션도 같은 종류의 화면이 된다 |

## 부록 D. 일정(안)

| 날짜 | 단계 |
|---|---|
| 12/08(화) | 1단계, 2단계 |
| 12/09(수) | 3단계, 4단계(강의 8.4~8.5절과 대조) |
| 12/10(목) | 5단계 |
| 12/11(금) | 6단계, 7단계 |
| 12/12(토)~12/13(일) | 허점 점검과 고치기 |
| 12/14(월) | 제출(23:59 전) |
