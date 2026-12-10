# 설계: 공정한 온라인 퀴즈 대회 웹 앱

- 근거 문서: `docs/PRD.md`(확정), `docs/기말_과제_공고_261204.pdf`(커밋 `6f86230`)
- 작성일: 2026-12-08
- 제출자: 1949 송은비
- 상태: 초안(제출자 확인 전)
- 다음 문서: `docs/PLAN.md`

이 문서에서 「R-xx」, 「S-xx」, 「T-xx」, 「C-xx」는 PRD의 번호다. 「D-xx」는 이 문서에서 새로 정한 것이다(15장).
「공고 x.y절 n번」은 공고 PDF의 절과 번호다.

---

## 1. 이 문서가 정하는 것

PRD는 무엇을 지킬지와 어느 층에서 막을지를 정했다. 이 문서는 그 층을 실제 객체로 정한다.

- DB: 테이블, 열, 제약, 열 권한, RLS 정책, DB 함수, 트리거. 규칙마다 막는 객체 대응표(4.10절)
- 화면: 경로마다 보이는 요소, `data-testid`, 역할별 표시
- 로그인, 시각 처리, AI 초안, 시험 구조, 서브에이전트·스킬, 환경 변수

목표·비목표·반목표는 PRD 2장을 그대로 따른다. 특히 반목표 「화면에서만 막고 DB는 열려 있음」을 피하는 것이 이 설계의 첫째 기준이다.

---

## 2. 접근 방식

### 2.1 큰 방식(PRD 3.1절에서 이미 정함)

강의 8장 방식 중심이다. 브라우저와 Next 서버는 모두 publishable 키와 그 사용자의 로그인 토큰으로만 Supabase에 요청한다. secret 키와 `DATABASE_URL`은 앱에 두지 않는다. 그래서 화면을 거친 요청과 채점자가 직접 보낸 요청이 같은 문(열 권한, RLS, DB 함수, 트리거)을 지난다.

### 2.2 그 안의 작은 선택

| 선택 | 고른 것 | 검토하고 버린 것 |
|---|---|---|
| 화면이 DB에 가는 길 | **Next 서버 액션과 서버 컴포넌트가 사용자 토큰으로 요청**한다. 브라우저의 supabase-js는 쓰지 않는다(로그인 쿠키는 `@supabase/ssr`이 다룬다) | 브라우저가 직접 supabase-js로 요청: DB가 막는 것은 같지만, DB 오류를 「막힘: …」으로 바꾸는 곳이 흩어진다 |
| 응시별 섞은 순서 | **별도 테이블 `qz_attempt_items`** | `qz_attempts`에 배열 열: 외래 키로 「응시에 없는 문항의 답」(R-25)을 막을 수 없다 |
| 정답·판단 기준·근거·출처 열 | **`qz_questions`에 두고 열 권한으로 감춘다**(PRD R-30 그대로). 출제자는 전용 DB 함수로 읽는다 | 별도 테이블로 분리: 2.7.3항의 `correct_choice` 위치가 바뀌어 README에 적어야 하고 채점이 헷갈릴 수 있다 |
| 규칙 판정 위치 | 상태를 바꾸는 일(역할, 승인, 응시, 제출, 이탈)은 **DB 함수만**. 출제자의 작성(대회, 자료, 문항)은 **직접 쓰기 + RLS + 트리거** | 모든 쓰기를 함수로: 정책이 비어 보고서 3.3절 4번(RLS 정책 확인·변경 화면)이 빈약해지고, 작성 화면 코드가 늘어난다 |

---

## 3. 전체 구조

```
브라우저 ──(쿠키: Supabase 세션)──▶ Next.js(Vercel)
                                     ├─ 서버 컴포넌트: 읽기
                                     ├─ 서버 액션: 쓰기, DB 함수 호출
                                     ├─ /auth/callback: 깃허브 로그인 콜백
                                     └─ /api/ai-draft: AI 초안(오픈라우터)
                                              │ publishable 키 + 사용자 토큰
                                              ▼
                                     Supabase(PostgREST → Postgres)
                                       열 권한 → RLS → 트리거 / DB 함수(SECURITY DEFINER)
```

### 3.1 폴더

```
app/
  layout.tsx                    머리(첫 화면 링크, 로그아웃), 바닥(build-sha, submitter)
  page.tsx                      /
  onboarding/page.tsx           역할 선택
  contests/new/page.tsx
  contests/[id]/page.tsx
  contests/[id]/attempt/page.tsx
  contests/[id]/my-answers/page.tsx
  contests/[id]/leaderboard/page.tsx
  contests/[id]/attempts/page.tsx
  auth/callback/route.ts
  api/ai-draft/route.ts
  actions/                      서버 액션(로그인, 대회, 자료, 문항, 응시)
lib/
  supabase/server.ts            서버용 클라이언트(쿠키, publishable 키)
  supabase/session.ts           세션 갱신(미들웨어에서 부름)
  kst.ts                        한국 시각 읽기·보이기(7장)
  db-errors.ts                  DB 오류 → 「막힘: …」(4.8절)
  server/openrouter.ts          오픈라우터 호출. `import 'server-only'`
middleware.ts                   세션 갱신(Next 판에 따라 이름이 proxy.ts일 수 있음)
db/migrations/NNNN_이름.sql     DB 정의의 원본
db/schema.sql                   마감 판에서 내보낸 정의(R-55)
tests/                          시험(9장). 시험 설정 파일도 여기에 둔다
.claude/agents/, .claude/skills/  10장
```

---

## 4. DB

### 4.1 공통 원칙

- **스키마.** 테이블과 API로 부를 함수는 `public`에 둔다. 트리거 함수와 내부 도우미는 `qz_private` 스키마에 둔다. `qz_private`은 Supabase Data API의 노출 스키마에 넣지 않는다. 그래서 RPC로 부를 수 없다.
- **기본 권한 거두기(S-02).** 마이그레이션 첫머리에서 아래를 실행하고, 필요한 열·함수만 다시 준다.
  ```sql
  revoke all on all tables in schema public from anon, authenticated;
  revoke all on all sequences in schema public from anon, authenticated;
  revoke execute on all functions in schema public from public, anon, authenticated;
  -- Supabase가 public 스키마에 걸어 둔 기본 권한(스키마 단위)을 거둔다
  alter default privileges for role postgres in schema public
    revoke all on tables from anon, authenticated;
  alter default privileges for role postgres in schema public
    revoke execute on functions from anon, authenticated;
  -- PUBLIC의 함수 실행 기본 권한은 전역 설정이라 스키마 단위로는 거둘 수 없다. 전역으로 거둔다
  alter default privileges for role postgres
    revoke execute on functions from public;
  revoke all on schema qz_private from public, anon, authenticated;
  revoke execute on all functions in schema qz_private from public, anon, authenticated;
  ```
  기본 권한 설정은 그 뒤에 만드는 객체에만 걸린다. 그래서 함수를 만들 때마다 `revoke execute ... from public`도 따로 적는다(아래 「DB 함수」).
- **RLS.** 모든 `qz_` 테이블에 `enable row level security`를 켠다(S-01). 정책이 없는 테이블은 일반 역할에게 행이 하나도 보이지 않는다.
- **DB 함수(S-03).** 모두 `security definer`, `set search_path = ''`로 만든다. 본문의 객체는 모두 스키마를 붙여 쓴다(`public.qz_attempts`, `auth.uid()`). 만든 뒤 `revoke execute ... from public`을 하고, 4.5절 표의 역할에게만 `grant execute`한다. 소유자는 `postgres`다.
- **시간.** 모든 판정은 `now()`로 한다. 제한 시간은 `qz_private.time_limit()`(= `interval '300 seconds'`) 하나에서만 정한다. 정답 공개 시각은 `ends_at + qz_private.time_limit()`이다.
- **오류.** 규칙 위반은 `raise exception using errcode = 'P0001', message = 'QZ_코드'`로 낸다. 메시지에는 코드만 넣고 문항 내용, 정답, 근거는 넣지 않는다(S-10, R-30). 화면은 코드를 4.8절 표로 번역한다.

### 4.2 테이블

굵은 열은 공고 2.7.3항의 이름이다. 그 밖의 열과 테이블은 더한 것이며 README.md에 적는다(R-57).

#### `qz_profiles`: 사용자 역할

| 열 | 형 | 제약 |
|---|---|---|
| **`user_id`** | uuid | PK, `references auth.users(id) on delete cascade` |
| **`display_name`** | text | NOT NULL, `char_length(btrim(display_name)) between 1 and 30` |
| **`role`** | text | NOT NULL, `role in ('setter','player')` |
| `created_at` | timestamptz | NOT NULL, 기본값 `now()` |

- 행이 있으면 역할을 정한 사용자이고, 없으면 역할 없는 사용자다(D-01). 그래서 `role`은 NOT NULL이다.
- 행은 `qz_set_role` 함수만 만든다. 채점용 계정 5개의 행은 제출자가 대시보드 SQL로 미리 넣는다(PRD 9.3절).

#### `qz_contests`: 대회

| 열 | 형 | 제약 |
|---|---|---|
| **`id`** | uuid | PK, 기본값 `gen_random_uuid()` |
| **`setter_id`** | uuid | NOT NULL, 기본값 `auth.uid()`, `references public.qz_profiles(user_id)` |
| **`title`** | text | NOT NULL, `char_length(btrim(title)) between 1 and 100` |
| **`starts_at`** | timestamptz | NOT NULL |
| **`ends_at`** | timestamptz | NOT NULL |
| `created_at` | timestamptz | NOT NULL, 기본값 `now()` |

- 표 제약: `check (ends_at - starts_at between interval '6 minutes' and interval '24 hours')`(R-11)

#### `qz_contest_sources`: 대회의 자료(R-49)

| 열 | 형 | 제약 |
|---|---|---|
| `contest_id` | uuid | PK, `references public.qz_contests(id)` |
| `body` | text | NOT NULL, `char_length(body) <= 20000` |
| `updated_at` | timestamptz | NOT NULL, 기본값 `now()`(트리거가 고칠 때마다 갱신) |

자료는 대회마다 하나다(C-04). 출제자 전용이라 `qz_contests`와 떼어 둔다. `qz_contests`는 외부인도 읽기 때문이다(R-30).

#### `qz_questions`: 문항

| 열 | 형 | 제약 |
|---|---|---|
| **`id`** | uuid | PK, 기본값 `gen_random_uuid()` |
| **`contest_id`** | uuid | NOT NULL, `references public.qz_contests(id)` |
| **`body`** | text | NOT NULL, `char_length(btrim(body)) between 1 and 1000` |
| **`choices`** | text[] | NOT NULL, CHECK `qz_questions_choices_chk`: `array_ndims(choices) = 1 and array_lower(choices, 1) = 1 and cardinality(choices) = 4 and array_position(choices, null) is null and char_length(choices[1]) <= 200 and … choices[4] <= 200`(식을 제약 안에 그대로 쓴다. 4.6절 참고) |
| **`correct_choice`** | smallint | NOT NULL, `between 1 and 4`(섞기 전 번호) |
| **`approved`** | boolean | NOT NULL, 기본값 false |
| `criterion` | text | NOT NULL, 기본값 `''`, 500자 이하. 판단 기준 |
| `evidence` | text | NOT NULL, 기본값 `''`, 1000자 이하. 근거 문장 |
| `evidence_source` | text | NOT NULL, 기본값 `''`, 300자 이하. 근거의 출처 |
| `origin` | text | NOT NULL, 기본값 `'manual'`, `in ('manual','ai')` |
| `created_at` | timestamptz | NOT NULL, 기본값 `now()` |

- 빈 선택지, 같은 선택지, 빈 근거는 초안에서는 받고 **승인에서** 막는다(R-45~R-48). 초안을 고쳐 가며 채울 수 있게 하기 위해서다.
- 길이 상한은 S-09다.

#### `qz_attempts`: 응시

| 열 | 형 | 제약 |
|---|---|---|
| **`id`** | uuid | PK, 기본값 `gen_random_uuid()` |
| **`contest_id`** | uuid | NOT NULL, `references public.qz_contests(id)` |
| **`player_id`** | uuid | NOT NULL, `references public.qz_profiles(user_id)` |
| **`started_at`** | timestamptz | NOT NULL, 기본값 `now()` |
| **`submitted_at`** | timestamptz | NULL이면 미제출 |
| **`score`** | integer | `score >= 0` |
| `is_late` | boolean | 지각 제출 여부(R-20, R-36) |
| `leave_count` | integer | NOT NULL, 기본값 0, `>= 0`(R-28) |

- `unique (contest_id, player_id)`(R-15)
- `check ((submitted_at is null) = (score is null) and (submitted_at is null) = (is_late is null))`: 제출 전에는 점수와 지각 여부가 없다.
- `check (submitted_at is null or submitted_at >= started_at)`

#### `qz_attempt_items`: 응시별 문항 순서와 선택지 순서(R-27)

| 열 | 형 | 제약 |
|---|---|---|
| `attempt_id` | uuid | NOT NULL, `references public.qz_attempts(id)` |
| `position` | smallint | NOT NULL, `between 1 and 20`. 응시 화면에 보이는 순서 |
| `question_id` | uuid | NOT NULL, `references public.qz_questions(id)` |
| `choice_order` | smallint[] | NOT NULL, CHECK `qz_attempt_items_order_chk`: `array_ndims(choice_order) = 1 and array_lower(choice_order, 1) = 1 and cardinality(choice_order) = 4 and choice_order @> '{1,2,3,4}'::smallint[]`(길이 4이고 1~4를 모두 가지면 순열이다) |

- PK `(attempt_id, position)`, `unique (attempt_id, question_id)`
- `choice_order[k]`는 화면의 k번째 선택지가 섞기 전 몇 번인지다. 예: `{3,1,4,2}`이면 화면 1번은 원래 3번이다.

#### `qz_responses`: 제출한 답

| 열 | 형 | 제약 |
|---|---|---|
| **`attempt_id`** | uuid | NOT NULL |
| **`question_id`** | uuid | NOT NULL |
| **`choice`** | smallint | `between 1 and 4`(섞기 전 번호). 고르지 않았으면 NULL(C-16) |

- PK `(attempt_id, question_id)`: 문항마다 답 하나(R-25)
- `foreign key (attempt_id, question_id) references public.qz_attempt_items(attempt_id, question_id)`: 그 응시에 나온 문항에만 답이 생긴다(R-25)

#### `qz_ai_requests`: AI 초안 호출 기록(S-07, S-09)

| 열 | 형 | 제약 |
|---|---|---|
| `id` | bigint | PK, `generated always as identity` |
| `user_id` | uuid | NOT NULL |
| `contest_id` | uuid | NOT NULL |
| `created_at` | timestamptz | NOT NULL, 기본값 `now()` |

`qz_ai_take_quota` 함수만 쓴다. 일반 역할에게는 권한이 없다.

### 4.3 열 권한(GRANT)

4.1절에서 모두 거둔 뒤 아래만 준다. 적히지 않은 것은 권한이 없다.

| 테이블 | anon | authenticated |
|---|---|---|
| `qz_profiles` | 없음 | select(`user_id`, `display_name`, `role`, `created_at`) |
| `qz_contests` | select(`id`, `title`, `starts_at`, `ends_at`) | select(`id`, `setter_id`, `title`, `starts_at`, `ends_at`, `created_at`)<br>insert(`title`, `starts_at`, `ends_at`)<br>update(`title`, `starts_at`, `ends_at`) |
| `qz_contest_sources` | 없음 | select(`contest_id`, `body`, `updated_at`)<br>insert(`contest_id`, `body`)<br>update(`contest_id`, `body`) |
| `qz_questions` | 없음 | select(`id`, `contest_id`, `body`, `choices`, `approved`, `origin`, `created_at`)<br>insert(`contest_id`, `body`, `choices`, `correct_choice`, `criterion`, `evidence`, `evidence_source`, `origin`)<br>update(`body`, `choices`, `correct_choice`, `criterion`, `evidence`, `evidence_source`)<br>delete |
| `qz_attempts` | 없음 | select(모든 열) |
| `qz_attempt_items` | 없음 | 없음 |
| `qz_responses` | 없음 | select(모든 열) |
| `qz_ai_requests` | 없음 | 없음 |

읽어 두어야 할 점:

- `qz_questions`의 `correct_choice`, `criterion`, `evidence`, `evidence_source`는 누구에게도 select 권한이 없다. 그 대회 출제자도 직접 읽지 못하고 `qz_setter_questions` 함수로 읽는다(R-30).
  - 그래서 앱은 `select('*')`를 쓰지 않는다. insert 뒤에도 `.select('id')`처럼 허용된 열만 돌려받는다. 그렇지 않으면 「permission denied for column」이 난다.
- `approved`, `setter_id`, `contest_id`(문항)는 insert·update 권한이 없다(R-07, R-08).
- 대회, 응시, 답, 프로필에는 delete 권한이 없다(R-14, R-16, C-03).
- `qz_contest_sources`의 `contest_id` update 권한은 자료 저장을 upsert(`on conflict (contest_id) do update`)로 하기 위한 것이다. PostgREST의 upsert는 보낸 모든 열을 `do update set`에 넣으므로, 이 권한이 없으면 두 번째 저장부터 권한 오류가 난다. 실제로 `contest_id`를 바꾸는 것은 트리거 `qz_sources_guard`가 `QZ_IMMUTABLE`로 막는다(D-17).
- 시퀀스 권한은 필요 없다. 키는 모두 uuid이고, `qz_ai_requests`는 definer 함수만 쓴다.

### 4.4 RLS 정책

정책 안의 `auth.uid()`는 `(select auth.uid())`로 써서 행마다 다시 부르지 않게 한다.

| 테이블 | 정책 이름 | 명령 | 대상 | 조건 |
|---|---|---|---|---|
| `qz_profiles` | `qz_profiles_select_own` | select | authenticated | `using (user_id = auth.uid())` |
| `qz_contests` | `qz_contests_select_all` | select | anon, authenticated | `using (true)` |
| | `qz_contests_insert_setter` | insert | authenticated | `with check (setter_id = auth.uid() and exists (select 1 from public.qz_profiles p where p.user_id = auth.uid() and p.role = 'setter'))` |
| | `qz_contests_update_own` | update | authenticated | `using (setter_id = auth.uid()) with check (setter_id = auth.uid())` |
| `qz_contest_sources` | `qz_sources_select_own` | select | authenticated | `using (exists (select 1 from public.qz_contests c where c.id = contest_id and c.setter_id = auth.uid()))` |
| | `qz_sources_insert_own` | insert | authenticated | `with check (...같은 조건...)` |
| | `qz_sources_update_own` | update | authenticated | `using (...) with check (...)` |
| `qz_questions` | `qz_questions_select_own` | select | authenticated | `using (exists (select 1 from public.qz_contests c where c.id = contest_id and c.setter_id = auth.uid()))` |
| | `qz_questions_insert_own` | insert | authenticated | `with check (...같은 조건...)` |
| | `qz_questions_update_own` | update | authenticated | `using (...) with check (...)` |
| | `qz_questions_delete_own` | delete | authenticated | `using (...)` |
| `qz_attempts` | `qz_attempts_select_own` | select | authenticated | `using (player_id = auth.uid())` |
| `qz_responses` | `qz_responses_select_own` | select | authenticated | `using (exists (select 1 from public.qz_attempts a where a.id = attempt_id and a.player_id = auth.uid()))` |
| `qz_attempt_items` | (없음) | | | RLS만 켬. 행이 보이지 않는다 |
| `qz_ai_requests` | (없음) | | | 〃 |

- 「같은 조건」은 그 테이블의 select 정책과 같은 `exists (...)` 식이다. 도우미 함수를 두지 않고 식을 그대로 쓴다.
- 출제자는 자기 대회의 문항·자료만 보고 고친다(R-07). 다른 출제자와 응시자, 외부인에게는 `qz_questions`의 행이 하나도 보이지 않는다(C-10).
- 응시자는 자기 응시와 자기 답만 본다(R-34, R-35). 다른 사람의 점수는 순위표 함수로만 본다.

### 4.5 DB 함수(API로 부르는 것)

모두 `public`에 두고 `security definer`, `set search_path = ''`이다. 「실행」 열의 역할에게만 `grant execute`한다.
검사는 적힌 순서대로 하고, 처음 걸린 곳에서 `QZ_코드`로 끝낸다. 코드의 뜻은 4.8절에 있다.

| 함수 | 인자 → 돌려줌 | 실행 |
|---|---|---|
| `qz_server_now` | () → timestamptz | anon, authenticated |
| `qz_set_role` | (`p_role text`, `p_display_name text`) → text | authenticated |
| `qz_setter_questions` | (`p_contest_id uuid`) → table | authenticated |
| `qz_approve_question` | (`p_question_id uuid`) → void | authenticated |
| `qz_unapprove_question` | (`p_question_id uuid`) → void | authenticated |
| `qz_ai_take_quota` | (`p_contest_id uuid`) → void | authenticated |
| `qz_start_attempt` | (`p_contest_id uuid`) → uuid | authenticated |
| `qz_attempt_sheet` | (`p_contest_id uuid`) → jsonb | authenticated |
| `qz_submit_attempt` | (`p_contest_id uuid`, `p_answers jsonb`) → jsonb | authenticated |
| `qz_record_leave` | (`p_contest_id uuid`) → integer | authenticated |
| `qz_my_answers` | (`p_contest_id uuid`) → jsonb | authenticated |
| `qz_contest_attempts` | (`p_contest_id uuid`) → table | authenticated |
| `qz_leaderboard` | (`p_contest_id uuid`) → table | anon, authenticated |

응시 관련 함수는 응시 ID를 받지 않는다. `(p_contest_id, auth.uid())`로 자기 응시를 찾는다(R-34). 그래서 남의 응시 ID를 넣는 공격 자체가 없다.

#### `qz_server_now()`

`now()`를 돌려준다. 화면이 남은 시간과 대회 상태를 DB 시각으로 보이게 하는 데만 쓴다(R-24). `security invoker`, `stable`로 둬도 된다(읽기만 한다).

#### `qz_set_role(p_role, p_display_name)` → 정한 역할

1. `auth.uid()`가 NULL → `QZ_LOGIN`
2. `p_role not in ('setter','player')` → `QZ_BAD_ROLE`
3. `v_name := btrim(p_display_name)`; 길이가 1~30이 아니면 → `QZ_BAD_NAME`
4. `insert into public.qz_profiles(user_id, display_name, role) values (auth.uid(), v_name, p_role) on conflict (user_id) do nothing`
5. 넣은 행이 없으면(`not found`) → `QZ_ROLE_SET`(이미 정함)

동시 요청 두 개는 PK가 한 행만 남긴다. 늦은 쪽은 5에서 막힌다(R-03).

#### `qz_setter_questions(p_contest_id)` → (`id`, `body`, `choices`, `correct_choice`, `approved`, `criterion`, `evidence`, `evidence_source`, `origin`, `created_at`)

1. `auth.uid()` NULL → `QZ_LOGIN`
2. 대회가 없거나 `setter_id <> auth.uid()` → `QZ_NOT_OWNER`(없는 대회와 남의 대회를 구별하지 않는다)
3. 그 대회 문항을 `created_at` 순으로 돌려준다.

#### `qz_approve_question(p_question_id)`

1. `auth.uid()` NULL → `QZ_LOGIN`
2. 문항과 그 대회를 `for update`로 잠가 읽는다. 없거나 `setter_id <> auth.uid()` → `QZ_NOT_OWNER`
3. `now() >= starts_at` → `QZ_STARTED`(R-14)
4. 이미 승인됨 → `QZ_ALREADY_APPROVED`
5. 선택지 가운데 `btrim`한 값이 빈 것이 있음 → `QZ_BLANK_CHOICE`(R-48)
6. `btrim`한 선택지 4개가 모두 다르지 않음 → `QZ_DUP_CHOICE`(R-48)
7. `btrim(evidence) = ''` → `QZ_NO_EVIDENCE`(R-46)
8. `btrim(evidence_source) = ''` → `QZ_NO_EVIDENCE_SOURCE`(R-47)
9. 본문이나 선택지 4개 가운데 하나에 「가장」, 「최초」, 「최고」, 「제일」, 「최대」, 「최소」가 있고(`qz_private.has_superlative`), `btrim(criterion) = ''` → `QZ_NO_CRITERION`(R-45, C-05)
10. 그 대회 자료가 없거나, `strpos(qz_private.norm_ws(자료), qz_private.norm_ws(evidence)) = 0` → `QZ_EVIDENCE_NOT_IN_SOURCE`(R-46, C-06)
11. `approved = true`로 바꾼다.

대회 행을 `for update`로 잠그는 까닭: `qz_start_attempt`가 같은 행을 `for share`로 잠근다. 그래서 시작 직전의 승인과 응시 시작이 엇갈려 「응시 시작 뒤 승인 문항 수가 바뀌는」 일이 생기지 않는다.

#### `qz_unapprove_question(p_question_id)`

1~3은 승인과 같다. 4. 승인되지 않은 문항 → `QZ_NOT_APPROVED`. 5. `approved = false`로 바꾼다.

#### `qz_ai_take_quota(p_contest_id)`

AI 경로가 오픈라우터를 부르기 전에 부른다(8장).

1. `auth.uid()` NULL → `QZ_LOGIN`
2. 내 역할이 setter가 아님 → `QZ_NOT_SETTER`
3. 대회가 없거나 내 대회가 아님 → `QZ_NOT_OWNER`
4. `now() >= starts_at` → `QZ_STARTED`
5. 최근 10분 동안 내 호출이 5회 이상 → `QZ_AI_QUOTA`
6. `qz_ai_requests`에 한 행을 넣는다.

#### `qz_start_attempt(p_contest_id)` → 응시 ID

1. `auth.uid()` NULL → `QZ_LOGIN`
2. 내 역할이 player가 아님(역할 없음 포함) → `QZ_NOT_PLAYER`(R-01)
3. 대회를 `for share`로 잠가 읽는다. 없으면 → `QZ_NO_CONTEST`
4. `setter_id = auth.uid()` → `QZ_OWN_CONTEST`(R-05. 2에서 이미 걸리지만 규칙 그대로 한 번 더 본다)
5. `now() < starts_at` → `QZ_NOT_STARTED`. `now() >= ends_at` → `QZ_ENDED`(R-12)
6. 내 응시가 이미 있음 → `QZ_ALREADY_ATTEMPTED`(R-15, R-16)
7. 승인 문항 수가 5 미만이거나 20 초과 → `QZ_BAD_QUESTION_COUNT`(R-13)
8. `insert into public.qz_attempts(contest_id, player_id, started_at) values (p_contest_id, auth.uid(), now())`. `unique_violation`이 나면 → `QZ_ALREADY_ATTEMPTED`(동시 요청)
9. 승인 문항을 `random()` 순으로 늘어놓아 `position` 1부터 매기고, 문항마다 `(select array_agg(i order by random()) from generate_series(1,4) i)`로 `choice_order`를 만들어 `qz_attempt_items`에 넣는다(R-27).
10. 응시 ID를 돌려준다.

#### `qz_attempt_sheet(p_contest_id)` → jsonb

응시 화면이 그리는 데 필요한 것만 돌려준다. 문항 ID와 정답은 넣지 않는다.

1. `auth.uid()` NULL → `QZ_LOGIN`
2. 내 응시가 없음 → `QZ_NO_ATTEMPT`
3. 돌려줌:
   ```json
   {
     "attempt_id": "…", "started_at": "…", "db_now": "…", "deadline": "started_at + 300초",
     "submitted": false, "leave_count": 2,
     "questions": [ { "position": 1, "body": "…", "choices": ["화면 1번", "화면 2번", "화면 3번", "화면 4번"] } ]
   }
   ```
   - `choices`는 `choice_order` 순서대로 원래 선택지를 늘어놓은 것이다.
   - 제출했으면 `submitted: true`와 `questions: []`를 돌려준다.
   - **제한 시간이나 종료 시각이 지나도 미제출이면 문항을 그대로 돌려준다**(R-22).

#### `qz_submit_attempt(p_contest_id, p_answers)` → jsonb

`p_answers`는 `{"화면 순번": 화면 선택지 번호}`다. 예: `{"1": 3, "2": 1}`. 고르지 않은 문항은 빼거나 `null`로 둔다.

1. `auth.uid()` NULL → `QZ_LOGIN`
2. 내 응시를 `for update`로 잠가 읽는다. 없으면 → `QZ_NO_ATTEMPT`
3. `submitted_at is not null` → `QZ_ALREADY_SUBMITTED`(R-17)
4. `p_answers`가 NULL이면 `{}`로 본다. JSON 객체가 아니거나, 키가 그 응시의 `position`이 아니거나, 값이 NULL·1~4 정수가 아니면 → `QZ_BAD_ANSWERS`(R-25)
5. `v_late := now() - started_at > qz_private.time_limit()`(C-07: 정확히 300초는 제한 시간 안)
6. 그 응시의 모든 `qz_attempt_items` 행마다 `qz_responses`에 한 행을 넣는다. `choice`는 화면 번호 d를 `choice_order[d]`로 바꾼 값이고, 답이 없으면 NULL이다(R-27, C-16).
7. `v_score := case when v_late then 0 else (맞힌 수) end`(R-20, R-25)
8. `update qz_attempts set submitted_at = now(), score = v_score, is_late = v_late`
9. `{"score": …, "is_late": …, "elapsed": floor(초)}`를 돌려준다.

종료 시각은 보지 않는다(R-23). 늦은 제출도 거부하지 않는다(R-21).

#### `qz_record_leave(p_contest_id)` → 새 횟수

1. `auth.uid()` NULL → `QZ_LOGIN`
2. 내 응시를 `for update`로 잠가 읽는다. 없으면 → `QZ_NO_ATTEMPT`
3. 제출함 → `QZ_ALREADY_SUBMITTED`
4. `leave_count = leave_count + 1`(상한 10000)을 하고 새 값을 돌려준다(R-28).

#### `qz_my_answers(p_contest_id)` → jsonb

1. `auth.uid()` NULL → `QZ_LOGIN`
2. 내 응시가 없음 → `QZ_NO_ATTEMPT`
3. 미제출 → `QZ_NOT_SUBMITTED`
4. `v_revealed := now() >= ends_at + qz_private.time_limit()`
5. 돌려줌: `{"score", "is_late", "revealed", "reveal_at", "rows": [...]}`. `rows`는 `position` 순이다.
   - 공개 전 행: `{"position", "my_choice"}`. `my_choice`는 내가 고른 선택지의 **글자**이고, 고르지 않았으면 NULL이다(R-32, C-09).
   - 공개 뒤 행: 위에 더해 `{"body", "correct_choice"}`. `correct_choice`는 정답 선택지의 글자다(R-33).
   - 맞고 틀림(`is_correct`)은 공개 뒤에도 돌려주지 않는다. 화면이 두 글자를 나란히 보이면 충분하다.

#### `qz_contest_attempts(p_contest_id)` → (`display_name`, `started_at`, `submitted_at`, `score`, `is_late`, `leave_count`)

1. `auth.uid()` NULL → `QZ_LOGIN`
2. 대회가 없거나 내 대회가 아님 → `QZ_NOT_OWNER`(R-29)
3. 그 대회 응시를 `started_at` 순으로 돌려준다. 이메일과 사용자 ID는 넣지 않는다. 개별 답안도 넣지 않는다(C-08).

#### `qz_leaderboard(p_contest_id)` → (`rank` integer, `name` text, `score` integer, `elapsed` integer)

로그인을 보지 않는다(R-39).

```sql
select rank() over (order by a.score desc, e.elapsed asc)::int as rank,
       p.display_name as name, a.score, e.elapsed
from public.qz_attempts a
join public.qz_profiles p on p.user_id = a.player_id
cross join lateral (select floor(extract(epoch from a.submitted_at - a.started_at))::int as elapsed) e
where a.contest_id = p_contest_id and a.submitted_at is not null and a.is_late = false
order by rank, name;
```

R-26(내림), R-36(지각·미제출 뺌), R-37(네 열), R-38(1, 1, 3)을 이 한 문장이 지킨다. 없는 대회면 빈 목록이다.

### 4.6 내부 함수(`qz_private`, API로 부를 수 없음)

| 함수 | 하는 일 |
|---|---|
| `time_limit()` | `interval '300 seconds'`(immutable) |
| `norm_ws(text)` | `btrim`한 뒤 연속 공백(줄바꿈 포함)을 하나로(`regexp_replace(…, '\s+', ' ', 'g')`) |
| `has_superlative(text)` | `~ '(가장|최초|최고|제일|최대|최소)'` |
| 트리거 함수 | 4.7절. 모두 `security definer`, `set search_path = ''`. 출제자에게 없는 열(`evidence`)을 읽어야 하기 때문이다 |

- 위 함수는 모두 일반 역할에게 실행 권한이 없다. definer 함수와 트리거 안에서만 부른다. 트리거 함수는 트리거가 부를 때 실행 권한을 다시 검사하지 않는다.
- **CHECK 제약에서는 사용자 정의 함수를 부르지 않는다.** CHECK 식은 insert·update하는 역할의 권한으로 계산되어, 그 역할에게 함수 실행 권한이 있어야 한다. 실행 권한을 거둔 함수를 CHECK에 쓰면 출제자의 문항 저장이 권한 오류로 실패한다. 그래서 `choices`와 `choice_order`의 검사는 기본 함수만 쓴 식으로 제약 안에 적었다(4.2절).

### 4.7 트리거

| 트리거 | 테이블·시점 | 검사 |
|---|---|---|
| `qz_contests_guard` | `qz_contests` before insert or update | insert: `new.starts_at <= now()` → `QZ_START_IN_PAST`(R-10)<br>update: `old.starts_at <= now()` → `QZ_STARTED`(R-14). `new.starts_at <= now()` → `QZ_START_IN_PAST`. `new.setter_id <> old.setter_id` 또는 `new.id <> old.id` → `QZ_IMMUTABLE` |
| `qz_sources_guard` | `qz_contest_sources` before insert or update | 먼저 그 대회 행을 `for update`로 잠가 `qz_approve_question`과 줄 세운다(0006, REVIEW-1 R-46)<br>그 대회의 `starts_at <= now()` → `QZ_STARTED`(R-14)<br>update에서 `new.contest_id <> old.contest_id` → `QZ_IMMUTABLE`<br>그 대회의 승인 문항 가운데 `norm_ws(evidence)`가 `norm_ws(new.body)`에 없는 것이 있음 → `QZ_SOURCE_BREAKS_EVIDENCE`(R-46, C-04)<br>`new.updated_at := now()` |
| `qz_questions_guard` | `qz_questions` before insert or update or delete | 공통: 그 대회의 `starts_at <= now()` → `QZ_STARTED`(R-14)<br>insert: `new.approved := false`(R-08)<br>update: `new.contest_id <> old.contest_id` 또는 `new.id <> old.id` → `QZ_IMMUTABLE`(R-07)<br>update: 내용 열(`body`, `choices`, `correct_choice`, `criterion`, `evidence`, `evidence_source`) 가운데 바뀐 것이 있고, `old.approved` 또는 `new.approved`가 true → `QZ_APPROVED_LOCKED`(R-08, C-02) |
| `qz_profiles_guard` | `qz_profiles` before update | 언제나 → `QZ_IMMUTABLE`(R-03, R-40, C-12) |
| `qz_attempts_guard` | `qz_attempts` before update | `old.submitted_at is not null` → `QZ_ALREADY_SUBMITTED`(R-17, R-40)<br>`contest_id`, `player_id`, `started_at`이 바뀜 → `QZ_IMMUTABLE` |
| `qz_responses_guard` | `qz_responses` before update or delete | 언제나 → `QZ_IMMUTABLE`(R-17, R-40) |

- `qz_profiles`, `qz_attempts`, `qz_responses`의 트리거는 일반 역할에게 쓰기 권한이 없으니 겹으로 막는 것이다. definer 함수에 실수가 있어도 제출한 답과 점수, 역할이 바뀌지 않게 한다.
- `qz_profiles`의 delete는 트리거로 막지 않는다. 일반 역할에게 delete 권한이 없고, 제출자가 대시보드에서 시험용 계정의 역할을 지우고 다시 시험할 수 있어야 하기 때문이다(9.4절).
- `qz_questions_guard`는 승인·승인 취소 함수가 `approved`만 바꾸는 것을 허용한다(내용 열이 그대로이므로). 일반 역할은 `approved` 열 update 권한이 없어 이 길을 쓸 수 없다.

### 4.8 오류 코드와 화면 문구

DB가 막으면 화면의 `result`는 「막힘: 설명」이다. `lib/db-errors.ts`가 아래 표로 바꾼다. 표에 없는 오류는 「막힘: 요청을 처리하지 못했습니다」로 보이고, 원문은 서버 로그에만 남긴다(S-10).

| 코드 | 화면 문구(「막힘: 」 뒤) |
|---|---|
| `QZ_LOGIN` | 로그인이 필요합니다 |
| `QZ_BAD_ROLE` | 역할은 출제자나 응시자만 고를 수 있습니다 |
| `QZ_BAD_NAME` | 표시 이름은 1~30자여야 합니다 |
| `QZ_ROLE_SET` | 역할은 이미 정해져 바꿀 수 없습니다 |
| `QZ_NOT_SETTER` | 출제자만 할 수 있습니다 |
| `QZ_NOT_PLAYER` | 응시자만 응시할 수 있습니다 |
| `QZ_NOT_OWNER` | 이 대회의 출제자만 할 수 있습니다 |
| `QZ_NO_CONTEST` | 대회를 찾을 수 없습니다 |
| `QZ_OWN_CONTEST` | 자기가 만든 대회에는 응시할 수 없습니다 |
| `QZ_START_IN_PAST` | 시작 시각은 지금 이후여야 합니다 |
| `QZ_STARTED` | 대회가 시작되어 바꿀 수 없습니다 |
| `QZ_IMMUTABLE` | 바꿀 수 없는 값입니다 |
| `QZ_ALREADY_APPROVED` | 이미 승인한 문항입니다 |
| `QZ_NOT_APPROVED` | 승인하지 않은 문항입니다 |
| `QZ_APPROVED_LOCKED` | 승인한 문항은 승인을 취소한 뒤 고칠 수 있습니다 |
| `QZ_BLANK_CHOICE` | 빈 선택지가 있습니다 |
| `QZ_DUP_CHOICE` | 선택지 4개가 서로 달라야 합니다 |
| `QZ_NO_EVIDENCE` | 근거 문장을 넣어야 합니다 |
| `QZ_NO_EVIDENCE_SOURCE` | 근거의 출처를 넣어야 합니다 |
| `QZ_NO_CRITERION` | 최상급 표현이 있어 판단 기준을 넣어야 합니다 |
| `QZ_EVIDENCE_NOT_IN_SOURCE` | 근거 문장이 저장한 자료에 없습니다 |
| `QZ_SOURCE_BREAKS_EVIDENCE` | 승인한 문항의 근거 문장이 새 자료에 없습니다 |
| `QZ_AI_QUOTA` | AI 초안은 10분에 5번까지 만들 수 있습니다 |
| `QZ_NOT_STARTED` | 아직 응시 기간이 아닙니다 |
| `QZ_ENDED` | 응시 기간이 끝났습니다 |
| `QZ_ALREADY_ATTEMPTED` | 이미 응시한 대회입니다 |
| `QZ_BAD_QUESTION_COUNT` | 승인 문항이 5~20개일 때만 응시할 수 있습니다 |
| `QZ_NO_ATTEMPT` | 응시 기록이 없습니다 |
| `QZ_ALREADY_SUBMITTED` | 이미 냈습니다 |
| `QZ_NOT_SUBMITTED` | 아직 내지 않았습니다 |
| `QZ_BAD_ANSWERS` | 답안 형식이 맞지 않습니다 |

제약 위반(CHECK, NOT NULL, UNIQUE)과 권한 오류(`42501`, RLS의 `new row violates row-level security policy`)도 「막힘: …」으로 보인다. 예: 대회 길이 CHECK → 「막힘: 대회 길이는 6분 이상 24시간 이하여야 합니다」. 제약 이름으로 문구를 고른다. 그래서 제약에는 모두 이름을 붙인다(`qz_contests_length_chk`처럼).

### 4.9 마이그레이션과 `db/schema.sql`

- DB 정의의 원본은 `db/migrations/NNNN_이름.sql`이다. Supabase MCP의 `apply_migration`으로 같은 이름으로 적용한다. 대시보드에서 직접 고치지 않는다.
- 첫 마이그레이션 순서: 스키마·기본 권한 거두기 → `qz_private` 함수 → 테이블·제약 → RLS 켜기·정책 → 트리거 → API 함수 → GRANT.
- 적용할 때마다 MCP의 `get_advisors`(security)를 돌려 경고가 없는지 본다(S-01, S-03).
- `db/schema.sql`은 MCP로 현재 테이블, 제약, 정책, 함수, 트리거, 권한을 SQL로 내보내 만든다. 마감 직전에 다시 내보내 커밋한 파일과 비교한다(R-55). 이 일은 스킬 `db-export`가 맡는다(10장).

### 4.10 규칙별로 막는 DB 객체(R-01~R-57, S-01~S-12)

「화면」은 막는 층이 아니라 표시만 한다(PRD 5.0절). 객체 이름은 4.2~4.7절의 것이다.

| ID | 막는 객체 |
|---|---|
| R-01 | RLS `qz_contests_insert_setter`(setter만 대회), RLS `qz_questions_*_own`(자기 대회만 문항), `qz_start_attempt` 2단계(player만 응시) |
| R-02 | 4.3절: anon은 `qz_contests`의 공개 4열 select와 `qz_leaderboard`·`qz_server_now` 실행만. 그 밖의 테이블과 함수는 권한 없음 |
| R-03 | `qz_profiles`에 update·delete 권한 없음, 트리거 `qz_profiles_guard`, `qz_set_role` 4~5단계(`on conflict do nothing`, PK) |
| R-04 | CHECK `role in ('setter','player')`, `qz_set_role` 2단계, `user_id = auth.uid()`로만 넣음, insert 권한 없음 |
| R-05 | `qz_start_attempt` 2·4단계, `qz_attempts` insert 권한 없음 |
| R-06 | RLS `qz_contests_insert_setter`, `setter_id` insert 권한 없음(기본값 `auth.uid()`), CHECK `qz_questions_choices_chk`(4개), CHECK `correct_choice between 1 and 4` |
| R-07 | RLS `qz_questions_*_own`, `contest_id`·`setter_id` update 권한 없음, 트리거 `qz_questions_guard`·`qz_contests_guard`의 `QZ_IMMUTABLE` |
| R-08 | `approved` insert·update 권한 없음, `qz_questions_guard`(insert 때 false로, 승인 문항 내용 잠금), `qz_approve_question` |
| R-09 | NOT NULL `starts_at`, `ends_at`. 화면: 한국 시각 표시(7장) |
| R-10 | `qz_contests_guard`(insert·update 때 `new.starts_at > now()`). 상한 없음 |
| R-11 | CHECK `qz_contests_length_chk` |
| R-12 | `qz_start_attempt` 5단계, `started_at`은 함수가 `now()`로 넣음, `qz_attempts` 쓰기 권한 없음 |
| R-13 | `qz_start_attempt` 7단계. 승인 수 자체에는 상한 없음(C-15) |
| R-14 | `qz_contests_guard`, `qz_questions_guard`, `qz_sources_guard`의 `QZ_STARTED`, `qz_approve_question`·`qz_unapprove_question`·`qz_ai_take_quota`의 시간 검사, `qz_contests` delete 권한 없음. AI 초안도 사용자 토큰으로 넣어 같은 트리거에 걸림 |
| R-15 | UNIQUE `(contest_id, player_id)`, `qz_start_attempt` 6·8단계 |
| R-16 | `qz_attempts`·`qz_responses` delete 권한 없음 |
| R-17 | `qz_submit_attempt` 2~3단계(행 잠금), `qz_responses` 쓰기 권한 없음, 트리거 `qz_attempts_guard`·`qz_responses_guard` |
| R-18 | UNIQUE(R-15), `qz_attempt_items`에 순서 저장, `qz_attempt_sheet`가 늘 같은 순서를 돌려줌. 화면: 「이어 풀기」, 고른 답은 브라우저 보관(C-01) |
| R-19 | `qz_private.time_limit()` 하나, `started_at`·`submitted_at`은 함수가 `now()`로 넣음 |
| R-20 | `qz_submit_attempt` 5·7단계 |
| R-21 | `qz_submit_attempt`가 늦은 제출을 받고 `is_late = true`. 화면: 「지각: …」 |
| R-22 | `qz_attempt_sheet`가 시간이 지나도 미제출이면 문항을 돌려줌. 화면은 자동 제출하지 않음(D-02) |
| R-23 | `qz_submit_attempt`는 `ends_at`을 보지 않음 |
| R-24 | 모든 판정이 `now()`. `qz_server_now`는 표시용 |
| R-25 | `score` 쓰기 권한 없음, `qz_submit_attempt` 4·6·7단계, PK `(attempt_id, question_id)`, 외래 키 `qz_responses → qz_attempt_items` |
| R-26 | `qz_leaderboard`의 `floor(extract(epoch …))`, `order by score desc, elapsed asc` |
| R-27 | `qz_start_attempt` 9단계, `qz_attempt_items.choice_order`, `qz_submit_attempt` 6단계(섞기 전 번호로 바꿈) |
| R-28 | `leave_count` 쓰기 권한 없음, `qz_record_leave`(자기 응시, 미제출, 1씩). 한계: 브라우저가 보내지 않는 이탈은 알 수 없음 |
| R-29 | `qz_contest_attempts` 2단계(그 대회 출제자만), `qz_attempt_sheet`의 `leave_count`(자기 것만) |
| R-30 | `correct_choice`·`criterion`·`evidence`·`evidence_source` select 권한 없음, RLS `qz_questions_select_own`·`qz_sources_select_own`, `qz_attempt_sheet`는 본문·선택지만, `qz_my_answers`는 공개 뒤에만 정답, 오류 메시지는 코드만 |
| R-31 | `qz_my_answers`의 `score` |
| R-32 | `qz_my_answers` 공개 전에는 `my_choice`만, `is_correct` 없음 |
| R-33 | `qz_my_answers` 공개 뒤 `correct_choice`·`body` |
| R-34 | RLS `qz_attempts_select_own`·`qz_responses_select_own`, 응시 함수는 응시 ID를 받지 않음 |
| R-35 | RLS `qz_attempts_select_own`, `qz_leaderboard`, `qz_contest_attempts`(출제자) |
| R-36 | `qz_leaderboard`의 `submitted_at is not null and is_late = false` |
| R-37 | `qz_leaderboard`는 네 열만, RLS `qz_profiles_select_own`, `auth.users`를 읽는 함수·뷰 없음 |
| R-38 | `qz_leaderboard`의 `rank()` |
| R-39 | `qz_leaderboard` 실행 권한을 anon에도 줌 |
| R-40 | `score`·`role`·`choice` 쓰기 권한 없음, 트리거 `qz_profiles_guard`·`qz_attempts_guard`·`qz_responses_guard`, R-14의 시작 뒤 잠금 |
| R-41 | 화면 표시 규칙(5.3절) |
| R-42 | 이 표 전체 |
| R-43 | `/api/ai-draft`의 로그인·Origin·크기 검사, `qz_ai_take_quota`(출제자·자기 대회·시작 전·횟수), 초안 저장은 사용자 토큰으로 insert(`approved`는 트리거가 false로) |
| R-44 | `/api/ai-draft`의 예비 모델과 25초 상한(8장). 화면: 「실패: …」와 손 칸 안내 |
| R-45 | `qz_approve_question` 9단계, `qz_questions_guard`(승인 뒤 내용 잠금) |
| R-46 | `qz_approve_question` 7·10단계, `qz_sources_guard`(자료를 바꿔 근거가 사라지면 막음. 두 쪽 모두 대회 행을 `for update`로 잠가 동시 요청도 막음, `tests/db/fast/approve-race.test.ts`) |
| R-47 | `qz_approve_question` 8단계 |
| R-48 | `qz_approve_question` 5·6단계 |
| R-49 | `qz_questions.criterion`·`evidence`·`evidence_source`, `qz_contest_sources.body`(README에 적음) |
| R-50 | 해당 없음(비목표) |
| R-51 | Next.js + Vercel(3장) |
| R-52 | 강의 8장 방식(2장) |
| R-53 | 오픈라우터 키는 `lib/server/openrouter.ts`(`server-only`)에서만 읽음, secret 키·DB 비밀번호는 앱에 없음, `.gitignore`의 `.env*`, 커밋 전 검사(12장) |
| R-54 | `/auth/callback`의 돌아갈 주소 검사, Supabase 인증의 허용 리디렉트 목록(6장) |
| R-55 | `db/schema.sql`, 스킬 `db-export` |
| R-56 | 모든 테이블 이름이 `qz_`로 시작(4.2절) |
| R-57 | 2.7.3항의 이름을 그대로 둠, 더한 것은 README에 적음 |
| S-01 | 모든 `qz_` 테이블에 RLS 켬, `get_advisors` 점검 |
| S-02 | 4.1절 기본 권한 거두기, 4.3절 열 단위 GRANT |
| S-03 | definer 함수의 `search_path = ''`, `revoke execute from public`, 내부 함수는 노출하지 않는 `qz_private` |
| S-04 | 이메일을 돌려주는 함수·뷰 없음. 순위표·응시 목록은 `display_name`만 |
| S-05 | R-53 |
| S-06 | 화면: React 기본 이스케이프만 쓰고 `dangerouslySetInnerHTML`을 쓰지 않음(린트 규칙으로 막음) |
| S-07 | `/api/ai-draft`가 `auth.getUser()`로 토큰을 확인하고 `qz_ai_take_quota`로 출제자·자기 대회를 DB에서 확인 |
| S-08 | `/api/ai-draft`는 POST만 받고 `Origin`이 요청을 받은 주소와 같아야 함(8.1절). 서버 액션은 Next가 Origin을 검사 |
| S-09 | 4.2절의 길이 CHECK, 자료 20000자, AI 경로 요청 본문 64KB 상한, `qz_ai_take_quota` |
| S-10 | 오류는 코드만 내고 화면이 번역(4.8절) |
| S-11 | R-54 |
| S-12 | Supabase 인증에서 이메일 확인을 켜 둠(9.4절의 시험용 계정과 채점용 계정은 확인된 상태로 만듦). 가입해도 역할 없는 사용자일 뿐 규칙은 같음 |

---

## 5. 화면

### 5.1 모든 화면에 공통

- **바닥:** `<footer>` 안에 `<span data-testid="build-sha">a1b2c3d</span> · <span data-testid="submitter">1949 송은비</span>`. 값은 `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA`의 앞 7자리, 없으면 `local`(C-14). 로그인하지 않은 첫 화면에도 보인다.
- **머리:** 왼쪽에 「퀴즈 대회」 글자가 첫 화면(`/`, 대회 목록) 링크로 모든 화면(로그인 전 포함)에 있다. 이 링크에는 `data-testid`를 붙이지 않는다(공고 2.6절 목록에 없는 표지를 만들지 않음, 2026-12-10 더함). 오른쪽에는 로그인했으면 표시 이름, 역할, `logout` 단추가 있고, 로그인하지 않았으면 아무것도 없다(로그인 칸은 첫 화면 본문에 있다).
- **`result`는 화면마다 하나다.** 고정된 자리 한 곳(`<p data-testid="result" role="status">`)에 마지막 동작의 결과를 보인다. 결과가 없으면 요소를 두지 않는다. 여러 개를 두면 채점 프로그램이 다른 것을 읽을 수 있기 때문이다.
- **`result`의 첫 낱말:** 「제출」, 「지각」, 「막힘」, 「실패」, 「완료」 다섯 가지만 쓴다(PRD 8.2절). 공고가 정한 네 경우(제출, 지각 제출, 금지 동작, AI 실패)는 앞의 넷으로, 그 밖에 성공한 동작(자료·문항 저장, 승인, AI 초안 성공 등)은 「완료: …」로 쓴다.
- **역할 없는 로그인 사용자:** `/onboarding`, `/auth/*` 말고 어느 화면에 들어와도 `/onboarding`으로 보낸다(서버 레이아웃에서 프로필을 읽어 판단).
- **캐시:** 모든 화면은 요청마다 그린다(쿠키를 읽으므로 동적). 대회 목록과 순위표가 빌드 때 굳으면 안 된다.

### 5.2 경로별

#### `/` 첫 화면(모두)

```
[로그인하지 않았을 때]
  이메일 [login-email]  비밀번호 [login-password]  (로그인)[login-submit]
  (깃허브로 로그인)[login-github]
  [result]  ← 로그인 실패 때만: 「막힘: 이메일이나 비밀번호가 맞지 않습니다」

[출제자일 때]  (대회 열기)[contest-new]  → /contests/new

대회 목록 (모든 상태, 쪽 나누기 없음, 시작 시각 늦은 순)
  [contest-link] 제목 · 2026-12-15 09:00 ~ 09:30 (한국 시각) · 진행 중
  ...
```

- 목록은 `qz_contests`를 모두 읽는다. 개수 제한이 없다(T-04).
- 상태(시작 전, 진행 중, 끝남)는 `qz_server_now()`와 비교해 정한다.
- `/login` 경로는 두지 않는다(T-01은 첫 화면으로 만족, D-05).

#### `/onboarding` 역할 선택(역할 없는 로그인 사용자)

- 표시 이름 칸(기본값: 깃허브 사용자는 깃허브 이름, 이메일 사용자는 이메일의 @ 앞), 역할 고르기(출제자/응시자), 저장 단추. 채점용 표지는 없다.
- 「역할과 표시 이름은 한 번 정하면 바꿀 수 없습니다」를 안내한다.
- 저장은 `qz_set_role`. 이미 역할이 있으면 이 화면에 오지 않고 `/`로 간다.

#### `/contests/new` 대회 개최(출제자)

- `contest-title`(글 칸), `contest-starts`, `contest-ends`(둘 다 `type="datetime-local"`), `contest-save`, `result`
- 시각 칸 옆에 「한국 시각」이라고 적는다.
- 저장하면 서버 액션이 7장대로 시각을 읽어 `qz_contests`에 insert하고 `/contests/[id]`로 간다. 막히면 `result`에 「막힘: …」.
- 출제자가 아니면 칸을 숨기고 「출제자만 대회를 열 수 있습니다」를 보인다.

#### `/contests/[id]` 대회 화면(모두, 역할별로 다름)

모두에게 보이는 것: 대회 이름, 시작·종료 시각(한국 시각), 상태, `leaderboard-link`(「순위표」).

**그 대회 출제자, 시작 전:**

```
[result]

자료
  [source-text 여러 줄 칸]   (자료 저장)[source-save]   (AI 초안 만들기)[ai-draft]

문항 넣기 (하나의 양식)
  본문 [question-body]
  선택지 1~4 [question-choice-1] … [question-choice-4]
  정답 번호 [question-correct: 1~4 고르기]
  판단 기준 [question-criterion]   근거 문장 [question-evidence]   근거의 출처 [question-evidence-source]
  (저장)[question-save]

초안 (카드마다 한 문항)
  ┌ 카드 ─────────────────────────────────────┐
  │ 본문 글자 · 선택지 1~4 글자 · 정답 번호     │
  │ 판단 기준 · 근거 · 출처 글자 · (AI)/(손)    │
  │ (승인)[question-approve] (고치기) (삭제)   │
  └────────────────────────────────────────────┘
승인한 문항
  ┌ 카드: 본문 글자 … (승인 취소)[question-unapprove] ┐

응시 목록 → /contests/[id]/attempts   (링크 글자 「응시 목록」)
```

- 양식 하나에 기준·근거·출처 칸이 함께 있다(T-09). 저장하면 양식을 비운다.
- `question-correct`는 `<select>`이고 선택지 값은 `1`~`4`다. 공고 2.6.4항이 「선택지 번호 1~4를 넣거나 고름」이라 두 방식을 모두 허용하므로, 잘못된 값이 들어갈 수 없는 쪽을 골랐다(D-16).
- 카드에는 본문을 **글자로** 보인다(T-11). 카드 안에 다른 초안의 본문은 없다(T-10). 카드 안에 입력 칸은 두지 않는다.
- 「고치기」를 누르면 그 초안을 위 양식에 불러오고, 양식 제목이 「초안 고치기」로 바뀐다. 저장하면 그 행을 update한다. 승인한 문항에는 「고치기」가 없다(C-02).
- 승인 취소 단추에는 공고 목록에 없는 다른 표지 `question-unapprove`를 붙인다(공고 2.6.5항 「승인 취소 단추를 두면 다른 표지를 붙임」, D-06). 표지 점검 코드의 ② 줄에 이 이름이 나오는 것은 의도한 것이다.
- 출제자의 문항 목록은 `qz_setter_questions`로 읽는다.
- `ai-draft`를 누르면 지금 `source-text`의 글을 함께 보낸다. 서버는 그 글을 먼저 자료로 저장한 뒤 초안을 만든다(8장, D-07). 만드는 동안에는 단추를 누를 수 없게 하고 「만드는 중…」을 보인다.

**그 대회 출제자, 시작 뒤:** 자료 칸, 양식, 승인·고치기·삭제·승인 취소 단추를 모두 숨긴다. 문항 카드는 읽기 전용으로 보이고 「대회가 시작되어 문항을 고칠 수 없습니다」를 안내한다. 「응시 목록」 링크는 그대로다.

**응시자:**

| 상태(DB 시각 기준) | 보이는 것 |
|---|---|
| 응시 없음, 진행 중 | (응시 시작)[start-attempt]. 누르면 `qz_start_attempt` 뒤 응시 화면으로. 막히면 `result` 「막힘: …」 |
| 응시 없음, 시작 전·끝남 | 단추 없음. 「응시 기간이 아닙니다」 |
| 응시 있음, 미제출 | (이어 풀기) 링크 → 응시 화면. **표지를 붙이지 않는다**(R-18) |
| 제출함 | `my-answers-link`(「내 답안」) → `/contests/[id]/my-answers` |

승인 문항 수는 응시자가 알 수 없으므로(R-30), 문항 수가 맞지 않는 대회도 단추는 보이고 누르면 「막힘: 승인 문항이 5~20개일 때만 응시할 수 있습니다」가 나온다(공고 2.4절의 세 번째 방식).

**다른 출제자, 외부인:** 모두에게 보이는 것만. 문항은 보이지 않는다(C-10).

#### `/contests/[id]/attempt` 응시 화면(그 응시의 응시자)

```
남은 시간 4:12   (시간이 지나면: 「제한 시간이 지났습니다. 지금 내면 지각입니다.」)
응시 화면을 2번 벗어났습니다. 이 횟수는 출제자에게 보입니다.

[attempt-question] 1. 본문 글자
   (○ 선택지 글자)[answer-choice] × 4      ← answer-choice는 이 attempt-question 안
[attempt-question] 2. …
…
(답안 제출)[submit-answers]
[result]
```

- 데이터는 `qz_attempt_sheet` 하나로 읽는다. 모든 문항을 한 화면에 보인다(공고 2.6.6항).
- `answer-choice`는 `<label data-testid="answer-choice"><input type="radio" …> 글자</label>`이다. 라벨을 누르면 고른다.
- 고른 답은 `localStorage`의 `qz:answers:<attempt_id>`에 화면 번호로 보관하고, 다시 들어오면 되살린다(C-01). 제출에 성공하면 지운다.
- **남은 시간이 0이 되어도 자동으로 내지 않는다.** 문항, 선택지, 제출 단추가 그대로 남는다(R-22, D-02).
- 남은 시간은 `deadline - db_now`를 받은 순간의 브라우저 시각과 비교해 세기만 한다(R-24, 표시용).
- 제출하면 `qz_submit_attempt`를 부르고, 결과를 `result`에 보인다.
  - 제한 시간 안: 「제출: 3점」
  - 지각: 「지각: 제한 시간이 지나 0점으로 기록했습니다」
  - 막힘: 「막힘: 이미 냈습니다」 등
  - 제출 뒤에는 문항을 숨기고 「내 답안」 링크(`my-answers-link`는 대회 화면에 있으므로 여기서는 표지 없음)를 보인다.
- 이미 제출한 응시로 들어오면 문항 없이 「이미 냈습니다」와 「내 답안」 링크를 보인다. 응시가 없으면 대회 화면으로 보낸다.
- **이탈 기록:** `document.visibilitychange`가 hidden이 되거나 `window.blur`가 나면, 「떠남」 상태가 아닐 때만 한 번 `qz_record_leave`를 부르고 「떠남」으로 둔다. `visible`이나 `focus`가 되면 「떠남」을 푼다. `beforeunload`가 난 뒤(새로 고침, 다른 화면으로 이동)와 제출 요청이 나가 있는 동안에는 세지 않는다. 제출이 막히면 다시 센다(REVIEW-1 R-28). 돌아온 값으로 안내 문구의 횟수를 바꾼다.

#### `/contests/[id]/my-answers` 내 답안(그 응시의 응시자)

```
[my-answers]
  내 점수 [my-score]3
  (지각이면: 「지각 제출이라 0점입니다」)
  [my-answer-row] 1번 · 내 답 [my-choice]서울
  [my-answer-row] 2번 · 내 답 [my-choice](고르지 않음)
  (공개 시각 2026-12-15 09:35 뒤에 정답을 볼 수 있습니다)   ← 행 밖

[공개 뒤의 행]
  [my-answer-row] 1번 · 본문 글자 · 내 답 [my-choice]서울 · 정답 [correct-choice]부산
```

- 데이터는 `qz_my_answers`. `my-score`에는 숫자만 둔다.
- 공개 전 행에는 순번과 `my-choice`만 둔다(C-09). 「정답」 낱말이 든 안내는 행 밖에 둔다.
- 고르지 않은 문항의 `my-choice`는 「(고르지 않음)」이다.
- 미제출이나 응시 없음이면 `my-answers` 없이 「막힘: 아직 내지 않았습니다」를 `result`에 보인다.

#### `/contests/[id]/leaderboard` 순위표(모두)

```
순위  이름     점수  풀이 시간(초)
[leaderboard-row] [rank]1 [name]응시자1 [score]5 [elapsed]42
```

- 데이터는 `qz_leaderboard`. `rank`, `score`, `elapsed` 칸에는 숫자만 둔다. 단위는 머리글에만 쓴다.
- 행이 없으면 「아직 순위가 없습니다」.

#### `/contests/[id]/attempts` 응시 목록(그 대회 출제자)

```
이름  시작  제출  점수  지각  화면 이탈
응시자1  09:01:05  09:03:40  4  아니오  [leave-count]2
```

- 데이터는 `qz_contest_attempts`. `leave-count`에는 숫자만 둔다.
- 그 대회 출제자가 아니면 표 없이 「막힘: 이 대회의 출제자만 할 수 있습니다」를 `result`에 보인다.

### 5.3 역할·상태별 표시 규칙(R-41)

| 금지한 동작 | 화면 방식 | 막는 곳 |
|---|---|---|
| 출제자·외부인의 응시 시작 | `start-attempt` 숨김 | `qz_start_attempt` |
| 응시자·외부인의 대회 개최 | `contest-new` 숨김, `/contests/new` 칸 숨김 | RLS `qz_contests_insert_setter` |
| 남의 대회에 문항·자료 넣기 | 양식 숨김 | RLS `qz_questions_*_own`, `qz_sources_*_own` |
| 승인한 문항 다시 승인 | `question-approve` 숨김(공고 2.6.5항) | `qz_approve_question` 4단계 |
| 규칙에 어긋난 초안 승인 | 단추는 보이고, 누르면 「막힘: …」 | `qz_approve_question` 5~10단계 |
| 시작 뒤 문항·시각·자료 변경 | 양식과 단추 숨김 | 트리거 3개, 승인 함수 |
| 두 번째 응시 | `start-attempt` 대신 「이어 풀기」나 `my-answers-link` | `qz_start_attempt` 6·8단계 |
| 두 번째 제출 | 제출 뒤 문항과 `submit-answers` 숨김 | `qz_submit_attempt` 3단계 |
| 승인 문항 수가 맞지 않는 대회 응시 | 단추는 보이고, 누르면 「막힘: …」 | `qz_start_attempt` 7단계 |
| 남의 응시 목록 보기 | 링크 숨김, 들어오면 「막힘: …」 | `qz_contest_attempts` |
| 역할 바꾸기 | 역할 선택 화면에 다시 들어올 수 없음 | `qz_set_role`, 권한, 트리거 |

---

## 6. 로그인

### 6.1 이메일·비밀번호(채점용)

1. 첫 화면 양식 → 서버 액션 `signInWithPassword`(publishable 키). `@supabase/ssr`이 세션을 쿠키에 쓴다.
2. 성공하면 `/`로 간다. 프로필이 없으면 레이아웃이 `/onboarding`으로 보낸다.
3. 실패하면 `result` 「막힘: 이메일이나 비밀번호가 맞지 않습니다」. 어느 쪽이 틀렸는지는 알리지 않는다.

이메일 가입 화면은 없다(PRD 2.2절).

### 6.2 깃허브

1. `login-github`는 서버 액션을 부르는 단추다. 서버 액션은 `signInWithOAuth({ provider: 'github', options: { redirectTo: NEXT_PUBLIC_SITE_URL + '/auth/callback?next=/' } })`로 깃허브 인증 주소를 받아 그리로 보낸다(PKCE. 검증 값은 `@supabase/ssr`이 쿠키에 둔다).
2. 깃허브 인증 → Supabase(`https://utitmptntcphnlxdotol.supabase.co/auth/v1/callback`) → `redirectTo`로 돌아온다.
3. `/auth/callback`(route handler):
   - `code`로 `exchangeCodeForSession`을 한다. 실패하면 `/?login=failed`로 보낸다.
   - **돌아갈 주소 검사(R-54, S-11):** `next`가 `/`로 시작하고, `//`나 `/\`로 시작하지 않고, `new URL(next, SITE_URL).origin === new URL(SITE_URL).origin`일 때만 쓴다. 아니면 `/`다.
   - 리디렉트 주소는 요청의 `Host` 헤더가 아니라 `NEXT_PUBLIC_SITE_URL`로 만든다.
4. 프로필이 없으면 `/onboarding`으로 간다.

### 6.3 Supabase·깃허브 설정(제출자가 대시보드에서)

| 곳 | 값 |
|---|---|
| Supabase Auth → URL Configuration → Site URL | 배포 주소(`https://….vercel.app`) |
| 〃 Redirect URLs | `배포 주소/auth/callback`, `http://localhost:3000/auth/callback` |
| Supabase Auth → Providers → GitHub | 깃허브 OAuth 앱의 Client ID·Secret(대시보드에만 넣음) |
| 깃허브 OAuth 앱 → Authorization callback URL | `https://utitmptntcphnlxdotol.supabase.co/auth/v1/callback` |
| Supabase Auth → Email | 이메일 확인 켬(S-12). 채점용·시험용 계정은 대시보드에서 「Auto Confirm」으로 만듦 |

### 6.4 역할 선택

`/onboarding`(5.2절). 깃허브 사용자도 이메일 사용자도 같은 화면을 쓴다. 채점용 계정은 프로필이 미리 있어 이 화면을 거치지 않는다.

### 6.5 로그아웃

`logout` → 서버 액션 `signOut` → `/`.

### 6.6 세션 갱신

`middleware.ts`가 요청마다 `@supabase/ssr`로 세션 쿠키를 갱신한다. 서버 코드는 사용자를 `auth.getUser()`로 확인한다(토큰을 인증 서버에 물어 확인).

### 6.7 주소 하나로 모으기

Vercel은 Production 배포를 여러 주소(제출할 주소, 배포마다의 해시 주소, 브랜치 주소)로 보여 준다. 다른 주소로 들어오면 깃허브 로그인의 PKCE 쿠키가 콜백 주소와 어긋나 로그인이 실패한다. 그래서 `middleware.ts`가 맨 먼저 아래를 한다(D-15).

- `VERCEL_ENV === 'production'`이고 요청의 호스트가 `NEXT_PUBLIC_SITE_URL`의 호스트와 다르면, 같은 경로로 `NEXT_PUBLIC_SITE_URL`에 308로 보낸다.
- Preview·로컬에서는 보내지 않는다.

제출하는 배포 주소(공고 4.1절 2번)는 `NEXT_PUBLIC_SITE_URL`과 같은 값이다.

---

## 7. 한국 시각

### 7.1 읽기(T-07, C-13)

`lib/kst.ts`의 `parseKstInput(s: string): string`이 서버 액션에서 시각 칸의 글을 읽는다. Vercel 서버의 시간대(UTC)와 브라우저 시간대에 기대지 않는다. **`new Date("2026-12-15T09:00")`처럼 시간대 없는 글을 Date로 바꾸는 코드는 쓰지 않는다**(서버 시간대로 읽히기 때문).

1. 앞뒤 공백을 뺀다.
2. 정규식 `^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?$`에 맞아야 한다. 아니면 「막힘: 시각 형식이 맞지 않습니다」.
3. 연·월·일·시·분·초 범위를 검사한다. 날짜는 `Date.UTC`로 만들어 다시 꺼낸 값이 같은지로 「2월 30일」 같은 것을 거른다.
4. 시간대가 없으면 `+09:00`을 붙인다. 있으면(`+09:00`, `Z` 등) 그대로 쓴다.
5. `YYYY-MM-DDTHH:MM:SS+09:00`(또는 받은 시간대) 글로 돌려준다. 이 글을 그대로 DB에 보낸다. Postgres의 timestamptz가 시간대를 붙여 읽으므로 서버 시간대와 상관이 없다.

| 들어온 글 | DB에 보내는 글 |
|---|---|
| `2026-12-15T09:00`(datetime-local) | `2026-12-15T09:00:00+09:00` |
| `2026-12-15T09:00:00`(datetime-local, 초 포함) | `2026-12-15T09:00:00+09:00` |
| `2026-12-15T09:00:00+09:00`(글 칸) | `2026-12-15T09:00:00+09:00` |
| `2026-12-15T00:00:00Z` | `2026-12-15T00:00:00Z`(= 한국 09:00) |

칸은 `datetime-local`로 두므로 채점 프로그램은 첫 형식을 넣는다. 두 번째·세 번째 형식도 같은 함수가 받는다.

### 7.2 보이기

`formatKst(iso)`가 `Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', … })`로 `2026-12-15 09:00`처럼 보이고, 화면에 「한국 시각」을 함께 적는다.

대회를 고치는 화면은 두지 않는다(D-14). `qz_contests`의 update 권한은 DB에 남겨 두고, 시작 전·후 규칙(R-10, R-14)은 트리거가 지킨다. 채점자가 직접 update를 보내도 같은 규칙이 걸린다.

### 7.3 시험

`parseKstInput`은 서버 시간대를 `TZ=UTC`, `TZ=America/Los_Angeles`로 바꿔 돌려도 결과가 같아야 한다(9.2절).

---

## 8. AI 초안

### 8.1 경로

`POST /api/ai-draft`(route handler, `runtime = 'nodejs'`, `export const maxDuration = 30`)

요청 본문: `{ "contestId": "uuid", "sourceText": "…" }`

처리 순서:

1. 메서드가 POST가 아니면 405. `Origin` 머리글이 없거나, 그 요청이 들어온 주소의 origin(`https://` + `Host`)과 다르면 403(S-08). 같은 사이트에서 보낸 요청만 받는다는 뜻이다. Production에서는 6.7절 때문에 이 origin이 늘 `NEXT_PUBLIC_SITE_URL`이다.
2. 본문이 64KB를 넘거나(길이를 밝히지 않은 본문도 읽으면서 64KB를 넘는 순간 끊는다. REVIEW-1 S-09) JSON이 아니거나 `sourceText`가 20000자를 넘으면 400(S-09).
3. `auth.getUser()`로 로그인 확인. 없으면 401(S-07).
4. `qz_ai_take_quota(contestId)`. 막히면 「막힘: …」으로 끝낸다(출제자·자기 대회·시작 전·횟수). 막힌 요청이 저장된 자료를 바꾸지 않도록 자료 저장보다 먼저 한다(2026-12-10, REVIEW-1 S-07에서 4·5번 순서를 바꿈).
5. 사용자 토큰으로 `qz_contest_sources`에 `sourceText`를 저장(upsert)한다. 트리거와 RLS가 그대로 걸린다(R-14). 막히면 「막힘: …」으로 끝낸다. 이때는 4번에서 쓴 횟수 1회가 돌아오지 않는다. 출제자·자기 대회·시작 전은 4번이 먼저 걸러 내므로, 여기서 막히는 것은 사실상 승인 문항의 근거를 지우는 자료(`QZ_SOURCE_BREAKS_EVIDENCE`)뿐이다.
6. 오픈라우터를 부른다(8.2~8.3절). 모두 실패하면 「실패」로 끝낸다.
7. 받은 초안을 검증하고(8.4절) 사용자 토큰으로 `qz_questions`에 insert한다(`origin = 'ai'`, `approved`는 트리거가 false로). insert가 막히면 「막힘: …」.
8. 응답: `{ "ok": true, "count": 3 }` 또는 `{ "ok": false, "kind": "실패" | "막힘", "message": "…" }`

화면은 응답을 `result`로 보인다.

- 성공: 「완료: AI 초안 3개를 만들었습니다. 승인 전에 기준·근거·출처를 확인하세요」
- 실패: 「실패: AI 초안을 만들지 못했습니다. 아래 칸에 직접 넣어 주세요」, 그리고 `question-body`로 스크롤하고 초점을 옮긴다(R-44)
- 막힘: 「막힘: …」(4.8절)

### 8.2 모델 목록과 순서

`lib/server/openrouter.ts`의 상수다. 2026-12-08에 `https://openrouter.ai/api/v1/models`에서 무료 모델(12개)을 조회해 고른 것이다.

| 순서 | 모델 | 고른 까닭 |
|---|---|---|
| 1 | `nvidia/nemotron-3.5-super-vl:free` | `structured_outputs` 지원. 2026-12-09 실측에서 유일하게 25초 안에 초안을 줌(19.5초) |
| 2 | `google/gemma-4-31b-it:free` | `response_format`(JSON) 지원, 한국어 문장 생성. 2026-12-09 실측 429 |
| 3 | `google/gemma-4-26b-a4b-it:free` | 2와 같은 계열의 가벼운 모델. 2026-12-09 실측 429 |
| 4 | `openrouter/free` | 오픈라우터가 그때 쓸 수 있는 무료 모델을 고름. 위 모델이 사라져도 남는 마지막 예비 |

- 무료 모델은 자주 바뀐다. 마감 전(12/14)에 이 목록을 다시 조회해 사라진 모델을 바꾼다. 마감 뒤에는 바꿀 수 없으므로, 채점 때 모델이 사라져 404가 나도 다음 모델로 넘어가고 끝까지 안 되면 「실패」를 보인다. 「실패」를 알리고 손 칸을 안내하는 것도 기본 기능 ⑧을 만족한다.
- 크레딧을 산 적이 없는 계정은 무료 모델이 하루 50회, 분당 20회로 제한된다(오픈라우터 문서 「Free usage limits」). `qz_ai_take_quota`(10분에 5회)는 이 한도를 남이 써 버리지 못하게 하는 장치이기도 하다.
- 오픈라우터의 `models` 배열(자체 예비) 기능은 쓰지 않는다. chat completions에서의 동작을 문서로 확인하지 못했고, 시간 상한을 우리가 직접 지켜야 하기 때문이다.

### 8.3 시간 상한과 실패 처리

- 시작할 때 `deadline = Date.now() + 25000`을 정한다(R-44).
- 모델마다 `AbortController`로 `min(22000, deadline - now)` 밀리초를 준다(2026-12-09에 10000에서 바꿈. nemotron이 19.5초 걸리고, 429는 0.5초 안에 끝나 예비 모델에 시간이 남는다). 남은 시간이 1초 미만이면 남은 모델을 부르지 않는다.
- 다음 모델로 넘어가는 경우: 404, 408, 429, 5xx, 400(그 모델이 `response_format`을 받지 않는 경우 등), 시간 초과, 네트워크 오류, 응답이 8.4절 검증을 하나도 통과하지 못함.
- 바로 「실패」로 끝내는 경우: 401, 402, 403(키나 계정 문제라 다른 모델도 같다).
- 25초 안에 성공한 모델이 없으면 「실패」.
- `maxDuration = 30`은 25초 상한에 DB 저장 시간을 더한 값이다. Vercel Hobby는 Fluid compute에서 최대 300초까지 허용한다(Vercel 문서 「Duration limits」, 2026-12-08 확인). 그래서 30초 설정이 가능하다.
- 서버 로그에는 모델 이름, 상태 코드, 걸린 시간만 남긴다. 키와 자료 원문은 남기지 않는다.

### 8.4 요청과 응답 형식

- 요청: `model`, `messages`(시스템 지시 + 자료), `response_format: { type: 'json_object' }`, `temperature: 0.4`, `max_tokens: 2000`, `reasoning: { enabled: false }`(2026-12-09 더함: nemotron이 생각에 2000토큰을 다 써 답이 비었다. 끄면 2.2초). 머리글 `Authorization: Bearer ${OPENROUTER_API_KEY}`, `HTTP-Referer: NEXT_PUBLIC_SITE_URL`, `X-Title: quiz-contest`.
- 시스템 지시(요지): 자료만으로 4지선다 문항 3개를 만든다. 형식은 `{"questions":[{"body","choices":[4개],"correct":1~4,"evidence":"자료에서 그대로 따온 한 문장","evidence_source":"자료의 출처","criterion":"최상급 표현이 있을 때의 판단 기준, 없으면 빈 글"}]}`. 자료에 없는 내용은 쓰지 않는다.
- 검증: 문항마다 `body` 1~1000자, `choices` 길이 4이고 원소가 1~200자 글, `correct`는 1~4 정수, `evidence`·`evidence_source`·`criterion`은 글(없으면 빈 글)이며 상한 이하. 통과한 것만 최대 3개 넣는다. AI가 보낸 그 밖의 필드(예: `approved`)는 무시한다.
- 품질은 검사하지 않는다(R-50). 근거가 자료에 없으면 승인 때 DB가 막는다.

---

## 9. 시험 구조

시험 코드는 모두 맨 위 `tests/`에 둔다. 시험 도구의 설정 파일도 `tests/` 안에 둔다(`tests/vitest.config.ts`, `tests/playwright.config.ts`). 그래야 「문서」로 분류되어 마감 뒤에 고쳐도 앱 코드 변경이 아니다(공고 3.2절 1번). 시험 도구 패키지(`vitest`, `@playwright/test`)는 `package.json`의 devDependencies에 마감 전에 넣는다.

### 9.1 DB 직접 요청 시험(`tests/db/`)

채점자가 publishable 키로 직접 보내는 요청을 흉내 낸다. 「어디서 막는지」가 DB인 규칙은 모두 여기서 확인한다(PRD 10.2절).

- 도구: Vitest + `@supabase/supabase-js`. 일부는 `fetch`로 PostgREST에 직접 보낸다(`select=*`, 관계 끌어오기 `select=*,qz_questions(*)`, 숨긴 열 지정 등).
- 클라이언트: anon 1개, 계정마다 1개(`signInWithPassword`로 토큰을 받음). 계정은 채점용 5개(출제자1·2, 응시자1~3)와 역할 없는 시험용 계정 2개(9.4절).
- 시험 이름에 규칙 ID를 넣는다. 예: `R-30 anon은 correct_choice를 select할 수 없다`.
- 각 시험은 「막힘」과 함께 「정상 동작」도 확인한다(허점 점검은 관련 기본 기능이 동작할 때만 인정, PRD 10.2절).
- 도우미(`tests/helpers/`):
  - `makeContest(setter, { startsInSec, minutes })`: `qz_server_now()` 기준으로 시작 시각을 잡고 대회를 만든다. 제목은 `[시험] …`으로 시작한다.
  - `addApproved(setter, contestId, n)`: 자료를 넣고 규칙을 지키는 문항 n개를 넣어 승인한다.
  - `waitUntilDb(t)`: `qz_server_now()`가 t를 넘을 때까지 기다린다.
- 시간이 걸리는 것끼리 묶는다.

| 묶음 | 기다림 | 예 |
|---|---|---|
| `fast` | 없음 | 역할, 열 권한, RLS, 시작 전 규칙, 승인 검사, 순위표 형식 |
| `live` | 시작까지 약 20초 | 응시 시작·제출·이어 풀기·이탈·시작 뒤 잠금 |
| `slow` | 5분~11분 | 지각(300초 초과), 종료 뒤 제출, 정답 공개 시각 앞뒤 |

`slow`는 대회 하나에 여러 응시자를 두어 한 번 기다릴 때 여러 규칙을 함께 본다. 실행은 `npx vitest --config tests/vitest.config.ts --project fast`처럼 묶음별로 한다.

### 9.2 단위 시험(`tests/unit/`)

`lib/kst.ts`(7.3절), `lib/db-errors.ts`, AI 응답 검증, 콜백의 돌아갈 주소 검사를 Vitest로 시험한다. 시간대는 `process.env.TZ`를 바꿔 돌린다.

### 9.3 화면 시험(`tests/e2e/`, Playwright)

- 대상 주소는 `TEST_BASE_URL`(로컬 또는 배포 주소).
- 묶음
  - `basic.spec.ts`: 기본 기능 8가지를 채점 순서대로(출제자1 개최 → 자료·문항 5개 넣고 승인 → 응시자 응시·제출(「제출」) → 내 답안 → 순위표 → 외부인 순위표 → `login-github`가 `github.com`으로 가는지 → `ai-draft`가 초안이나 「실패」를 내는지).
  - `testids.spec.ts`: 화면마다 공고 2.6.11항의 점검 코드를 `page.evaluate`로 돌려, 있어야 할 표지가 ①에 모두 있고 ②에는 `question-unapprove`만 있는지 본다.
  - `kst.spec.ts`: `contest-starts`에 `2026-12-15T09:00` 형식을 넣고, 대회 화면의 시각과 DB 값(`qz_contests.starts_at`)이 한국 09:00인지 본다.
  - `late.spec.ts`: 응시를 시작하고 315초 뒤 응시 화면에 다시 들어와 문항이 보이고, 답을 골라 내면 「지각」이 나오며 순위표에 없는지 본다(R-21, R-22, R-36).
  - `display.spec.ts`: 역할별 숨김(5.3절)과 공개 전 `my-answer-row`의 금지 낱말(R-32).
- 깃허브 로그인은 인증 화면까지만 본다. 깃허브 계정 비밀번호를 쓰지 않는다.
- 보고서 3.3절 4번의 「Playwright MCP로 배포 앱 기능을 시험한 대화 화면」은 이 시험과 별도로 클로드 세션에서 Playwright MCP로 만든다.

### 9.4 계정과 비밀 값

- 시험이 읽는 값은 `.env.test.local`(커밋하지 않음)에 제출자가 넣는다. 변수 이름만 정한다.
  - `TEST_BASE_URL`, `TEST_SUPABASE_URL`, `TEST_SUPABASE_PUBLISHABLE_KEY`
  - `QZ_SETTER1_EMAIL`, `QZ_SETTER1_PASSWORD`, `QZ_SETTER2_…`, `QZ_PLAYER1_…`~`QZ_PLAYER3_…`
  - `QZ_NOROLE1_EMAIL`, `QZ_NOROLE1_PASSWORD`, `QZ_NOROLE2_…`
- **역할 없는 시험용 계정 2개**는 제출자가 Supabase 대시보드에서 확인된 상태로 만든다(2026-12-08 제출자 결정). 실제 사람의 이름은 쓰지 않는다.
  - 1번: 역할을 한 번 정하고, 두 번째 요청과 역할 바꾸기가 막히는지 본다(R-03, R-04).
  - 2번: 역할 설정 요청 두 개를 동시에 보내 하나만 성공하는지 본다(R-03).
  - 시험 뒤에는 이 계정들의 역할이 정해진다. 다시 시험하려면 제출자가 대시보드 SQL로 두 계정의 `qz_profiles` 행을 지운다. 시험은 시작할 때 역할이 이미 있으면 이 안내를 출력하고 건너뛴다.
- 시험은 채점 대상 Supabase 프로젝트에 대회와 응시를 남긴다. 공고 4.2절 1번이 「미리 개최한 대회와 응시는 남아 있어도 됨」이라 했으므로 지우지 않는다. 제목의 `[시험]`으로 구별한다.
- 시험 출력(명령과 원문)은 보고서 증거로 쓸 수 있게 그대로 둔다.

---

## 10. 서브에이전트와 스킬(공고 3.3절 3번)

**나누는 원칙:** 서브에이전트는 **판단**을 맡긴다. 만든 사람과 다른 맥락에서 규칙 위반을 찾는 검토자다. 결과는 「지적 목록」이고, 받아들일지는 사람과 메인 세션이 실행한 확인으로 정한다. 스킬은 **정해진 절차**를 맡긴다. 같은 순서로 같은 명령을 돌려 원문 출력을 남기는 일이다. 스킬은 커스텀 명령어(공고 3.2절 7번)도 된다.

### 10.1 서브에이전트(`.claude/agents/`)

| 파일 | 맡는 일 | 쓸 수 있는 도구 |
|---|---|---|
| `db-policy-reviewer.md` | `db/migrations/`와 실제 DB(Supabase MCP의 읽기 도구)를 읽고, 4.10절 대응표의 각 행이 실제 객체로 막히는지 검토한다. 빠진 권한 거두기, `search_path` 없는 definer 함수, RLS 없는 테이블을 찾는다 | Read, Grep, Glob, Supabase MCP `list_tables`·`get_advisors`·`list_migrations`(모두 읽기 전용). `execute_sql`은 select만으로 묶을 수 없어 주지 않는다. 정책·권한 내용은 메인 세션이 내보낸 `db/schema.sql`을 읽는다(PLAN 과제 7.1) |
| `security-reviewer.md` | 앱 코드의 변경을 읽고 비밀 값 노출(`NEXT_PUBLIC_`, 클라이언트 컴포넌트의 키), 오픈 리디렉트, CSRF, XSS, `select('*')`, 오류 원문 노출을 찾는다 | Read, Grep, Glob |
| `ui-rules-reviewer.md` | 화면 코드를 공고 2.4절·2.6절과 대조한다. 표지 철자·위치, `result` 첫 낱말, 공개 전 `my-answer-row`의 금지 낱말, `start-attempt`와 「이어 풀기」 구별 | Read, Grep, Glob |
| `attack-designer.md` | PRD 5·6장의 「어떻게 어길 수 있는지」를 바탕으로 `tests/db/`에 빠진 공격 시험을 제안한다. 코드를 고치지 않고 시험 목록만 낸다 | Read, Grep, Glob |

모두 읽기 전용이다. 고치는 것은 메인 세션이 하고, 지적을 받아들이기 전에 직접 실행한 결과(시험 출력, MCP 결과)로 확인한다(공고 3.3절 5번 「리뷰어의 지적 인용만으로는 증거가 아님」).

### 10.2 스킬(`.claude/skills/`)

| 스킬 | 하는 일 |
|---|---|
| `db-apply` | 새 마이그레이션 파일을 Supabase MCP `apply_migration`으로 적용 → `get_advisors`(security) → `list_tables`(verbose)로 결과를 보이고, 출력 원문을 남긴다 |
| `db-export` | 현재 테이블·제약·정책·함수·트리거·권한을 SQL로 내보내 `db/schema.sql`을 만들고, 커밋한 판과의 차이를 보인다(R-55) |
| `attack-test` | `tests/db`의 `fast`, `live`, `slow` 묶음을 차례로 돌리고, 실패한 시험과 출력 원문을 규칙 ID별로 정리한다 |
| `testid-check` | Playwright로 화면마다 표지 점검 코드를 돌려 ①·② 줄을 출력한다 |
| `secret-scan` | 12장의 검사를 작업 트리, 커밋 이력, 빌드 결과(`.next/static`)에 돌린다 |
| `final-check` | 마감 전 점검표: 모델 목록 재조회, advisors, `db-export` 차이, Vercel 환경 변수 이름, DB 일시정지 여부, `final` 태그 절차(공고 4.1절 4번) |

---

## 11. Vercel 환경 변수

값은 Vercel 대시보드와 로컬 `.env.local`(커밋하지 않음)에만 둔다. 이 문서에는 이름만 적는다.

| 이름 | 쓰는 곳 | 브라우저로 가는가 | 비고 |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | 서버(클라이언트 만들기) | 예(공개해도 되는 값) | `https://utitmptntcphnlxdotol.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 서버 | 예(공개해도 되는 값) | publishable 키 |
| `NEXT_PUBLIC_SITE_URL` | 콜백, Origin 검사, 오픈라우터 머리글 | 예 | 배포 주소. 로컬은 `http://localhost:3000` |
| `OPENROUTER_API_KEY` | `lib/server/openrouter.ts`만 | **아니오** | Vercel에서 Sensitive로 표시 |
| `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA` | 바닥의 `build-sha` | 예 | Vercel 시스템 변수. 「Automatically expose System Environment Variables」가 켜져 있어야 함 |

두지 않는 것: Supabase secret 키, DB 비밀번호, `DATABASE_URL`.

---

## 12. 비밀 값 관리(R-53, S-05)

- `.gitignore`에 `.env*`(단, `.env.example`은 예외로 두고 이름만 적음), `.vercel`, `node_modules`, `.next`, 대화 기록 zip(`session-export-*.zip`)을 넣는다.
- 오픈라우터 키를 읽는 파일은 `lib/server/openrouter.ts` 하나이고, 첫 줄이 `import 'server-only'`다. 클라이언트 컴포넌트가 이 파일을 불러오면 빌드가 실패한다.
- **커밋 전 검사:** 저장소에 `.githooks/pre-commit`을 두고 `git config --local core.hooksPath .githooks`로 켠다. 스테이지된 내용에서 아래 무늬를 찾으면 커밋을 멈춘다.
  - `sb_secret_`, `service_role`, `sk-or-v1-`, `postgres://`, `postgresql://`, `OPENROUTER_API_KEY=` 뒤에 값이 있는 줄
- 스킬 `secret-scan`은 같은 무늬를 커밋 이력 전체(`git log -p`)와 빌드 결과(`.next/static`)에서도 찾는다. 마감 전 `final-check`에서 돌린다.

---

## 13. 빌더에게 맡기는 것

- 화면의 꾸밈(색, 글꼴, 간격). 단, 표지와 글자 규칙(5장)은 지킨다.
- Next.js와 패키지의 판. 구현 계획에서 정하고 잠금 파일로 고정한다.
- 정책 SQL과 함수 본문의 세부 문법. 이 문서의 조건과 검사 순서를 따른다.
- 시험 파일의 세부 나누기. 9장의 묶음과 규칙 ID 이름 붙이기는 지킨다.
- 서브에이전트와 스킬 파일의 문장.

---

## 14. 알려진 한계

- 브라우저가 이탈 신호를 보내지 않으면 기록할 수 없다(R-28). 새로 고침 중의 hidden 신호를 빼는 방법도 브라우저마다 조금 다를 수 있다.
- 다른 기기로 하는 검색은 막을 수 없다(PRD 2.2절).
- 무료 모델이 채점 때 모두 막히면 AI 초안은 「실패」가 된다. 이것은 기본 기능 ⑧의 실패 경로로 처리된다.
- `now()`는 트랜잭션 시작 시각이다. 한 요청이 아주 짧은 순간 시각 경계에 걸칠 수 있으나, 승인과 응시 시작은 대회 행 잠금으로 서로 엇갈리지 않게 했다(4.5절).

---

## 15. 이 문서에서 정한 것(제출자 확인 필요)

PRD에 없어서 이 문서에서 정한 것이다. 틀리면 알려 주세요.

| ID | 결정 | 까닭 |
|---|---|---|
| D-01 | `qz_profiles` 행이 있으면 역할을 정한 사용자다. 역할 없는 사용자는 행이 없다. 그래서 `role`은 NOT NULL | 역할 설정을 「행 만들기 한 번」으로 만들어, PK 하나로 동시 요청을 막는다 |
| D-02 | 응시 화면은 제한 시간이 지나도 자동 제출하지 않는다 | 채점 프로그램이 약 315초 뒤 다시 들어와 미제출 상태에서 답을 낸다(R-22). 300초에 자동으로 내면 이 시험이 깨진다 |
| D-03 | 출제자는 숨긴 열(정답, 기준, 근거, 출처)을 `qz_setter_questions` 함수로만 읽는다 | R-30의 열 권한을 그대로 지키면서 출제자 화면을 그린다 |
| D-04 | 응시 관련 함수는 응시 ID 대신 대회 ID를 받고 `auth.uid()`로 응시를 찾는다 | 남의 응시 ID를 넣는 공격을 없앤다(R-34) |
| D-05 | `/login` 화면은 두지 않고 로그인 칸은 첫 화면에만 둔다 | T-01은 둘 중 하나면 된다. 경로가 줄면 시험할 곳도 준다 |
| D-06 | 승인 취소 단추에 `question-unapprove` 표지를 붙인다 | 공고 2.6.5항 「승인 취소 단추를 두면 다른 표지를 붙임」을 글자 그대로 따랐다. 표지 점검 ② 줄에 나오지만 오타가 아니다 |
| D-07 | `ai-draft`를 누르면 `source-text`의 글을 먼저 자료로 저장한 뒤 초안을 만든다 | 「source-text의 자료로 초안을 만든다」(2.6.4항)와 「근거는 저장된 자료에 있어야 승인」(R-46)을 함께 지키려면, 초안을 만든 자료와 저장된 자료가 같아야 한다 |
| D-08 | AI 초안은 한 번에 3개, 출제자마다 10분에 5회까지 | 오픈라우터 무료 한도(하루 50회)를 다른 사람이 다 써 버려 채점 때 「실패」가 나지 않게 한다 |
| D-09 | 초안은 빈 선택지·같은 선택지·빈 근거도 저장되고, 승인에서 막는다 | 초안을 고쳐 가며 채울 수 있게 한다. 공고도 「승인할 수 없게」라고만 했다 |
| D-10 | 공개 뒤에도 `qz_my_answers`는 맞고 틀림(`is_correct`)을 돌려주지 않고, 두 선택지 글자만 돌려준다 | 공고가 요구한 것은 「자기 답안과 정답을 함께」 보는 것이다. 돌려주는 값이 적을수록 실수할 곳이 준다 |
| D-11 | 대회 목록은 시작 시각이 늦은 순이다 | 채점이 새로 만든 대회가 위에 온다 |
| D-12 | 시험 설정 파일을 `tests/` 안에 둔다 | 마감 뒤 시험을 고쳐도 「앱 코드」 변경이 되지 않는다(공고 3.2절 1번) |
| D-13 | 모든 제약에 이름을 붙이고, 화면 문구를 제약 이름으로 고른다 | DB 오류 원문을 화면에 보이지 않으면서도 무엇이 막혔는지 알려 준다(S-10) |
| D-14 | 대회를 고치는 화면은 두지 않는다. DB의 update 권한과 트리거는 둔다 | 공고와 PRD에 고치는 화면 요구가 없다. 화면이 없어도 직접 update는 올 수 있으므로 DB 규칙은 그대로 둔다 |
| D-15 | Production에서 제출 주소가 아닌 주소로 들어오면 제출 주소로 보낸다 | 깃허브 로그인이 다른 주소에서 시작되면 PKCE 쿠키가 어긋나 실패한다 |
| D-16 | `question-correct`는 1~4를 고르는 `<select>`다 | 공고 2.6.4항이 「넣거나 고름」 둘 다 허용한다. 잘못된 값이 들어가지 않는 쪽을 골랐다 |
| D-17 | `qz_contest_sources`의 `contest_id`에도 update 권한을 주고, 바꾸는 것은 트리거로 막는다 | 자료 저장을 upsert 한 번으로 하기 위해서다(4.3절) |
