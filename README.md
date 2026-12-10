# 공정한 온라인 퀴즈 대회

4지선다 퀴즈 대회를 열고 응시하는 웹 앱이다. Next.js(App Router), Supabase, Vercel로 만들었다.

## 앱 주소

https://quiz-contest-final.vercel.app

## 역할별 쓰는 법

**출제자(setter)**
1. 로그인한 뒤 역할을 「출제자」로 고르고, 첫 화면에서 대회(제목, 시작·종료 시각)를 연다.
2. 대회 화면에서 자료를 저장하고 문항을 넣는다. 「AI 초안」 단추로 자료에서 초안을 받을 수도 있다. 문항마다 근거 문장(자료에 있는 문장)과 출처를 적은 뒤 승인한다. 시작 전에 5~20문항을 승인해야 한다.
3. 대회가 시작되면 문항은 잠긴다. 대회 화면의 「응시 목록」에서 응시자마다 점수, 지각 여부, 화면 이탈 횟수를 본다.

**응시자(player)**
1. 로그인한 뒤 역할을 「응시자」로 고르고, 진행 중인 대회에 들어가 「응시 시작」을 누른다.
2. 시작한 때부터 5분 안에 답을 골라 제출한다. 문항과 선택지 순서는 응시자마다 다르다. 5분이 지나 제출하면 지각으로 0점이 된다.
3. 제출한 뒤 「내 답안」에서 고른 답을 본다. 정답은 대회가 끝나고 5분 뒤에 공개된다.

**외부인(로그인하지 않음)**
- 첫 화면에서 대회 목록을 보고, 대회 화면에서 순위표(점수 높은 순, 같으면 걸린 시간 짧은 순)를 본다. 문항과 답은 볼 수 없다.

## 접근 제한 방식

**강의 8장 방식**이다. 앱의 DB 요청은 Next 서버가 publishable 키와 그 사용자의 로그인 토큰으로 보낸다. 브라우저 코드에는 Supabase 클라이언트가 없지만, publishable 키는 공개 값이라 누구든 개발자 도구에서 자기 토큰으로 DB에 직접 요청할 수 있다. 그래서 규칙은 RLS, 열 권한, 함수, 트리거가 막는다. secret 키는 앱에서 쓰지 않는다.

- 모든 `qz_` 테이블에 RLS를 켰다. 정책은 자기 행(자기 응시, 자기 대회의 문항·자료)만 열어 준다.
- 역할(anon, authenticated)에는 필요한 열에만 권한을 주었다. 예: 응시자는 `qz_questions`를 직접 읽을 수 없다.
- 응시 시작, 제출과 채점, 승인, 순위표처럼 규칙이 얽힌 일은 `security definer` DB 함수(`qz_start_attempt`, `qz_submit_attempt`, `qz_approve_question`, `qz_leaderboard` 등)가 서버 시각 `now()`로 판정한다.
- 대회가 시작된 뒤 문항·자료 바꾸기, 제출한 응시 바꾸기, 역할 바꾸기는 트리거가 막는다.
- 그래서 화면, Next 서버, 직접 보낸 요청이 모두 같은 DB 규칙을 지난다. 전체 정의는 [`db/schema.sql`](db/schema.sql)에 있다.

## 바꾼 DB 구조(공고 2.7.3항 대비)

2.7.3항의 테이블과 열 이름은 그대로 두고(`qz_profiles.role` 포함), 아래만 더했다.

**더한 테이블**

| 테이블 | 쓰임 |
|---|---|
| `qz_contest_sources` | 대회의 자료(출제자만 읽고 씀). 대회마다 한 행, 20,000자 이하 |
| `qz_attempt_items` | 응시마다 문항 순서(`position`)와 선택지 순서(`choice_order`). 응시 시작 때 무작위로 정한다 |
| `qz_ai_requests` | AI 초안 요청 기록. 출제자마다 10분에 5번으로 제한하는 데 쓴다 |

**더한 열**

| 열 | 쓰임 |
|---|---|
| `qz_questions.criterion` | 판단 기준(「가장」, 「최초」 같은 말이 있으면 승인 전에 필수) |
| `qz_questions.evidence` | 근거 문장(자료 안에 있어야 승인됨) |
| `qz_questions.evidence_source` | 근거의 출처 |
| `qz_questions.origin` | `manual` 또는 `ai`(AI 초안에서 왔는지) |
| `qz_questions.created_at` | 문항 목록 순서 |
| `qz_attempts.is_late` | 제한 시간(5분)을 넘겨 제출했는지 |
| `qz_attempts.leave_count` | 응시 중 화면을 떠난 횟수 |
| `qz_profiles.created_at`, `qz_contests.created_at` | 만든 시각 |

판단 기준, 근거 문장, 근거의 출처는 `qz_questions`의 세 열에, 대회의 자료는 `qz_contest_sources.body`에 저장한다.

## 문서

| 문서 | 경로 |
|---|---|
| 요구사항(PRD) | [`docs/PRD.md`](docs/PRD.md) |
| 설계 | [`docs/DESIGN.md`](docs/DESIGN.md) |
| 구현 계획 | [`docs/PLAN.md`](docs/PLAN.md) |
| 시험 계획 | [`docs/TEST-PLAN.md`](docs/TEST-PLAN.md) |
| DB 정의(내보낸 것) | [`db/schema.sql`](db/schema.sql) |
| 작업 규칙 | [`CLAUDE.md`](CLAUDE.md) |
| 서브에이전트, 스킬 | `.claude/agents/`, `.claude/skills/` |

## 로컬에서 돌리기와 시험

환경 변수 이름은 [`.env.example`](.env.example)에 있다. 값은 `.env.local`(앱)과 `.env.test.local`(시험)에 넣고 커밋하지 않는다.

```powershell
npm install
npm run dev
```

시험은 맨 위 `tests/`에 있다.

```powershell
npx vitest run -c tests/vitest.config.ts --project unit
npx vitest run -c tests/vitest.config.ts --project db-fast
npx playwright test -c tests/playwright.config.ts
```

`db-live`, `db-slow`는 실제 대회 시작과 정답 공개를 기다리므로 몇 분에서 15분쯤 걸린다. Playwright는 `TEST_BASE_URL`(기본은 로컬, 배포 주소도 가능)로 돈다.
