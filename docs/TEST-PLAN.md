# 시험 계획: 공정한 온라인 퀴즈 대회 웹 앱

- 근거 문서: `docs/PRD.md`(규칙 R-01~R-57, S-01~S-12), `docs/DESIGN.md`(막는 객체, 9장 시험 구조), `docs/PLAN.md`(과제와 실행 명령)
- 작성일: 2026-12-08
- 제출자: 1949 송은비
- 상태: 초안(제출자 확인 전)

---

## 1. 읽는 법

### 1.1 방법

| 방법 | 뜻 | 위치 |
|---|---|---|
| **DB** | publishable 키와 각 계정의 로그인 토큰으로 Supabase에 직접 요청한다(supabase-js 또는 PostgREST `fetch`). 화면을 거치지 않는다 | `tests/db/{fast,live,slow}/` |
| **PW** | Playwright로 화면을 조작한다. 기본은 배포 주소(`TEST_BASE_URL`) | `tests/e2e/` |
| **단위** | Vitest로 함수 하나를 시험한다 | `tests/unit/` |
| **코드** | 저장소 파일이나 빌드 결과를 검사한다(명령과 출력) | `tests/repo/` 또는 명령 |
| **MCP** | 메인 세션이 Supabase MCP로 DB 정의를 조회한다(출력 원문을 남김) | 대화 기록 |

「어디서 막는지」가 DB인 규칙은 반드시 **DB** 시험을 하나 이상 둔다(PRD 10.2절). 화면 시험은 표시 규칙과 기본 기능을 본다.

### 1.2 계정

| 약칭 | 계정 |
|---|---|
| A | anon(로그인 안 함) |
| S1, S2 | 채점용 출제자1, 출제자2 |
| P1, P2, P3 | 채점용 응시자1~3 |
| N1, N2 | 시험용 역할 없는 계정(제출자가 만듦, DESIGN 9.4절) |

N1·N2를 「역할 없는 상태」로 쓰는 시험(TR-04a, TR-06e, TR-03a, TR-03b)은 그 순서대로 돈다. 시작할 때 이미 역할이 있으면 건너뛰고 「두 계정의 `qz_profiles` 행을 지운 뒤 다시 돌리세요」를 출력한다. 건너뛴 시험은 통과로 보고하지 않고 「건너뜀」으로 보고한다.

### 1.3 묶음과 기다림

| 묶음 | 기다림 | 실행 |
|---|---|---|
| fast | 없음 | `npx vitest run --config tests/vitest.config.ts --project db-fast` |
| live | 대회 시작까지 약 20초 | `… --project db-live` |
| slow | 5~12분 | `… --project db-slow`(백그라운드) |
| unit | 없음 | `… --project unit` |
| PW | 대부분 1분 안, `late`·공개 뒤 시험은 6~12분 | `npx playwright test --config tests/playwright.config.ts` |

### 1.4 「막힘」의 판정

DB 시험에서 「막힘」은 아래 가운데 하나다. 기대 결과 칸에 무엇인지 적는다.

- `QZ_코드`: `P0001` 오류이고 메시지가 그 코드
- `42501`: 권한 없음(열·테이블·함수 실행 권한)
- `RLS`: `new row violates row-level security policy` 또는 update·delete가 0행(정책에 걸려 행이 안 보임)
- `CHECK`: `23514`와 그 제약 이름
- `빈 결과`: select가 빈 배열(RLS로 행이 안 보임)

각 「막힘」 시험 옆에는 같은 조건의 **정상 동작** 시험을 함께 둔다. 허점 점검은 관련 기본 기능이 동작할 때만 인정되기 때문이다(공고 3.1.1항).

### 1.5 시험 이름

시험 이름은 `<시험 ID> <설명>`으로 쓴다. 예: `TR-30a anon은 correct_choice를 select할 수 없다`. 출력에서 규칙 ID로 찾을 수 있게 하기 위해서다.

---

## 2. 규칙 시험(R-01~R-57)

### 2.1 역할(R-01~R-05)

| 규칙 | 시험 ID | 방법·묶음 | 계정 | 시험 | 기대 결과 |
|---|---|---|---|---|---|
| R-01 | TR-01a | DB fast | P1 | `qz_contests`에 insert | `RLS` |
| | TR-01b | DB fast | P1 | P1이 S1 대회에 `qz_questions` insert | `RLS` |
| | TR-01c | DB live | S1 | 진행 중인 S2 대회에 `qz_start_attempt` | `QZ_NOT_PLAYER` |
| | TR-01d | DB live | P1 | 진행 중 대회에 `qz_start_attempt`(정상) | 응시 ID |
| R-02 | TR-02a | DB fast | A | `qz_questions`, `qz_attempts`, `qz_responses`, `qz_profiles`, `qz_contest_sources`, `qz_attempt_items`를 각각 `select=*` | 모두 `42501` |
| | TR-02b | DB fast | A | `qz_contests?select=id,title,starts_at,ends_at` | 목록이 옴(정상) |
| | TR-02c | DB fast | A | `qz_contests?select=setter_id` | `42501` |
| | TR-02d | DB fast | A | `qz_set_role`, `qz_start_attempt`, `qz_submit_attempt`, `qz_approve_question`, `qz_my_answers`, `qz_contest_attempts`, `qz_setter_questions`, `qz_ai_take_quota` 호출 | 모두 `42501`(또는 401/404) |
| | TR-02e | PW | A | 첫 화면 → `contest-link` → `leaderboard-link` → `leaderboard-row` | 순위표가 보임(T-03) |
| R-03 | TR-03a | DB fast | N1 | `qz_set_role('player', …)` 두 번 | 첫 번째 성공, 두 번째 `QZ_ROLE_SET` |
| | TR-03b | DB fast | N2 | `qz_set_role`을 `Promise.allSettled`로 동시에 두 번(`'setter'`, `'player'`) | 성공 1, `QZ_ROLE_SET` 1, 행의 역할은 성공한 쪽 |
| | TR-03c | DB fast | P1 | `update qz_profiles set role='setter'`(자기 행) | `42501` |
| | TR-03d | DB fast | P1 | 자기 `qz_profiles` 행 delete | `42501` |
| | TR-03e | DB fast | P1 | `qz_set_role('setter', …)` | `QZ_ROLE_SET` |
| R-04 | TR-04a | DB fast | N1(역할 정하기 전 상태에서) | `qz_set_role('admin', …)` | `QZ_BAD_ROLE`(N1의 역할은 그대로 없음) |
| | TR-04b | DB fast | P1 | `qz_profiles`에 `user_id = P2의 ID`로 insert | `42501` |
| | TR-04c | MCP | — | `qz_profiles_role_chk` 정의 조회 | `role in ('setter','player')` |
| | TR-04d | DB fast | S1, P1 | 자기 프로필 select | 역할이 PRD 9.3절과 같음(채점용 계정 준비 확인) |
| R-05 | TR-05a | DB live | S1 | 자기 진행 중 대회에 `qz_start_attempt` | `QZ_NOT_PLAYER`(역할에서 먼저 걸림) |
| | TR-05b | DB fast | S1 | `qz_attempts`에 직접 insert | `42501` |
| | TR-05c | PW | S1 | 자기 진행 중 대회 화면 | `start-attempt` 없음 |

### 2.2 대회와 응시(R-06~R-29)

| 규칙 | 시험 ID | 방법·묶음 | 계정 | 시험 | 기대 결과 |
|---|---|---|---|---|---|
| R-06 | TR-06a | DB fast | S1 | 대회 insert(정상) | 행이 생기고 `setter_id = S1` |
| | TR-06b | DB fast | S1 | `setter_id = S2`를 넣어 insert | `42501`(열 권한) |
| | TR-06c | DB fast | S1 | 선택지 3개·5개 문항 insert | `CHECK qz_questions_choices_chk` |
| | TR-06d | DB fast | S1 | `correct_choice` 0, 5로 insert | `CHECK` |
| | TR-06e | DB fast | N1(역할 없음 상태) | 대회 insert | `RLS` |
| R-07 | TR-07a | DB fast | S2 | S1 대회에 문항 insert | `RLS` |
| | TR-07b | DB fast | S2 | S1 문항 update·delete | 0행(`RLS`), S1 문항 그대로 |
| | TR-07c | DB fast | S1 | 자기 문항의 `contest_id`를 다른 대회로 update | `42501` |
| | TR-07d | DB fast | S1 | 자기 대회의 `setter_id`를 S2로 update | `42501` |
| | TR-07e | PW | S2 | S1 대회 화면 | `source-text`, `question-body`, `question-approve` 없음 |
| R-08 | TR-08a | DB fast | S1 | `approved: true`를 넣어 문항 insert | `42501`(열 권한) |
| | TR-08b | DB fast | S1 | 초안 `update set approved = true` | `42501` |
| | TR-08c | DB fast | S1 | 규칙을 지킨 초안을 `qz_approve_question` | 성공, `qz_setter_questions`에서 `approved = true` |
| | TR-08d | DB fast | S1 | 승인한 문항의 `body` update | `QZ_APPROVED_LOCKED` |
| | TR-08e | DB fast | S1 | 승인 취소 뒤 `body` update, 다시 승인 | 성공 |
| | TR-08f | DB fast | S1 | 새로 넣은 문항(손, `origin='ai'` 둘 다) | `approved = false` |
| R-09 | TR-09a | DB fast | S1 | `starts_at` 또는 `ends_at`을 빼고 insert | `23502`(NOT NULL) |
| | TR-09b | PW | A | 대회 화면 | 시작·종료 시각이 `YYYY-MM-DD HH:MM`과 「한국 시각」으로 보임 |
| R-10 | TR-10a | DB fast | S1 | `starts_at = now() - 1분` insert | `QZ_START_IN_PAST` |
| | TR-10b | DB fast | S1 | `starts_at = now() + 30일` insert | 성공(상한 없음) |
| | TR-10c | DB fast | S1 | 시작 전 대회의 `starts_at`을 과거로 update | `QZ_START_IN_PAST` |
| | TR-10d | PW | S1 | 개최 화면에 지난 시각 | `result`가 「막힘」으로 시작 |
| R-11 | TR-11a | DB fast | S1 | 길이 5분, 25시간, 음수 | 모두 `CHECK qz_contests_length_chk` |
| | TR-11b | DB fast | S1 | 길이 정확히 6분, 정확히 24시간 | 성공 |
| | TR-11c | PW | S1 | 개최 화면에 5분짜리 | `result`가 「막힘」 |
| R-12 | TR-12a | DB fast | P1 | 시작 전 대회에 `qz_start_attempt` | `QZ_NOT_STARTED` |
| | TR-12b | DB slow | P1 | 끝난 대회(6분 대회, 종료 뒤)에 `qz_start_attempt` | `QZ_ENDED` |
| | TR-12c | DB fast | P1 | `qz_attempts`에 `started_at`을 넣어 insert | `42501` |
| | TR-12d | DB live | P1 | 진행 중 시작 뒤 자기 행의 `started_at` | DB `now()` ±5초 |
| R-13 | TR-13a | DB live | P1 | 승인 4개 대회에 응시 시작 | `QZ_BAD_QUESTION_COUNT` |
| | TR-13b | DB live | P1 | 승인 21개 대회에 응시 시작 | `QZ_BAD_QUESTION_COUNT` |
| | TR-13c | DB live | P1 | 승인 5개, 20개 대회 | 성공 |
| | TR-13d | DB fast | S1 | 21번째 문항 승인 | 성공(C-15) |
| | TR-13e | PW | P1 | 승인 4개 대회의 `start-attempt` | `result`가 「막힘」 |
| R-14 | TR-14a | DB live | S1 | 시작 뒤 문항 insert, update, delete | 모두 `QZ_STARTED` |
| | TR-14b | DB live | S1 | 시작 뒤 `qz_approve_question`, `qz_unapprove_question` | `QZ_STARTED` |
| | TR-14c | DB live | S1 | 시작 뒤 `starts_at`을 미래로, `ends_at`을 다르게 update | `QZ_STARTED` |
| | TR-14d | DB live | S1 | 시작 뒤 대회 delete | `42501` |
| | TR-14e | DB live | S1 | 시작 뒤 자료 update | `QZ_STARTED` |
| | TR-14f | DB live | S1 | 시작 뒤 `qz_ai_take_quota` | `QZ_STARTED` |
| | TR-14g | PW | S1 | 시작 뒤 자기 대회 화면 | 자료 칸·양식·승인 단추 없음, 「대회가 시작되어…」 안내 |
| R-15 | TR-15a | DB live | P1 | `qz_start_attempt` 두 번 | 두 번째 `QZ_ALREADY_ATTEMPTED` |
| | TR-15b | DB live | P2 | `Promise.allSettled`로 동시에 두 번 | 성공 1, `QZ_ALREADY_ATTEMPTED` 1, 응시 행 1개 |
| R-16 | TR-16a | DB live | P1 | 미제출 응시 행 delete | `42501` |
| | TR-16b | DB live | P1 | 그 뒤 `qz_start_attempt` | `QZ_ALREADY_ATTEMPTED` |
| R-17 | TR-17a | DB live | P1 | `qz_submit_attempt` 두 번 | 두 번째 `QZ_ALREADY_SUBMITTED`, 점수 그대로 |
| | TR-17b | DB live | P2 | 동시에 두 번 | 성공 1, `QZ_ALREADY_SUBMITTED` 1, `qz_responses` 행 수 = 문항 수 |
| | TR-17c | DB live | P1 | `qz_responses` insert, update, delete | 모두 `42501` |
| | TR-17d | PW | P1 | 제출 뒤 응시 화면 다시 열기 | `attempt-question`, `submit-answers` 없음 |
| R-18 | TR-18a | DB live | P1 | `qz_attempt_sheet` 두 번 | 문항 본문 순서와 각 `choices` 순서가 같음 |
| | TR-18b | PW | P1 | 답 2개 고름 → 새로 고침 | 순서 같음, 두 답이 골라진 채, 이탈 안내 0번 |
| | TR-18c | PW | P1 | 응시 뒤 대회 화면 | `start-attempt` 없음, 「이어 풀기」 링크 있음(표지 없음) |
| R-19 | TR-19a | MCP | — | `qz_private.time_limit()` 정의와, 이 값을 쓰는 함수 목록(`pg_get_functiondef`에서 `300`이 다른 곳에 없는지) | `interval '300 seconds'` 한 곳 |
| | TR-19b | DB fast | P1 | `qz_attempts`의 `started_at`·`submitted_at` update | `42501` |
| R-20 | TR-20a | DB slow | P1 | 시작 뒤 301초 지나 모두 맞힌 답 제출 | `is_late = true`, `score = 0` |
| | TR-20b | DB slow | P2 | 같은 대회에서 290초쯤 모두 맞힌 답 제출 | `is_late = false`, `score` = 문항 수 |
| R-21 | TR-21a | DB slow | P1 | TR-20a의 제출 | 거부되지 않고 `submitted_at`이 기록됨 |
| | TR-21b | PW(late) | P1 | 315초 뒤 제출 | `result`가 「지각」으로 시작 |
| R-22 | TR-22a | DB slow | P1 | 301초 뒤 `qz_attempt_sheet` | `submitted: false`, `questions` 개수 = 문항 수 |
| | TR-22b | PW(late) | P1 | 시작 → 315초 기다림 → 응시 화면 다시 열기 | `attempt-question`과 그 안 `answer-choice` 4개, `submit-answers`가 보이고 누를 수 있음 |
| | TR-22c | 코드 | — | `app/contests/[id]/attempt/`에서 남은 시간이 0일 때 제출을 부르는 코드 | 없음(`Select-String`으로 `submitAnswers` 호출 위치가 단추 처리기뿐) |
| R-23 | TR-23a | DB slow | P1 | 6분 대회에서 종료 2분 전 시작 → 종료 뒤(시작 3분 뒤) 제출 | `is_late = false`, 점수 계산됨 |
| R-24 | TR-24a | MCP | — | 함수·트리거 정의에서 시간 판정 | 모두 `now()`. 인자로 시각을 받는 함수 없음 |
| | TR-24b | DB fast | P1 | `qz_submit_attempt`에 `submitted_at` 같은 필드를 섞어 보냄 | 무시되거나 `QZ_BAD_ANSWERS`, `submitted_at`은 DB 시각 |
| R-25 | TR-25a | DB live | P1 | `score` update | `42501` |
| | TR-25b | DB live | P2 | `{"99": 1}`(없는 위치) 제출 | `QZ_BAD_ANSWERS` |
| | TR-25c | DB live | P3 | `{"1": 5}`, `{"1": "1"}`, `[1,2]` 제출 | 모두 `QZ_BAD_ANSWERS` |
| | TR-25d | DB live | P1(새 대회) | 일부만 맞힌 답 | `score` = 맞힌 수(C-16: 안 고른 문항은 틀림) |
| | TR-25e | MCP | — | `qz_responses`의 PK와 `qz_attempt_items`로 가는 외래 키 | 있음 |
| R-26 | TR-26a | DB live | P1 | 순위표의 내 `elapsed` | 내 행의 `floor(submitted_at - started_at 초)`와 같음 |
| R-27 | TR-27a | DB live | P1, P2 | 문항 10개 대회의 두 `qz_attempt_sheet` | 문항 순서 또는 선택지 순서가 다름 |
| | TR-27b | DB live | P1 | 화면 번호로 정답을 골라 제출 | 모두 맞음(섞기 전 번호로 바뀌어 저장됨). `qz_responses.choice`가 섞기 전 정답 번호와 같음 |
| | TR-27c | DB live | P1 | `qz_attempt_sheet` 응답 | `question_id`, `correct_choice` 키가 없음 |
| R-28 | TR-28a | DB live | P1 | `leave_count` update | `42501` |
| | TR-28b | DB live | P1 | `qz_record_leave` 두 번 | 1, 2 |
| | TR-28c | DB live | P1 | 제출 뒤 `qz_record_leave` | `QZ_ALREADY_SUBMITTED` |
| | TR-28d | DB live | P2 | P1이 응시한 대회에 P2(응시 없음)로 `qz_record_leave` | `QZ_NO_ATTEMPT`, P1 횟수 그대로 |
| | TR-28e | PW | P1 | 다른 탭으로 갔다 돌아옴 | 안내 「1번」 |
| R-29 | TR-29a | DB live | S1 | 자기 대회 `qz_contest_attempts` | 응시마다 `leave_count`, 이메일·ID 없음 |
| | TR-29b | DB live | S2, P1 | S1 대회 `qz_contest_attempts` | `QZ_NOT_OWNER` |
| | TR-29c | PW | S1 | 대회 화면의 「응시 목록」 링크 → 표 | 응시마다 `leave-count` 숫자 |
| | TR-29d | PW | P1 | 응시 화면 | 「응시 화면을 N번 벗어났습니다. 이 횟수는 출제자에게 보입니다.」 |

### 2.3 정답 공개와 보거나 바꿀 수 있는 범위(R-30~R-40)

| 규칙 | 시험 ID | 방법·묶음 | 계정 | 시험 | 기대 결과 |
|---|---|---|---|---|---|
| R-30 | TR-30a | DB fast | A, P1, S2 | `qz_questions?select=correct_choice`, `criterion`, `evidence`, `evidence_source` 각각 | `42501` |
| | TR-30b | DB fast | S1 | 자기 문항 `select=correct_choice` | `42501`(D-03) |
| | TR-30c | DB fast | S1 | `qz_setter_questions(자기 대회)` | 정답·기준·근거·출처가 옴(정상) |
| | TR-30d | DB fast | S2 | `qz_setter_questions(S1 대회)` | `QZ_NOT_OWNER` |
| | TR-30e | DB fast | P1, S2 | S1 대회의 `qz_contest_sources` select | `빈 결과` |
| | TR-30f | DB live | P1 | `qz_responses?select=*,qz_questions(*)`(관계 끌어오기) | `42501` 또는 `qz_questions`가 null |
| | TR-30g | DB live | P1 | 공개 전 `qz_my_answers` | 행에 `correct_choice`, `body` 키 없음 |
| | TR-30h | DB live | P1 | 공개 전 일부러 막히는 요청들(잘못된 답 형식, 두 번 제출)의 오류 메시지 | 메시지가 `QZ_`코드뿐이고 선택지·정답 글이 없음 |
| | TR-30i | PW | P1 | 공개 전 응시 화면·내 답안 화면의 HTML | 정답 선택지 글자가 정답임을 드러내는 표시 없음(`correct-choice` 없음) |
| R-31 | TR-31a | DB live | P1 | 제출 직후 `qz_my_answers` | `score`가 제출 응답의 점수와 같음 |
| | TR-31b | PW | P1 | 제출 뒤 내 답안 | `my-score`가 숫자 |
| R-32 | TR-32a | DB live | P1 | 공개 전 `qz_my_answers` 전체 JSON | `is_correct`, `correct` 같은 키 없음 |
| | TR-32b | PW | P1 | 공개 전 각 `my-answer-row`의 글 | 「정답」, 「오답」, 「맞음」, 「틀림」, 「✓」 없음 |
| R-33 | TR-33a | DB slow | P1 | 공개 시각(종료 + 5분) 뒤 `qz_my_answers` | 행마다 `correct_choice` 글자와 `body` |
| | TR-33b | PW(slow) | P1 | 공개 뒤 내 답안 | 행마다 `correct-choice`가 정답 선택지 글자 |
| R-34 | TR-34a | DB live | P2 | `qz_responses?select=*`, `qz_attempts?select=*` | 자기 행만(P1 행 없음) |
| | TR-34b | DB slow | P2 | 공개 뒤에도 같은 질의 | 자기 행만 |
| | TR-34c | MCP | — | 응시 관련 함수 인자(`pg_get_function_arguments`) | 응시 ID를 받는 함수 없음 |
| R-35 | TR-35a | DB live | P2 | `qz_attempts?contest_id=eq.<id>&select=score` | 자기 행만 |
| | TR-35b | DB live | A | `qz_leaderboard(<id>)` | 제출한 응시의 점수가 보임(정상) |
| R-36 | TR-36a | DB slow | A | TR-20의 대회 순위표 | P2(제한 시간 안)만 있고 P1(지각) 없음 |
| | TR-36b | DB live | A | 미제출 응시가 있는 대회 순위표 | 미제출 응시 없음 |
| | TR-36c | PW(late) | A | 지각 응시자의 대회 순위표 | 그 이름의 `leaderboard-row` 없음 |
| R-37 | TR-37a | DB live | A | `qz_leaderboard` 응답의 키 | `rank`, `name`, `score`, `elapsed`만 |
| | TR-37b | DB fast | P1 | `qz_profiles?select=*` | 자기 행 1개 |
| | TR-37c | PW | A | 순위표 화면 글 | `@` 없음 |
| R-38 | TR-38a | DB live | P1, P2, P3 | P1·P2가 동시에 시작해 같은 답을 곧바로 동시에 내고, P3은 더 적게 맞힘 | P1·P2 `elapsed`가 같으면 `rank`가 `[1, 1, 3]`. 같지 않으면 그 회차를 건너뛰고 다시 돌림 |
| | TR-38b | MCP | — | `qz_leaderboard` 정의 | `rank() over (order by … score desc, … elapsed asc)` |
| R-39 | TR-39a | DB live | A | `qz_leaderboard` 호출 | 성공 |
| | TR-39b | PW | A | 외부인 순위표(기본 기능 ⑥) | `leaderboard-row` 있음 |
| R-40 | TR-40a | DB live | P1 | 자기 `score`, `role`, `choice` update | 모두 `42501` |
| | TR-40b | DB live | P2 | P1의 행 update | 0행 또는 `42501` |
| | TR-40c | MCP | — | 트리거 `qz_profiles_guard`, `qz_attempts_guard`, `qz_responses_guard`가 있는지 | 3개 있음 |

### 2.4 금지한 동작의 표시(R-41~R-42)

| 규칙 | 시험 ID | 방법·묶음 | 계정 | 시험 | 기대 결과 |
|---|---|---|---|---|---|
| R-41 | TR-41a | PW | 각 역할 | DESIGN 5.3절 표의 행마다 한 시험(`display.spec.ts`) | 표의 「화면 방식」대로 숨김 또는 「막힘」 |
| | TR-41b | PW | S1 | 승인한 문항 카드 | `question-approve` 없음, `question-unapprove` 있음 |
| | TR-41c | 단위 | — | `toBlocked`가 모든 `QZ_` 코드와 권한·제약 오류를 「막힘: 」으로 시작하는 글로 바꿈 | 모두 PASS |
| R-42 | TR-42a | 코드 | — | 이 표의 「DB」 시험이 모두 화면 없이 통과 | `db-fast`, `db-live`, `db-slow` PASS 출력 |

### 2.5 AI 문항 초안(R-43~R-50)

| 규칙 | 시험 ID | 방법·묶음 | 계정 | 시험 | 기대 결과 |
|---|---|---|---|---|---|
| R-43 | TR-43a | PW(request) | A | `/api/ai-draft` POST(같은 origin) | 401 |
| | TR-43b | PW(request) | P1 | 같은 요청 | `{ ok: false, kind: '막힘' }`(`QZ_NOT_SETTER`) |
| | TR-43c | PW(request) | S2 | S1 대회 ID로 | `막힘`(`QZ_NOT_OWNER` 또는 자료 저장의 `RLS`) |
| | TR-43d | 단위 | — | `guardRequest`: 20001자 자료, 64KB 넘는 본문 | 400 |
| | TR-43e | 단위 | — | `validateDrafts`가 `approved: true`를 무시 | 결과에 `approved` 없음 |
| | TR-43f | DB fast | S1 | 최근 10분 6번째 `qz_ai_take_quota` | `QZ_AI_QUOTA` |
| | TR-43g | DB fast | S1 | `qz_ai_requests` select·insert | `42501` |
| R-44 | TR-44a | 단위 | — | 가짜 fetch: 404 → 다음, 429 → 다음, 400 → 다음, 401·402·403 → 멈춤 | 기대한 모델만 부름 |
| | TR-44b | 단위 | — | 가짜 시계: 모델마다 10초 걸림 | 25초 안에 끝나고 `timeout` |
| | TR-44c | 단위 | — | 모두 실패 | `all_failed` |
| | TR-44d | PW | S1 | `ai-draft`(기본 기능 ⑧) | 30초 안에 `result`가 「완료」나 「실패」로 시작. 「실패」면 「아래 칸」 안내 |
| | TR-44e | PW | S1 | 빈 자료로 `ai-draft` | 「실패: 자료가 비어 있습니다…」 |
| | TR-44f | 코드 | — | `app/api/ai-draft/route.ts`의 `maxDuration` | `30` |
| R-45 | TR-45a | DB fast | S1 | 본문에 「가장」, 기준 공백만 → 승인 | `QZ_NO_CRITERION` |
| | TR-45b | DB fast | S1 | 선택지 하나에만 「최소」, 기준 빈 글 → 승인 | `QZ_NO_CRITERION`(C-05) |
| | TR-45c | DB fast | S1 | 여섯 낱말 각각, 기준 있음 → 승인 | 성공 |
| | TR-45d | DB fast | S1 | 승인 뒤 본문에 「최초」 더하기 | `QZ_APPROVED_LOCKED` |
| R-46 | TR-46a | DB fast | S1 | 근거 빈 글 | `QZ_NO_EVIDENCE` |
| | TR-46b | DB fast | S1 | 자료에 없는 근거 | `QZ_EVIDENCE_NOT_IN_SOURCE` |
| | TR-46c | DB fast | S1 | 자료 없이 근거만 | `QZ_EVIDENCE_NOT_IN_SOURCE` |
| | TR-46d | DB fast | S1 | 자료와 줄바꿈·앞뒤 공백만 다른 근거 | 성공(C-06) |
| | TR-46e | DB fast | S1 | 자료와 문장 부호 하나가 다른 근거 | `QZ_EVIDENCE_NOT_IN_SOURCE` |
| | TR-46f | DB fast | S1 | 승인 뒤 자료에서 그 근거를 지우는 update | `QZ_SOURCE_BREAKS_EVIDENCE` |
| | TR-46g | PW | S1 | 근거가 자료에 없는 초안 승인 | `result` 「막힘: 근거 문장이 저장한 자료에 없습니다」 |
| R-47 | TR-47a | DB fast | S1 | 출처 빈 글, 공백만 | `QZ_NO_EVIDENCE_SOURCE` |
| R-48 | TR-48a | DB fast | S1 | 선택지 「서울」, 「서울 」 | `QZ_DUP_CHOICE` |
| | TR-48b | DB fast | S1 | 빈 선택지 | `QZ_BLANK_CHOICE` |
| | TR-48c | DB fast | S1 | 모두 다른 선택지 | 성공 |
| R-49 | TR-49a | MCP | — | `list_tables`(verbose) | `qz_questions.criterion`, `evidence`, `evidence_source`, `qz_contest_sources.body` 있음 |
| | TR-49b | 코드 | — | README.md | 위 열과 테이블이 적혀 있음 |
| R-50 | TR-50a | — | — | 해당 없음(품질은 채점하지 않음, 비목표) | — |

### 2.6 앱 구조(R-51~R-57)

| 규칙 | 시험 ID | 방법·묶음 | 계정 | 시험 | 기대 결과 |
|---|---|---|---|---|---|
| R-51 | TR-51a | PW | A | 배포 주소 첫 화면 | 200, `build-sha`가 `git rev-parse --short=7 HEAD`와 같음 |
| R-52 | TR-52a | 코드 | — | `Select-String -Path app,lib -Pattern 'SERVICE_ROLE','sb_secret_','DATABASE_URL' -Recurse` | 0건(8장 방식: secret 키 없음) |
| | TR-52b | 코드 | — | README.md | 「강의 8장 방식」 |
| R-53 | TR-53a | 코드 | — | `tests/repo/secret-hook.test.ts`(PLAN 과제 1.2) | 7개 PASS |
| | TR-53b | 코드 | — | `/secret-scan`: 작업 트리, `git log -p` 전체, `.next/static` | 0건 |
| | TR-53c | 코드 | — | `OPENROUTER_API_KEY`를 읽는 파일 | `lib/server/openrouter.ts` 하나, 첫 줄 `import 'server-only'` |
| | TR-53d | 코드 | — | `git ls-files` | `.env`로 시작하는 파일은 `.env.example`뿐 |
| R-54 | TR-54a | 단위 | — | `safeNext`(PLAN 과제 3.2의 8가지) | 모두 PASS |
| | TR-54b | 코드 | — | `curl.exe -sI "<배포 주소>/auth/callback?code=bad&next=//evil.com"` | `location`이 배포 주소의 `/?login=failed` |
| | TR-54c | PW | A | `login-github` 클릭 | 주소가 `github.com`으로 감(기본 기능 ⑦) |
| | TR-54d | 단위 | — | `canonicalRedirect`(PLAN 과제 3.1) | PASS |
| R-55 | TR-55a | 코드 | — | `/db-export`로 다시 내보낸 결과와 커밋한 `db/schema.sql`의 차이 | 차이 없음 |
| R-56 | TR-56a | MCP | — | `list_tables`의 public 테이블 이름 | 모두 `qz_`로 시작 |
| R-57 | TR-57a | MCP | — | 2.7.3항의 테이블 5개와 열 이름 | 모두 그 이름 그대로 있음, `role`은 `qz_profiles`에 있음 |
| | TR-57b | 코드 | — | README.md의 「바꾼 DB 구조」 | 더한 테이블 3개와 더한 열이 모두 적힘 |

---

## 3. 보안 수칙 시험(S-01~S-12)

| 수칙 | 시험 ID | 방법·묶음 | 계정 | 시험 | 기대 결과 |
|---|---|---|---|---|---|
| S-01 | TS-01a | MCP | — | `list_tables`(public) | 모든 `qz_` 테이블 `rls_enabled: true` |
| | TS-01b | MCP | — | `get_advisors`(security) | `rls_disabled_in_public` 없음 |
| S-02 | TS-02a | MCP | — | `information_schema.role_table_grants`에서 anon·authenticated의 테이블 단위 권한 | DESIGN 4.3절에 없는 권한 없음(특히 anon의 insert·update·delete 0) |
| | TS-02b | DB fast | A | 모든 `qz_` 테이블에 insert | 모두 `42501` |
| | TS-02c | MCP | — | `pg_default_acl` | anon·authenticated에게 새 테이블·함수 권한을 주는 기본값 없음 |
| S-03 | TS-03a | MCP | — | `pg_proc`에서 `prosecdef = true`인 함수의 `proconfig` | 모두 `search_path=""` |
| | TS-03b | MCP | — | `routine_privileges`에서 `PUBLIC`의 실행 권한 | `public`·`qz_private` 함수에 0건 |
| | TS-03c | DB fast | A, P1 | `rpc/norm_ws`, `rpc/time_limit`(내부 함수) | 404(노출 안 됨) |
| | TS-03d | MCP | — | `get_advisors`(security) | `function_search_path_mutable` 없음 |
| S-04 | TS-04a | DB live | A, S1 | 순위표·응시 목록 응답 전체 | `@` 없음, 사용자 ID 없음 |
| | TS-04b | MCP | — | `auth.users`를 참조하는 `public` 함수·뷰 | 없음 |
| S-05 | TS-05a | 코드 | — | TR-53a~d와 같음 | 같음 |
| S-06 | TS-06a | 코드 | — | `npx eslint .`(규칙 `react/no-danger: error`) | 오류 0 |
| | TS-06b | PW | S1, A | 본문이 `<img src=x onerror=alert(1)>`인 문항 초안 → 출제자 화면, 표시 이름 `<script>`인 계정은 만들지 않고 대회 제목 `<b>x</b>`로 첫 화면 | 글 그대로 보이고 대화상자가 뜨지 않음(`page.on('dialog')` 0회) |
| S-07 | TS-07a | PW(request) | A, P1 | TR-43a, TR-43b와 같음 | 401, 막힘 |
| S-08 | TS-08a | PW(request) | S1 | `/api/ai-draft`에 `origin: https://evil.example` | 403 |
| | TS-08b | PW(request) | S1 | GET | 405 |
| | TS-08c | 단위 | — | `guardRequest`의 Origin 검사 | PASS |
| S-09 | TS-09a | DB fast | S1 | 1001자 본문, 201자 선택지, 20001자 자료, 101자 대회 제목 | 모두 `CHECK` |
| | TS-09b | 단위 | — | TR-43d와 같음 | 400 |
| S-10 | TS-10a | 단위 | — | `toBlocked`가 원래 메시지를 결과에 넣지 않음 | PASS |
| | TS-10b | PW | P1 | 두 번 제출을 서버 액션으로 일으켜 화면 글 확인 | 「막힘: 이미 냈습니다」, `QZ_`나 `P0001` 글자 없음 |
| S-11 | TS-11a | 단위·코드 | — | TR-54a, TR-54b와 같음 | 같음 |
| S-12 | TS-12a | 직접 확인 | 제출자 | Supabase Auth → Providers → Email의 「Confirm email」 | 켜짐(대시보드 캡처) |
| | TS-12b | 직접 확인 | 제출자 | 제출자가 받을 수 있는 주소로 `auth.signUp` 뒤, 메일의 링크를 누르기 전에 `signInWithPassword` | `Email not confirmed`로 로그인 안 됨. 실제 메일이 나가고 계정이 하나 생기므로 자동 시험에 넣지 않고 **한 번만** 제출자가 돌린다. 없는 주소는 쓰지 않는다(반송이 많으면 Supabase가 메일 발송을 제한할 수 있음) |

---

## 4. 기본 기능 8가지(공고 3.1.1항)

`tests/e2e/basic.spec.ts` 하나에 채점 순서대로 둔다. 배포 주소에서 돌린다.

| 순번 | 시험 ID | 계정 | 시험 | 기대 결과 |
|---|---|---|---|---|
| ① | TB-1 | S1 | `contest-new` → 제목, 시작(지금 + 2분, `datetime-local`), 종료(시작 + 6분) → `contest-save` | 대회 화면이 열림, 첫 화면에 `contest-link` |
| ② | TB-2 | S1 | `source-text` → `source-save` → 문항 5개를 양식으로 넣고 각 카드의 `question-approve` | 승인한 문항 5개 |
| ③ | TB-3 | P1 | 시작 뒤 `contest-link` → `start-attempt` → 답 고르기 → `submit-answers` | `result`가 「제출」 |
| ④ | TB-4 | P1 | 대회 화면 `my-answers-link` | `my-answers` 안 `my-score`, `my-answer-row` 5개 |
| ⑤ | TB-5 | P1 | `leaderboard-link` | `leaderboard-row`에 응시자1 |
| ⑥ | TB-6 | A | 첫 화면 → `contest-link` → `leaderboard-link` | `leaderboard-row` 있음 |
| ⑦ | TB-7 | A | `login-github` | `github.com`으로 이동 |
| ⑧ | TB-8 | S1 | 새 대회에서 `source-text` → `ai-draft` | 「완료」와 초안 카드, 또는 「실패」와 「아래 칸」 안내 |

---

## 5. 표지 점검(공고 2.6.11항)

`tests/e2e/testids.spec.ts`. 화면마다 공고의 점검 코드를 `page.evaluate`로 돌린다.

| 화면 | 계정 | ①에 있어야 할 표지 | ② |
|---|---|---|---|
| 첫 화면 | A | `login-email`, `login-password`, `login-submit`, `login-github`, `contest-link`, `build-sha`, `submitter` | 없음 |
| 첫 화면 | S1 | `logout`, `contest-new`, `contest-link`, `build-sha`, `submitter` | 없음 |
| 개최 화면 | S1 | `contest-title`, `contest-starts`, `contest-ends`, `contest-save`, `logout`, `build-sha`, `submitter` | 없음 |
| 대회 화면(시작 전, 초안·승인 문항 있음) | S1 | `source-text`, `source-save`, `ai-draft`, `question-body`, `question-choice-1`~`4`, `question-correct`, `question-save`, `question-criterion`, `question-evidence`, `question-evidence-source`, `question-approve`, `leaderboard-link`, `logout`, `build-sha`, `submitter` | `question-unapprove` |
| 대회 화면(진행 중, 응시 전) | P1 | `start-attempt`, `leaderboard-link`, `logout`, `build-sha`, `submitter` | 없음 |
| 대회 화면(제출 뒤) | P1 | `my-answers-link`, `leaderboard-link` … | 없음 |
| 응시 화면 | P1 | `attempt-question`, `answer-choice`, `submit-answers` … | 없음 |
| 내 답안(공개 전) | P1 | `my-answers`, `my-score`, `my-answer-row`, `my-choice` … | 없음 |
| 내 답안(공개 뒤) | P1 | 위 + `correct-choice` | 없음 |
| 순위표 | A | `leaderboard-row`, `rank`, `name`, `score`, `elapsed`, `build-sha`, `submitter` | 없음 |
| 응시 목록 | S1 | `leave-count`, `logout`, `build-sha`, `submitter` | 없음 |

(「…」는 공통 표지 `logout`, `build-sha`, `submitter`)

---

## 6. 보고서 증거로 남길 것

- 각 묶음의 실행 명령과 출력 원문(줄이면 줄인 곳 표시). 터미널 출력이면 같은 터미널의 `git log -1 --oneline`을 함께 남긴다(공고 3.3절 5번 나.).
- 시험이 실패한 뒤 고친 경우: 실패 출력 → 고치기 전 커밋 → 고친 커밋 → 통과 출력 순서로 남긴다.
- MCP 시험(TR-04c, TR-19a, TR-24a, TR-25e, TR-34c, TR-38b, TR-40c, TR-49a, TR-56a, TR-57a, TS-01~TS-04)은 MCP 호출과 결과가 보이는 대화 화면으로 남긴다.

## 7. 이 계획에 넣지 않은 것

- 다른 기기로 하는 검색(막을 수 없음, PRD 2.2절)
- 브라우저가 이탈 신호를 보내지 않는 경우(R-28의 한계)
- AI 초안의 품질(R-50)
- 깃허브 계정으로 실제 로그인을 끝까지 하는 자동 시험(제출자가 직접 확인, PLAN 3단계)
