# 보고서용 사실 자료

2026-12-10에 모았다. 이 문서의 내용은 실행한 명령과 그 출력 원문이다. 원문 밖에 쓴 말은 그 원문이 어디서 왔는지, 무엇을 골랐는지만 적는다.

- 모을 때의 저장소: `23ad6ff`(이 문서를 더하기 직전). 배포 주소의 `build-sha`는 `67ee685`였다(5장 출력). 둘 사이의 커밋 `23ad6ff`는 문서만 바꿨다.
- 앱 코드는 바꾸지 않았다.

## 1. 커밋 이력 전체

```text
$ git log --reverse --format="%h %ad %s" --date=format:"%m-%d %H:%M"
6f86230 12-08 02:39 docs: 기말 과제 공고 PDF 추가
6e5cf02 12-08 03:02 PRD 초안
ba2df18 12-08 03:03 PRD 검토 반영
4d30f44 12-08 03:07 PRD 확정, CLAUDE.md
fb170af 12-08 03:44 설계
efa7887 12-08 04:15 구현 계획과 시험 계획
f343997 12-08 04:38 뼈대: Next 앱, 바닥 표시, 시험 도구
ccdaa46 12-08 04:41 비밀 값 커밋 막기
9de070b 12-08 04:52 일정 당기기(부록 D)
f5ee6c1 12-08 05:36 DB 시험 도우미
197054a 12-08 05:38 DB: 테이블과 제약
bb40305 12-08 05:41 DB: 열 권한과 RLS
8917b1e 12-08 05:44 DB: 트리거
9371527 12-08 05:49 DB: 역할과 출제 함수
0a367e8 12-08 06:08 DB: 응시 함수
04958d5 12-08 16:56 세션과 주소 모으기
adc8888 12-08 16:57 돌아갈 주소 검사
9ade2df 12-08 16:58 DB 오류 번역
2c0230b 12-08 17:08 로그인과 로그아웃
ca78b95 12-08 17:10 깃허브 콜백
9278d3e 12-08 17:12 역할 선택
f656ea0 12-08 17:30 한국 시각 읽기와 보이기
9928931 12-08 17:37 대회 목록과 개최
ed4ae80 12-08 17:45 출제자 화면: 자료, 문항, 승인
f7c6949 12-08 18:29 시험: 저장 직후 새로 고침 없이 승인(T-09)
84feef9 12-08 18:34 응시 시작
aa2f585 12-08 18:47 응시 화면과 제출
e9d4f01 12-08 18:47 내 답안
0cf7709 12-08 18:47 순위표
7037cfc 12-08 18:50 응시 목록
6843392 12-08 18:53 표지와 표시 규칙 점검
38a2f88 12-08 19:18 시험: 화면 기다림을 15초로(콜드 스타트)
e694838 12-08 20:27 시험: 「완료」 result가 목록 갱신보다 먼저 보이는지 되풀이로 잰다
3bfd5a4 12-08 20:27 출제자 화면: 「완료」를 목록 갱신과 같은 렌더에 그린다
2c042ab 12-09 01:06 .gitignore: Playwright MCP 스냅숏 폴더를 넣지 않는다
d2cd476 12-09 01:21 AI 초안: 모델 호출과 검증
75984d7 12-09 01:24 시험: 응시·지각·로그인·역할 고르기에서 화면이 서버 상태보다 먼저 바뀌는지 잰다
cf20083 12-09 01:33 AI 초안 경로와 단추
bc4cc83 12-09 01:49 AI 초안: nemotron 먼저, 모델마다 22초, 생각 끄기
4bcc89c 12-09 02:28 서브에이전트
7458ef8 12-09 02:29 시험: 표지 점검에서 ai-draft를 있어야 할 표지로(6단계에서 빠뜨림)
c439cd3 12-09 02:32 스킬
86e49ff 12-09 02:36 db/schema.sql: Supabase MCP로 지금 DB 내보내기
5738120 12-09 02:37 README
3b9dc3d 12-09 02:48 리뷰 1회차 지적 목록
4ad010b 12-10 16:43 시험: S-11 canonicalRedirect가 // 경로에서 다른 호스트로 가는 것을 재현(고치기 전)
2f4460e 12-10 16:43 S-11: canonicalRedirect를 제출 주소에서 시작해 경로만 바꾸게(방어)
9de4533 12-10 16:46 시험: R-41/R-28 제출이 막힌 뒤 단추와 이탈 기록이 멈추는 것을 재현(고치기 전)
f26052a 12-10 16:48 R-41/R-28: 제출이 막히면 단추와 이탈 기록을 다시 풀기
076cb17 12-10 16:50 시험: R-46 승인과 자료 저장 동시 요청에서 근거 없는 승인이 남는 것을 재현(고치기 전)
3154e2c 12-10 16:53 R-46: sources_guard도 대회 행을 for update로 잠가 승인과 줄 세우기(0006)
40cd200 12-10 16:54 시험: S-07 횟수에 걸린 ai-draft가 자료를 덮어쓰는 것을 재현(고치기 전)
99e01ab 12-10 16:55 S-07: ai-draft에서 횟수 확인을 자료 저장보다 먼저
59a097f 12-10 16:55 시험: 앱 코드의 select('*')를 찾는 저장소 시험(고치기 전, contest-view.ts에서 걸림)
8e798e8 12-10 16:57 select('*') 없애기: 대회 화면은 내 응시의 submitted_at만 읽고, 읽기 오류를 로그에 남김
8131935 12-10 16:57 시험: S-09 길이 없는 큰 본문을 끝까지 읽는 것을 재현(고치기 전)
b8fab7a 12-10 16:58 S-09: ai-draft 본문을 읽으면서 64KB를 넘으면 끊기
ad9b8ab 12-10 16:59 문서: result 첫 낱말(제출·지각·막힘·실패·완료) 표현을 PRD, DESIGN, PLAN에서 맞춤
8a04c31 12-10 16:59 문서: DESIGN에 sources_guard의 대회 행 잠금(0006, R-46)을 적음
d5629f4 12-10 17:00 REVIEW-1: 지적별 처리 결과 표와 재현·통과 출력
c7686c5 12-10 17:00 REVIEW-1: 조직 이름을 빼고 요금제만 남김
67ee685 12-10 18:53 REVIEW-1: 고친 뒤 화면 시험 결과를 배포 주소(c7686c5) e2e 전체 결과로 바꿈
23ad6ff 12-10 20:21 문서: 개발자 도구 콘솔에서 하는 거절 확인 코드(준비 코드와 공격 11개, 정상 결과)
```

- 63줄이다. 이 문서를 더한 커밋은 이 출력에 없다.

## 2. 사례별 커밋

「처음 들어간 커밋」은 고친 커밋이 바꾼 줄 가운데 문제가 된 줄을 하나(R-46은 둘) 골라, 그 줄이 처음 생긴 커밋을 두 가지로 찾은 것이다.
- `git log -S`: 그 글이 처음 생긴 커밋(2.2)
- `git blame`: 고친 커밋의 부모(`<고친 커밋>^`)에서 그 줄을 쓴 커밋(2.3)
- 두 방법의 답이 모든 사례에서 같았다. 고른 줄은 2.3의 `grep -nF` 인자에 그대로 있다.

### 2.1 표

| 사례 | 문제가 처음 들어간 커밋 | 재현 시험 커밋 | 고친 커밋 |
|---|---|---|---|
| 저장 직후 초안 목록 갱신 지연(SetterPanel) | `ed4ae80` 출제자 화면: 자료, 문항, 승인 | `e694838` 시험: 「완료」 result가 목록 갱신보다 먼저 보이는지 되풀이로 잰다 | `3bfd5a4` 출제자 화면: 「완료」를 목록 갱신과 같은 렌더에 그린다 |
| R-46 승인·자료 동시 요청 | `8917b1e` DB: 트리거(`sources_guard`가 대회 행을 잠그지 않고 읽음), `9371527` DB: 역할과 출제 함수(승인이 자료를 읽는 줄) | `076cb17` | `3154e2c` |
| R-41/R-28 제출 막힌 뒤 단추 | `aa2f585` 응시 화면과 제출 | `9de4533` | `f26052a` |
| S-07 AI 경로 순서 | `cf20083` AI 초안 경로와 단추 | `40cd200` | `99e01ab` |
| S-09 큰 본문 | `cf20083` AI 초안 경로와 단추 | `8131935` | `b8fab7a` |
| select('*') | `ed4ae80` 출제자 화면: 자료, 문항, 승인 | `59a097f` | `8e798e8` |
| S-11 canonicalRedirect | `04958d5` 세션과 주소 모으기 | `4ad010b` | `2f4460e` |

- 재현 시험 커밋은 모두 고친 커밋의 바로 앞 부모다(2.4의 `parent=`).
- SetterPanel의 재현 출력은 커밋 메시지에만 있다(「고치기 전 배포(38a2f88)에서 문항 네 동작은 20/20번 모두 「완료」가 먼저 보였다」, 2.4). 이 자료를 모으면서 다시 돌리지는 않았다(확인하지 않음).
- 나머지 여섯 사례의 고치기 전 재현 출력과 고친 뒤 통과 출력은 `docs/REVIEW-1.md` 4장에 있다.
- `f7c6949`(12-08 18:29, 시험: 저장 직후 새로 고침 없이 승인(T-09))도 같은 동작을 시험한다. 다만 표에는 메시지에 고치기 전 결과를 적은 `e694838`을 넣었다.

### 2.2 `git log -S`로 찾은 명령과 출력

`--format`과 `--date`에 공백이 있어 실제로는 따옴표로 묶어 넘겼다. `$` 줄은 스크립트가 인자를 따옴표 없이 다시 찍은 것이다.

```text
### 1. 저장 직후 초안 목록 갱신 지연(SetterPanel)
$ git log --reverse --format=%h %ad %s --date=format:%m-%d %H:%M -S const [result, setResult] = useState<string>() -- app/contests/[id]/_setter/SetterPanel.tsx
ed4ae80 12-08 17:45 출제자 화면: 자료, 문항, 승인
3bfd5a4 12-08 20:27 출제자 화면: 「완료」를 목록 갱신과 같은 렌더에 그린다

### 2. R-46 승인·자료 동시 요청
$ git log --reverse --format=%h %ad %s --date=format:%m-%d %H:%M -S select c.starts_at into v_starts from public.qz_contests c where c.id = v_contest; -- db/migrations/0003_triggers.sql
8917b1e 12-08 05:44 DB: 트리거

$ git log --reverse --format=%h %ad %s --date=format:%m-%d %H:%M -S select s.body into v_src from public.qz_contest_sources s where s.contest_id = v_contest_id; -- db/migrations/0004_author_functions.sql
9371527 12-08 05:49 DB: 역할과 출제 함수

### 3. R-41/R-28 제출 막힌 뒤 단추
$ git log --reverse --format=%h %ad %s --date=format:%m-%d %H:%M -S answered.current = true -- app/contests/[id]/attempt/AttemptSheet.tsx
aa2f585 12-08 18:47 응시 화면과 제출
f26052a 12-10 16:48 R-41/R-28: 제출이 막히면 단추와 이탈 기록을 다시 풀기

### 4. S-07 AI 경로 순서
$ git log --reverse --format=%h %ad %s --date=format:%m-%d %H:%M -S // 4. 자료 저장(트리거와 RLS가 그대로 걸린다) -- app/api/ai-draft/route.ts
cf20083 12-09 01:33 AI 초안 경로와 단추
99e01ab 12-10 16:55 S-07: ai-draft에서 횟수 확인을 자료 저장보다 먼저

### 5. S-09 큰 본문
$ git log --reverse --format=%h %ad %s --date=format:%m-%d %H:%M -S const raw = await req.arrayBuffer() -- lib/server/request-guard.ts
cf20083 12-09 01:33 AI 초안 경로와 단추
b8fab7a 12-10 16:58 S-09: ai-draft 본문을 읽으면서 64KB를 넘으면 끊기

### 6. select('*')
$ git log --reverse --format=%h %ad %s --date=format:%m-%d %H:%M -S .from('qz_attempts').select('*') -- lib/contest-view.ts
ed4ae80 12-08 17:45 출제자 화면: 자료, 문항, 승인
8e798e8 12-10 16:57 select('*') 없애기: 대회 화면은 내 응시의 submitted_at만 읽고, 읽기 오류를 로그에 남김

### 7. S-11 canonicalRedirect
$ git log --reverse --format=%h %ad %s --date=format:%m-%d %H:%M -S return new URL(url.pathname + url.search, site.origin) -- lib/canonical.ts
04958d5 12-08 16:56 세션과 주소 모으기
2f4460e 12-10 16:43 S-11: canonicalRedirect를 제출 주소에서 시작해 경로만 바꾸게(방어)

```

### 2.3 `git blame`으로 찾은 명령과 출력

```text
### 1. SetterPanel
$ git show 3bfd5a4^:app/contests/[id]/_setter/SetterPanel.tsx | grep -nF -- 'const [result, setResult] = useState<string>()'   → 23번째 줄
$ git blame -s -L 23,23 3bfd5a4^ -- app/contests/[id]/_setter/SetterPanel.tsx
ed4ae801 23)   const [result, setResult] = useState<string>()

### 2. R-46
$ git show 3154e2c^:db/migrations/0003_triggers.sql | grep -nF -- 'select c.starts_at into v_starts from public.qz_contests c where c.id = v_contest;'   → 37번째 줄
$ git blame -s -L 37,37 3154e2c^ -- db/migrations/0003_triggers.sql
8917b1ec 37)   select c.starts_at into v_starts from public.qz_contests c where c.id = v_contest;

$ git show 3154e2c^:db/migrations/0004_author_functions.sql | grep -nF -- 'select s.body into v_src from public.qz_contest_sources s where s.contest_id = v_contest_id;'   → 112번째 줄
$ git blame -s -L 112,112 3154e2c^ -- db/migrations/0004_author_functions.sql
93715273 112)   select s.body into v_src from public.qz_contest_sources s where s.contest_id = v_contest_id;

### 3. R-41/R-28
$ git show f26052a^:app/contests/[id]/attempt/AttemptSheet.tsx | grep -nF -- 'if (answered.current || pending) return'   → 76번째 줄
$ git blame -s -L 76,76 f26052a^ -- app/contests/[id]/attempt/AttemptSheet.tsx
aa2f5854 76)     if (answered.current || pending) return

$ git show f26052a^:app/contests/[id]/attempt/AttemptSheet.tsx | grep -nF -- 'answered.current = true'   → 82번째 줄
$ git blame -s -L 82,82 f26052a^ -- app/contests/[id]/attempt/AttemptSheet.tsx
aa2f5854 82)       answered.current = true

### 4. S-07
$ git show 99e01ab^:app/api/ai-draft/route.ts | grep -nF -- 'const src = await supabase.from('qz_contest_sources').upsert('   → 34번째 줄
$ git blame -s -L 34,34 99e01ab^ -- app/api/ai-draft/route.ts
cf200837 34)   const src = await supabase.from('qz_contest_sources').upsert({ contest_id: contestId, body: sourceText }, { onConflict: 'contest_id' })

$ git show 99e01ab^:app/api/ai-draft/route.ts | grep -nF -- 'const quota = await supabase.rpc('qz_ai_take_quota''   → 38번째 줄
$ git blame -s -L 38,38 99e01ab^ -- app/api/ai-draft/route.ts
cf200837 38)   const quota = await supabase.rpc('qz_ai_take_quota', { p_contest_id: contestId })

### 5. S-09
$ git show b8fab7a^:lib/server/request-guard.ts | grep -nF -- 'const raw = await req.arrayBuffer()'   → 25번째 줄
$ git blame -s -L 25,25 b8fab7a^ -- lib/server/request-guard.ts
cf200837 25)   const raw = await req.arrayBuffer()

### 6. select('*')
$ git show 8e798e8^:lib/contest-view.ts | grep -nF -- '.from('qz_attempts').select('*')'   → 40번째 줄
$ git blame -s -L 40,40 8e798e8^ -- lib/contest-view.ts
ed4ae801 40)     const r = await supabase.from('qz_attempts').select('*').eq('contest_id', id).maybeSingle()

### 7. S-11
$ git show 2f4460e^:lib/canonical.ts | grep -nF -- 'return new URL(url.pathname + url.search, site.origin)'   → 10번째 줄
$ git blame -s -L 10,10 2f4460e^ -- lib/canonical.ts
04958d56 10)   return new URL(url.pathname + url.search, site.origin)
```

### 2.4 재현 시험 커밋과 고친 커밋의 메시지, 부모, 바꾼 파일

```text
$ git show -s --format='%h %ad %P%n%B' --date=format:'%m-%d %H:%M' f7c6949
f7c6949 12-08 18:29 parent=ed4ae80
시험: 저장 직후 새로 고침 없이 승인(T-09)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

$ git show --stat --format= f7c6949
 tests/e2e/setter.spec.ts | 39 +++++++++++++++++++++++++++++++++++++++
 1 file changed, 39 insertions(+)

$ git show -s --format='%h %ad %P%n%B' --date=format:'%m-%d %H:%M' e694838
e694838 12-08 20:27 parent=38a2f88
시험: 「완료」 result가 목록 갱신보다 먼저 보이는지 되풀이로 잰다

저장·승인·승인 취소·삭제를 20번, 대회 개최를 5번 되풀이한다.
고치기 전 배포(38a2f88)에서 문항 네 동작은 20/20번 모두 「완료」가 먼저 보였다.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

$ git show --stat --format= e694838
 tests/e2e/refresh-order.spec.ts | 165 ++++++++++++++++++++++++++++++++++++++++
 1 file changed, 165 insertions(+)

$ git show -s --format='%h %ad %P%n%B' --date=format:'%m-%d %H:%M' 3bfd5a4
3bfd5a4 12-08 20:27 parent=e694838
출제자 화면: 「완료」를 목록 갱신과 같은 렌더에 그린다

서버 동작은 반환값을 먼저 풀고 revalidatePath로 다시 그린 화면은 뒤이어 흘려보낸다.
그래서 result의 「완료」가 0.7~2초 먼저 보였고, 채점 프로그램이 저장 직후
그 본문의 question-approve를 찾지 못할 수 있었다(공고 2.6.10항, T-09).

동작마다 성공 조건(새 id가 초안에 있음, 승인됨, 초안으로 돌아옴, 사라짐, 자료가 같음)을
함께 넘기고, 그 조건이 서버에서 받은 props에서 참일 때만 result를 그린다.
3초마다 router.refresh()로 다시 받고, 세 번 받아도 맞지 않으면 기다리기를 그만둔다.
「막힘」은 그대로 바로 보인다. 문항 저장은 새 초안의 id를 돌려준다.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

$ git show --stat --format= 3bfd5a4
 app/actions/questions.ts                   |  7 ++++---
 app/contests/[id]/_setter/ApprovedCard.tsx |  6 +++---
 app/contests/[id]/_setter/DraftCard.tsx    | 14 ++++++++------
 app/contests/[id]/_setter/QuestionForm.tsx |  9 ++++++---
 app/contests/[id]/_setter/SetterPanel.tsx  | 23 ++++++++++++++++++++---
 app/contests/[id]/_setter/SourceForm.tsx   |  6 ++++--
 lib/question-types.ts                      |  9 +++++++++
 7 files changed, 54 insertions(+), 20 deletions(-)

$ git show -s --format='%h %ad %P%n%B' --date=format:'%m-%d %H:%M' 4ad010b
4ad010b 12-10 16:43 parent=3b9dc3d
시험: S-11 canonicalRedirect가 // 경로에서 다른 호스트로 가는 것을 재현(고치기 전)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

$ git show --stat --format= 4ad010b
 tests/unit/canonical.test.ts | 13 +++++++++++++
 1 file changed, 13 insertions(+)

$ git show -s --format='%h %ad %P%n%B' --date=format:'%m-%d %H:%M' 2f4460e
2f4460e 12-10 16:43 parent=4ad010b
S-11: canonicalRedirect를 제출 주소에서 시작해 경로만 바꾸게(방어)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

$ git show --stat --format= 2f4460e
 lib/canonical.ts | 7 ++++++-
 1 file changed, 6 insertions(+), 1 deletion(-)

$ git show -s --format='%h %ad %P%n%B' --date=format:'%m-%d %H:%M' 9de4533
9de4533 12-10 16:46 parent=2f4460e
시험: R-41/R-28 제출이 막힌 뒤 단추와 이탈 기록이 멈추는 것을 재현(고치기 전)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

$ git show --stat --format= 9de4533
 tests/e2e/attempt.spec.ts | 31 +++++++++++++++++++++++++++++++
 1 file changed, 31 insertions(+)

$ git show -s --format='%h %ad %P%n%B' --date=format:'%m-%d %H:%M' f26052a
f26052a 12-10 16:48 parent=9de4533
R-41/R-28: 제출이 막히면 단추와 이탈 기록을 다시 풀기

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

$ git show --stat --format= f26052a
 app/contests/[id]/attempt/AttemptSheet.tsx   | 15 +++++++++------
 app/contests/[id]/attempt/useLeaveTracker.ts |  9 +++++----
 docs/DESIGN.md                               |  2 +-
 3 files changed, 15 insertions(+), 11 deletions(-)

$ git show -s --format='%h %ad %P%n%B' --date=format:'%m-%d %H:%M' 076cb17
076cb17 12-10 16:50 parent=f26052a
시험: R-46 승인과 자료 저장 동시 요청에서 근거 없는 승인이 남는 것을 재현(고치기 전)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

$ git show --stat --format= 076cb17
 tests/db/fast/approve-race.test.ts | 44 ++++++++++++++++++++++++++++++++++++++
 1 file changed, 44 insertions(+)

$ git show -s --format='%h %ad %P%n%B' --date=format:'%m-%d %H:%M' 3154e2c
3154e2c 12-10 16:53 parent=076cb17
R-46: sources_guard도 대회 행을 for update로 잠가 승인과 줄 세우기(0006)

- Supabase MCP apply_migration(name sources_guard_lock)으로 적용
- db/schema.sql: 바뀐 qz_private.sources_guard를 DB에서 다시 내보냄(함수 22개 md5가 DB와 같음)
- 시험: 라운드마다 어느 쪽이 이겼는지 세어 출력(판정은 그대로)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

$ git show --stat --format= 3154e2c
 db/migrations/0006_sources_guard_lock.sql | 34 +++++++++++++++++++++++++++++++
 db/schema.sql                             |  4 ++--
 tests/db/fast/approve-race.test.ts        |  9 ++++++--
 3 files changed, 43 insertions(+), 4 deletions(-)

$ git show -s --format='%h %ad %P%n%B' --date=format:'%m-%d %H:%M' 40cd200
40cd200 12-10 16:54 parent=3154e2c
시험: S-07 횟수에 걸린 ai-draft가 자료를 덮어쓰는 것을 재현(고치기 전)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

$ git show --stat --format= 40cd200
 tests/e2e/ai-draft.spec.ts | 29 ++++++++++++++++++++++++++++-
 1 file changed, 28 insertions(+), 1 deletion(-)

$ git show -s --format='%h %ad %P%n%B' --date=format:'%m-%d %H:%M' 99e01ab
99e01ab 12-10 16:55 parent=40cd200
S-07: ai-draft에서 횟수 확인을 자료 저장보다 먼저

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

$ git show --stat --format= 99e01ab
 app/api/ai-draft/route.ts | 10 +++++-----
 docs/DESIGN.md            |  4 ++--
 2 files changed, 7 insertions(+), 7 deletions(-)

$ git show -s --format='%h %ad %P%n%B' --date=format:'%m-%d %H:%M' 59a097f
59a097f 12-10 16:55 parent=99e01ab
시험: 앱 코드의 select('*')를 찾는 저장소 시험(고치기 전, contest-view.ts에서 걸림)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

$ git show --stat --format= 59a097f
 tests/repo/no-select-star.test.ts | 16 ++++++++++++++++
 1 file changed, 16 insertions(+)

$ git show -s --format='%h %ad %P%n%B' --date=format:'%m-%d %H:%M' 8e798e8
8e798e8 12-10 16:57 parent=59a097f
select('*') 없애기: 대회 화면은 내 응시의 submitted_at만 읽고, 읽기 오류를 로그에 남김

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

$ git show --stat --format= 8e798e8
 app/contests/[id]/page.tsx |  4 ++--
 lib/contest-view.ts        | 13 +++++++++----
 2 files changed, 11 insertions(+), 6 deletions(-)

$ git show -s --format='%h %ad %P%n%B' --date=format:'%m-%d %H:%M' 8131935
8131935 12-10 16:57 parent=8e798e8
시험: S-09 길이 없는 큰 본문을 끝까지 읽는 것을 재현(고치기 전)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

$ git show --stat --format= 8131935
 tests/unit/request-guard.test.ts | 24 ++++++++++++++++++++++++
 1 file changed, 24 insertions(+)

$ git show -s --format='%h %ad %P%n%B' --date=format:'%m-%d %H:%M' b8fab7a
b8fab7a 12-10 16:58 parent=8131935
S-09: ai-draft 본문을 읽으면서 64KB를 넘으면 끊기

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

$ git show --stat --format= b8fab7a
 docs/DESIGN.md              |  2 +-
 lib/server/request-guard.ts | 32 ++++++++++++++++++++++++++++++--
 2 files changed, 31 insertions(+), 3 deletions(-)
```

## 3. 마이그레이션 목록

Supabase MCP `list_migrations`(인자 없음) 출력 원문:

```json
{"migrations":[{"version":"20261207203753","name":"tables"},{"version":"20261207204019","name":"access"},{"version":"20261207204351","name":"triggers"},{"version":"20261207204748","name":"author_functions"},{"version":"20261207205435","name":"attempt_functions"},{"version":"20261210075052","name":"sources_guard_lock"}]}
```

저장소의 마이그레이션 파일:

```text
$ git ls-files db/migrations
db/migrations/0001_tables.sql
db/migrations/0002_access.sql
db/migrations/0003_triggers.sql
db/migrations/0004_author_functions.sql
db/migrations/0005_attempt_functions.sql
db/migrations/0006_sources_guard_lock.sql
```

- DB 쪽 이름에는 번호가 없고, 파일 이름에는 번호가 있다. 이름 순서는 파일 번호 순서와 같다.

## 4. 테이블 구조(ER 다이어그램용)

Supabase MCP `list_tables`(`schemas: ["public"]`, `verbose: true`) 출력에서 기계적으로 옮겼다. 원문은 4.3에 있다.
- 「형」은 출력의 `format` 값이다.
- 「null」은 출력의 `options`에 `nullable`이 있으면 「가능」이다.
- 「외래 키」는 출력의 `foreign_key_constraints` 가운데 `source_table`이 그 테이블인 것만 옮겼다.

### 4.1 테이블마다

#### qz_profiles

- 기본 키: `user_id`
- RLS: 켜짐, 행 수(모은 때): 8
- 외래 키 `qz_profiles_user_id_fkey`: (user_id) → `auth.users`(id)

| 열 | 형 | null | 기본값 | 검사 |
|---|---|---|---|---|
| `user_id` (PK) | `uuid` | 안 됨 |  |  |
| `display_name` | `text` | 안 됨 |  | `char_length(btrim(display_name)) >= 1 AND char_length(btrim(display_name)) <= 30` |
| `role` | `text` | 안 됨 |  | `role = ANY (ARRAY['setter'::text, 'player'::text])` |
| `created_at` | `timestamptz` | 안 됨 | `now()` |  |

#### qz_contests

- 기본 키: `id`
- RLS: 켜짐, 행 수(모은 때): 560
- 외래 키 `qz_contests_setter_id_fkey`: (setter_id) → `public.qz_profiles`(user_id)

| 열 | 형 | null | 기본값 | 검사 |
|---|---|---|---|---|
| `id` (PK) | `uuid` | 안 됨 | `gen_random_uuid()` |  |
| `setter_id` | `uuid` | 안 됨 | `auth.uid()` |  |
| `title` | `text` | 안 됨 |  | `char_length(btrim(title)) >= 1 AND char_length(btrim(title)) <= 100` |
| `starts_at` | `timestamptz` | 안 됨 |  |  |
| `ends_at` | `timestamptz` | 안 됨 |  |  |
| `created_at` | `timestamptz` | 안 됨 | `now()` |  |

#### qz_contest_sources

- 기본 키: `contest_id`
- RLS: 켜짐, 행 수(모은 때): 347
- 외래 키 `qz_contest_sources_contest_id_fkey`: (contest_id) → `public.qz_contests`(id)

| 열 | 형 | null | 기본값 | 검사 |
|---|---|---|---|---|
| `contest_id` (PK) | `uuid` | 안 됨 |  |  |
| `body` | `text` | 안 됨 |  | `char_length(body) <= 20000` |
| `updated_at` | `timestamptz` | 안 됨 | `now()` |  |

#### qz_questions

- 기본 키: `id`
- RLS: 켜짐, 행 수(모은 때): 2181
- 외래 키 `qz_questions_contest_id_fkey`: (contest_id) → `public.qz_contests`(id)

| 열 | 형 | null | 기본값 | 검사 |
|---|---|---|---|---|
| `id` (PK) | `uuid` | 안 됨 | `gen_random_uuid()` |  |
| `contest_id` | `uuid` | 안 됨 |  |  |
| `body` | `text` | 안 됨 |  | `char_length(btrim(body)) >= 1 AND char_length(btrim(body)) <= 1000` |
| `choices` | `_text` | 안 됨 |  | `array_ndims(choices) = 1 AND array_lower(choices, 1) = 1 AND cardinality(choices) = 4 AND array_position(choices, NULL::text) IS NULL AND char_length(choices[1]) <= 200 AND char_length(choices[2]) <= 200 AND char_length(choices[3]) <= 200 AND char_length(choices[4]) <= 200` |
| `correct_choice` | `int2` | 안 됨 |  | `correct_choice >= 1 AND correct_choice <= 4` |
| `approved` | `bool` | 안 됨 | `false` |  |
| `criterion` | `text` | 안 됨 | `''::text` | `char_length(criterion) <= 500` |
| `evidence` | `text` | 안 됨 | `''::text` | `char_length(evidence) <= 1000` |
| `evidence_source` | `text` | 안 됨 | `''::text` | `char_length(evidence_source) <= 300` |
| `origin` | `text` | 안 됨 | `'manual'::text` | `origin = ANY (ARRAY['manual'::text, 'ai'::text])` |
| `created_at` | `timestamptz` | 안 됨 | `now()` |  |

#### qz_attempts

- 기본 키: `id`
- RLS: 켜짐, 행 수(모은 때): 203
- 외래 키 `qz_attempts_player_id_fkey`: (player_id) → `public.qz_profiles`(user_id)
- 외래 키 `qz_attempts_contest_id_fkey`: (contest_id) → `public.qz_contests`(id)

| 열 | 형 | null | 기본값 | 검사 |
|---|---|---|---|---|
| `id` (PK) | `uuid` | 안 됨 | `gen_random_uuid()` |  |
| `contest_id` | `uuid` | 안 됨 |  |  |
| `player_id` | `uuid` | 안 됨 |  |  |
| `started_at` | `timestamptz` | 안 됨 | `now()` |  |
| `submitted_at` | `timestamptz` | 가능 |  |  |
| `score` | `int4` | 가능 |  | `score >= 0` |
| `is_late` | `bool` | 가능 |  |  |
| `leave_count` | `int4` | 안 됨 | `0` | `leave_count >= 0` |

#### qz_attempt_items

- 기본 키: `attempt_id`, `position`
- RLS: 켜짐, 행 수(모은 때): 1105
- 외래 키 `qz_attempt_items_question_id_fkey`: (question_id) → `public.qz_questions`(id)
- 외래 키 `qz_attempt_items_attempt_id_fkey`: (attempt_id) → `public.qz_attempts`(id)

| 열 | 형 | null | 기본값 | 검사 |
|---|---|---|---|---|
| `attempt_id` (PK) | `uuid` | 안 됨 |  |  |
| `position` (PK) | `int2` | 안 됨 |  | `"position" >= 1 AND "position" <= 20` |
| `question_id` | `uuid` | 안 됨 |  |  |
| `choice_order` | `_int2` | 안 됨 |  | `array_ndims(choice_order) = 1 AND array_lower(choice_order, 1) = 1 AND cardinality(choice_order) = 4 AND choice_order @> '{1,2,3,4}'::smallint[]` |

#### qz_responses

- 기본 키: `attempt_id`, `question_id`
- RLS: 켜짐, 행 수(모은 때): 685
- 외래 키 `qz_responses_item_fkey`: (attempt_id, question_id) → `public.qz_attempt_items`(attempt_id, question_id)

| 열 | 형 | null | 기본값 | 검사 |
|---|---|---|---|---|
| `attempt_id` (PK) | `uuid` | 안 됨 |  |  |
| `question_id` (PK) | `uuid` | 안 됨 |  |  |
| `choice` | `int2` | 가능 |  | `choice >= 1 AND choice <= 4` |

#### qz_ai_requests

- 기본 키: `id`
- RLS: 켜짐, 행 수(모은 때): 38
- 외래 키: 출력에 없음

| 열 | 형 | null | 기본값 | 검사 |
|---|---|---|---|---|
| `id` (PK) | `int8` (identity ALWAYS) | 안 됨 |  |  |
| `user_id` | `uuid` | 안 됨 |  |  |
| `contest_id` | `uuid` | 안 됨 |  |  |
| `created_at` | `timestamptz` | 안 됨 | `now()` |  |

### 4.2 Mermaid erDiagram

4.1과 같은 출력에서 만들었다. 관계선은 외래 키마다 하나다. 카디널리티 기호는 외래 키가 있다는 것만 나타내며(`}o--||`), 1:1인지 1:N인지는 출력이 말하지 않으므로 모두 같은 기호로 그렸다.

```mermaid
erDiagram
  qz_profiles {
    uuid user_id PK,FK
    text display_name
    text role
    timestamptz created_at
  }
  qz_contests {
    uuid id PK
    uuid setter_id FK
    text title
    timestamptz starts_at
    timestamptz ends_at
    timestamptz created_at
  }
  qz_contest_sources {
    uuid contest_id PK,FK
    text body
    timestamptz updated_at
  }
  qz_questions {
    uuid id PK
    uuid contest_id FK
    text body
    text_array choices
    int2 correct_choice
    bool approved
    text criterion
    text evidence
    text evidence_source
    text origin
    timestamptz created_at
  }
  qz_attempts {
    uuid id PK
    uuid contest_id FK
    uuid player_id FK
    timestamptz started_at
    timestamptz submitted_at
    int4 score
    bool is_late
    int4 leave_count
  }
  qz_attempt_items {
    uuid attempt_id PK,FK
    int2 position PK
    uuid question_id FK
    int2_array choice_order
  }
  qz_responses {
    uuid attempt_id PK,FK
    uuid question_id PK,FK
    int2 choice
  }
  qz_ai_requests {
    int8 id PK
    uuid user_id
    uuid contest_id
    timestamptz created_at
  }
  qz_profiles }o--|| auth_users : "qz_profiles_user_id_fkey"
  qz_contests }o--|| qz_profiles : "qz_contests_setter_id_fkey"
  qz_attempts }o--|| qz_profiles : "qz_attempts_player_id_fkey"
  qz_contest_sources }o--|| qz_contests : "qz_contest_sources_contest_id_fkey"
  qz_attempts }o--|| qz_contests : "qz_attempts_contest_id_fkey"
  qz_questions }o--|| qz_contests : "qz_questions_contest_id_fkey"
  qz_attempt_items }o--|| qz_questions : "qz_attempt_items_question_id_fkey"
  qz_attempt_items }o--|| qz_attempts : "qz_attempt_items_attempt_id_fkey"
  qz_responses }o--|| qz_attempt_items : "qz_responses_item_fkey"
```

- `auth_users`는 Supabase의 `auth.users`다(Mermaid 이름에 점을 쓸 수 없어 바꿈). 열은 이 출력에 없다.

### 4.3 출력 원문

<details><summary>list_tables 출력(JSON 한 줄)</summary>

```json
{"tables":[{"name":"public.qz_profiles","rls_enabled":true,"rows":8,"columns":[{"name":"user_id","data_type":"uuid","format":"uuid","options":["updatable"]},{"name":"display_name","data_type":"text","format":"text","options":["updatable"],"check":"char_length(btrim(display_name)) >= 1 AND char_length(btrim(display_name)) <= 30"},{"name":"role","data_type":"text","format":"text","options":["updatable"],"check":"role = ANY (ARRAY['setter'::text, 'player'::text])"},{"name":"created_at","data_type":"timestamp with time zone","format":"timestamptz","options":["updatable"],"default_value":"now()"}],"primary_keys":["user_id"],"foreign_key_constraints":[{"name":"qz_profiles_user_id_fkey","source_table":"public.qz_profiles","source_columns":["user_id"],"target_table":"auth.users","target_columns":["id"]},{"name":"qz_contests_setter_id_fkey","source_table":"public.qz_contests","source_columns":["setter_id"],"target_table":"public.qz_profiles","target_columns":["user_id"]},{"name":"qz_attempts_player_id_fkey","source_table":"public.qz_attempts","source_columns":["player_id"],"target_table":"public.qz_profiles","target_columns":["user_id"]}]},{"name":"public.qz_contests","rls_enabled":true,"rows":560,"columns":[{"name":"id","data_type":"uuid","format":"uuid","options":["updatable"],"default_value":"gen_random_uuid()"},{"name":"setter_id","data_type":"uuid","format":"uuid","options":["updatable"],"default_value":"auth.uid()"},{"name":"title","data_type":"text","format":"text","options":["updatable"],"check":"char_length(btrim(title)) >= 1 AND char_length(btrim(title)) <= 100"},{"name":"starts_at","data_type":"timestamp with time zone","format":"timestamptz","options":["updatable"]},{"name":"ends_at","data_type":"timestamp with time zone","format":"timestamptz","options":["updatable"]},{"name":"created_at","data_type":"timestamp with time zone","format":"timestamptz","options":["updatable"],"default_value":"now()"}],"primary_keys":["id"],"foreign_key_constraints":[{"name":"qz_contest_sources_contest_id_fkey","source_table":"public.qz_contest_sources","source_columns":["contest_id"],"target_table":"public.qz_contests","target_columns":["id"]},{"name":"qz_contests_setter_id_fkey","source_table":"public.qz_contests","source_columns":["setter_id"],"target_table":"public.qz_profiles","target_columns":["user_id"]},{"name":"qz_attempts_contest_id_fkey","source_table":"public.qz_attempts","source_columns":["contest_id"],"target_table":"public.qz_contests","target_columns":["id"]},{"name":"qz_questions_contest_id_fkey","source_table":"public.qz_questions","source_columns":["contest_id"],"target_table":"public.qz_contests","target_columns":["id"]}]},{"name":"public.qz_contest_sources","rls_enabled":true,"rows":347,"columns":[{"name":"contest_id","data_type":"uuid","format":"uuid","options":["updatable"]},{"name":"body","data_type":"text","format":"text","options":["updatable"],"check":"char_length(body) <= 20000"},{"name":"updated_at","data_type":"timestamp with time zone","format":"timestamptz","options":["updatable"],"default_value":"now()"}],"primary_keys":["contest_id"],"foreign_key_constraints":[{"name":"qz_contest_sources_contest_id_fkey","source_table":"public.qz_contest_sources","source_columns":["contest_id"],"target_table":"public.qz_contests","target_columns":["id"]}]},{"name":"public.qz_questions","rls_enabled":true,"rows":2181,"columns":[{"name":"id","data_type":"uuid","format":"uuid","options":["updatable"],"default_value":"gen_random_uuid()"},{"name":"contest_id","data_type":"uuid","format":"uuid","options":["updatable"]},{"name":"body","data_type":"text","format":"text","options":["updatable"],"check":"char_length(btrim(body)) >= 1 AND char_length(btrim(body)) <= 1000"},{"name":"choices","data_type":"ARRAY","format":"_text","options":["updatable"],"check":"array_ndims(choices) = 1 AND array_lower(choices, 1) = 1 AND cardinality(choices) = 4 AND array_position(choices, NULL::text) IS NULL AND char_length(choices[1]) <= 200 AND char_length(choices[2]) <= 200 AND char_length(choices[3]) <= 200 AND char_length(choices[4]) <= 200"},{"name":"correct_choice","data_type":"smallint","format":"int2","options":["updatable"],"check":"correct_choice >= 1 AND correct_choice <= 4"},{"name":"approved","data_type":"boolean","format":"bool","options":["updatable"],"default_value":"false"},{"name":"criterion","data_type":"text","format":"text","options":["updatable"],"default_value":"''::text","check":"char_length(criterion) <= 500"},{"name":"evidence","data_type":"text","format":"text","options":["updatable"],"default_value":"''::text","check":"char_length(evidence) <= 1000"},{"name":"evidence_source","data_type":"text","format":"text","options":["updatable"],"default_value":"''::text","check":"char_length(evidence_source) <= 300"},{"name":"origin","data_type":"text","format":"text","options":["updatable"],"default_value":"'manual'::text","check":"origin = ANY (ARRAY['manual'::text, 'ai'::text])"},{"name":"created_at","data_type":"timestamp with time zone","format":"timestamptz","options":["updatable"],"default_value":"now()"}],"primary_keys":["id"],"foreign_key_constraints":[{"name":"qz_attempt_items_question_id_fkey","source_table":"public.qz_attempt_items","source_columns":["question_id"],"target_table":"public.qz_questions","target_columns":["id"]},{"name":"qz_questions_contest_id_fkey","source_table":"public.qz_questions","source_columns":["contest_id"],"target_table":"public.qz_contests","target_columns":["id"]}]},{"name":"public.qz_attempts","rls_enabled":true,"rows":203,"columns":[{"name":"id","data_type":"uuid","format":"uuid","options":["updatable"],"default_value":"gen_random_uuid()"},{"name":"contest_id","data_type":"uuid","format":"uuid","options":["updatable"]},{"name":"player_id","data_type":"uuid","format":"uuid","options":["updatable"]},{"name":"started_at","data_type":"timestamp with time zone","format":"timestamptz","options":["updatable"],"default_value":"now()"},{"name":"submitted_at","data_type":"timestamp with time zone","format":"timestamptz","options":["nullable","updatable"]},{"name":"score","data_type":"integer","format":"int4","options":["nullable","updatable"],"check":"score >= 0"},{"name":"is_late","data_type":"boolean","format":"bool","options":["nullable","updatable"]},{"name":"leave_count","data_type":"integer","format":"int4","options":["updatable"],"default_value":"0","check":"leave_count >= 0"}],"primary_keys":["id"],"foreign_key_constraints":[{"name":"qz_attempts_player_id_fkey","source_table":"public.qz_attempts","source_columns":["player_id"],"target_table":"public.qz_profiles","target_columns":["user_id"]},{"name":"qz_attempt_items_attempt_id_fkey","source_table":"public.qz_attempt_items","source_columns":["attempt_id"],"target_table":"public.qz_attempts","target_columns":["id"]},{"name":"qz_attempts_contest_id_fkey","source_table":"public.qz_attempts","source_columns":["contest_id"],"target_table":"public.qz_contests","target_columns":["id"]}]},{"name":"public.qz_attempt_items","rls_enabled":true,"rows":1105,"columns":[{"name":"attempt_id","data_type":"uuid","format":"uuid","options":["updatable"]},{"name":"position","data_type":"smallint","format":"int2","options":["updatable"],"check":"\"position\" >= 1 AND \"position\" <= 20"},{"name":"question_id","data_type":"uuid","format":"uuid","options":["updatable"]},{"name":"choice_order","data_type":"ARRAY","format":"_int2","options":["updatable"],"check":"array_ndims(choice_order) = 1 AND array_lower(choice_order, 1) = 1 AND cardinality(choice_order) = 4 AND choice_order @> '{1,2,3,4}'::smallint[]"}],"primary_keys":["attempt_id","position"],"foreign_key_constraints":[{"name":"qz_attempt_items_question_id_fkey","source_table":"public.qz_attempt_items","source_columns":["question_id"],"target_table":"public.qz_questions","target_columns":["id"]},{"name":"qz_attempt_items_attempt_id_fkey","source_table":"public.qz_attempt_items","source_columns":["attempt_id"],"target_table":"public.qz_attempts","target_columns":["id"]},{"name":"qz_responses_item_fkey","source_table":"public.qz_responses","source_columns":["attempt_id","question_id"],"target_table":"public.qz_attempt_items","target_columns":["attempt_id","question_id"]}]},{"name":"public.qz_responses","rls_enabled":true,"rows":685,"columns":[{"name":"attempt_id","data_type":"uuid","format":"uuid","options":["updatable"]},{"name":"question_id","data_type":"uuid","format":"uuid","options":["updatable"]},{"name":"choice","data_type":"smallint","format":"int2","options":["nullable","updatable"],"check":"choice >= 1 AND choice <= 4"}],"primary_keys":["attempt_id","question_id"],"foreign_key_constraints":[{"name":"qz_responses_item_fkey","source_table":"public.qz_responses","source_columns":["attempt_id","question_id"],"target_table":"public.qz_attempt_items","target_columns":["attempt_id","question_id"]}]},{"name":"public.qz_ai_requests","rls_enabled":true,"rows":38,"columns":[{"name":"id","data_type":"bigint","format":"int8","options":["identity","updatable"],"identity_generation":"ALWAYS"},{"name":"user_id","data_type":"uuid","format":"uuid","options":["updatable"]},{"name":"contest_id","data_type":"uuid","format":"uuid","options":["updatable"]},{"name":"created_at","data_type":"timestamp with time zone","format":"timestamptz","options":["updatable"],"default_value":"now()"}],"primary_keys":["id"]}]}
```

</details>

## 5. 화면 경로와 표지

### 5.1 경로 파일과 앱 코드의 표지

```text
$ git ls-files app | grep -E "/(page|route)\.tsx?$"
app/api/ai-draft/route.ts
app/auth/callback/route.ts
app/contests/[id]/attempt/page.tsx
app/contests/[id]/attempts/page.tsx
app/contests/[id]/leaderboard/page.tsx
app/contests/[id]/my-answers/page.tsx
app/contests/[id]/page.tsx
app/contests/new/page.tsx
app/onboarding/page.tsx
app/page.tsx

$ git grep -n -o -E "data-testid=(\"[^\"]+\"|\{[^}]+\})" -- app
app/_components/ContestList.tsx:26:data-testid="contest-link"
app/_components/Footer.tsx:6:data-testid="build-sha"
app/_components/Footer.tsx:8:data-testid="submitter"
app/_components/Header.tsx:14:data-testid="logout"
app/_components/LoginForm.tsx:14:data-testid="login-email"
app/_components/LoginForm.tsx:17:data-testid="login-password"
app/_components/LoginForm.tsx:19:data-testid="login-submit"
app/_components/LoginForm.tsx:24:data-testid="login-github"
app/_components/ResultLine.tsx:5:data-testid="result"
app/contests/[id]/_player/PlayerPanel.tsx:21:data-testid="my-answers-link"
app/contests/[id]/_player/PlayerPanel.tsx:40:data-testid="start-attempt"
app/contests/[id]/_setter/AiDraftButton.tsx:27:data-testid="question-body"
app/contests/[id]/_setter/AiDraftButton.tsx:62:data-testid="ai-draft"
app/contests/[id]/_setter/ApprovedCard.tsx:25:data-testid="question-unapprove"
app/contests/[id]/_setter/DraftCard.tsx:33:data-testid="question-approve"
app/contests/[id]/_setter/QuestionForm.tsx:76:data-testid="question-body"
app/contests/[id]/_setter/QuestionForm.tsx:82:data-testid={`question-choice-${i + 1}
app/contests/[id]/_setter/QuestionForm.tsx:92:data-testid="question-correct"
app/contests/[id]/_setter/QuestionForm.tsx:103:data-testid="question-criterion"
app/contests/[id]/_setter/QuestionForm.tsx:115:data-testid="question-evidence"
app/contests/[id]/_setter/QuestionForm.tsx:126:data-testid="question-evidence-source"
app/contests/[id]/_setter/QuestionForm.tsx:134:data-testid="question-save"
app/contests/[id]/_setter/SetterPanel.tsx:82:data-testid="question-body"
app/contests/[id]/_setter/SourceForm.tsx:34:data-testid="source-text"
app/contests/[id]/_setter/SourceForm.tsx:43:data-testid="source-save"
app/contests/[id]/attempt/AttemptSheet.tsx:112:data-testid="attempt-question"
app/contests/[id]/attempt/AttemptSheet.tsx:117:data-testid="answer-choice"
app/contests/[id]/attempt/AttemptSheet.tsx:130:data-testid="submit-answers"
app/contests/[id]/attempts/page.tsx:70:data-testid="leave-count"
app/contests/[id]/leaderboard/page.tsx:38:data-testid="leaderboard-row"
app/contests/[id]/leaderboard/page.tsx:39:data-testid="rank"
app/contests/[id]/leaderboard/page.tsx:40:data-testid="name"
app/contests/[id]/leaderboard/page.tsx:41:data-testid="score"
app/contests/[id]/leaderboard/page.tsx:42:data-testid="elapsed"
app/contests/[id]/my-answers/page.tsx:41:data-testid="my-answers"
app/contests/[id]/my-answers/page.tsx:43:data-testid="my-score"
app/contests/[id]/my-answers/page.tsx:48:data-testid="my-answer-row"
app/contests/[id]/my-answers/page.tsx:50:data-testid="my-choice"
app/contests/[id]/my-answers/page.tsx:54:data-testid="correct-choice"
app/contests/[id]/page.tsx:40:data-testid="leaderboard-link"
app/contests/new/ContestForm.tsx:16:data-testid="contest-title"
app/contests/new/ContestForm.tsx:20:data-testid="contest-starts"
app/contests/new/ContestForm.tsx:23:data-testid="contest-ends"
app/contests/new/ContestForm.tsx:27:data-testid="contest-save"
app/page.tsx:18:data-testid="contest-new"
```

### 5.2 화면 사이의 링크와 이동

```text
$ git grep -n -E "router.push|href=" -- "app/contests/[id]/_player/PlayerPanel.tsx" "app/contests/[id]/page.tsx" app/_components/ContestList.tsx app/page.tsx
app/_components/ContestList.tsx:26:              <Link data-testid="contest-link" href={`/contests/${c.id}`}>
app/contests/[id]/_player/PlayerPanel.tsx:21:        <Link data-testid="my-answers-link" href={`/contests/${contestId}/my-answers`}>
app/contests/[id]/_player/PlayerPanel.tsx:30:        <Link href={`/contests/${contestId}/attempt`}>이어 풀기</Link>
app/contests/[id]/page.tsx:40:        <Link data-testid="leaderboard-link" href={`/contests/${id}/leaderboard`}>
app/contests/[id]/page.tsx:43:        {view.isOwner && <Link href={`/contests/${id}/attempts`}>응시 목록</Link>}
app/page.tsx:18:          <Link data-testid="contest-new" href="/contests/new">
$ git grep -n "redirect(" -- app
app/actions/attempts.ts:18:  redirect(`/contests/${contestId}/attempt`)
app/actions/auth.ts:20:  redirect('/')
app/actions/auth.ts:32:    redirect('/?login=failed')
app/actions/auth.ts:34:  redirect(data.url)
app/actions/auth.ts:41:  redirect('/')
app/actions/contests.ts:41:  redirect(`/contests/${data.id}`)
app/actions/profile.ts:18:  redirect('/')
app/auth/callback/route.ts:13:  if (!code) return NextResponse.redirect(new URL('/?login=failed', site))
app/auth/callback/route.ts:19:    return NextResponse.redirect(new URL('/?login=failed', site))
app/auth/callback/route.ts:24:  return NextResponse.redirect(new URL(to, site))
app/contests/[id]/attempt/page.tsx:18:    if (error.message === 'QZ_NO_ATTEMPT' || error.message === 'QZ_LOGIN') redirect(`/contests/${id}`)
app/layout.tsx:25:    if (!allowsNoRole(path)) redirect('/onboarding')
app/onboarding/page.tsx:15:  if (!user) redirect('/')
app/onboarding/page.tsx:16:  if (await getMyProfile()) redirect('/')
```

### 5.3 배포 주소에서 화면마다 실제로 붙은 표지

`testid-check` 스킬(공고 2.6.11항 점검 코드, `tests/e2e/testid-check.ts`)을 배포 주소에서 돌린 출력 원문이다. ①은 있는 표지, ②는 공고 목록에 없는 표지다. `testids.spec.ts`가 ②로 허용한 것은 「대회 화면 S1 시작 전」의 `question-unapprove` 하나다.

```text
$ git log -1 --oneline
23ad6ff 문서: 개발자 도구 콘솔에서 하는 거절 확인 코드(준비 코드와 공격 11개, 정상 결과)
$ curl -s https://quiz-contest-final.vercel.app/ | grep -o build-sha
data-testid="build-sha">67ee685
$ npx playwright test -c tests/playwright.config.ts testids --reporter=list

Running 3 tests using 1 worker

[첫 화면 A] ① 7: login-email, login-password, login-submit, login-github, contest-link, build-sha, submitter | ② 0: 없음
  ok 1 [chromium] › tests\e2e\testids.spec.ts:36:1 › 첫 화면(외부인) (6.1s)
[첫 화면 S1] ① 5: logout, contest-new, contest-link, build-sha, submitter | ② 0: 없음
[개최 화면 S1] ① 7: logout, contest-title, contest-starts, contest-ends, contest-save, build-sha, submitter | ② 0: 없음
[대회 화면 S1 시작 전] ① 18: logout, question-body, question-choice-1, question-choice-2, question-choice-3, question-choice-4, question-correct, question-save, source-text, source-save, ai-draft, question-criterion, question-evidence, question-evidence-source, question-approve, leaderboard-link, build-sha, submitter | ② 1: question-unapprove
  ok 2 [chromium] › tests\e2e\testids.spec.ts:41:1 › 첫 화면·개최 화면·대회 화면(출제자1) (12.9s)
[대회 화면 P 응시 전] ① 5: logout, start-attempt, leaderboard-link, build-sha, submitter | ② 0: 없음
[응시 화면 P] ① 6: logout, attempt-question, answer-choice, submit-answers, build-sha, submitter | ② 0: 없음
[대회 화면 P 제출 뒤] ① 5: logout, my-answers-link, leaderboard-link, build-sha, submitter | ② 0: 없음
[내 답안 P 공개 전] ① 7: logout, my-answers, my-score, my-answer-row, my-choice, build-sha, submitter | ② 0: 없음
[응시 목록 S1] ① 4: logout, leave-count, build-sha, submitter | ② 0: 없음
[순위표 A] ① 7: leaderboard-row, rank, name, score, elapsed, build-sha, submitter | ② 0: 없음
  ok 3 [chromium] › tests\e2e\testids.spec.ts:55:1 › 대회 화면·응시 화면·제출 뒤·내 답안(응시자2), 응시 목록(출제자1), 순위표(외부인) (33.6s)

  3 passed (1.0m)
```

### 5.4 경로와 화면 이름

5.3의 화면 이름이 어느 경로인지는 `tests/e2e/testids.spec.ts`가 연 주소(`page.goto`)나 누른 링크(5.2)로 정했다.

| 경로 | 파일 | 5.3의 화면 | 실제로 본 표지(①) |
|---|---|---|---|
| `/` | `app/page.tsx` | 첫 화면 A | login-email, login-password, login-submit, login-github, contest-link, build-sha, submitter |
|  |  | 첫 화면 S1 | logout, contest-new, contest-link, build-sha, submitter |
| `/contests/new` | `app/contests/new/page.tsx` | 개최 화면 S1 | logout, contest-title, contest-starts, contest-ends, contest-save, build-sha, submitter |
| `/contests/[id]` | `app/contests/[id]/page.tsx` | 대회 화면 S1 시작 전 | logout, question-body, question-choice-1, question-choice-2, question-choice-3, question-choice-4, question-correct, question-save, source-text, source-save, ai-draft, question-criterion, question-evidence, question-evidence-source, question-approve, leaderboard-link, build-sha, submitter |
|  |  | 대회 화면 P 응시 전 | logout, start-attempt, leaderboard-link, build-sha, submitter |
|  |  | 대회 화면 P 제출 뒤 | logout, my-answers-link, leaderboard-link, build-sha, submitter |
| `/contests/[id]/attempt` | `app/contests/[id]/attempt/page.tsx` | 응시 화면 P | logout, attempt-question, answer-choice, submit-answers, build-sha, submitter |
| `/contests/[id]/my-answers` | `app/contests/[id]/my-answers/page.tsx` | 내 답안 P 공개 전 | logout, my-answers, my-score, my-answer-row, my-choice, build-sha, submitter |
| `/contests/[id]/attempts` | `app/contests/[id]/attempts/page.tsx` | 응시 목록 S1 | logout, leave-count, build-sha, submitter |
| `/contests/[id]/leaderboard` | `app/contests/[id]/leaderboard/page.tsx` | 순위표 A | leaderboard-row, rank, name, score, elapsed, build-sha, submitter |
| `/onboarding` | `app/onboarding/page.tsx` | 5.3에 없음 | 표지 없음(`git grep -n "data-testid" -- app/onboarding` 결과 없음, 6.2) |
| `/auth/callback` | `app/auth/callback/route.ts` | 화면 아님(GitHub 로그인 뒤 돌아오는 경로) | — |
| `/api/ai-draft` | `app/api/ai-draft/route.ts` | 화면 아님(AI 초안 요청) | — |

- 「응시 화면 P」는 `start-attempt`를 눌러 연 화면이다. 그 서버 동작이 `/contests/${contestId}/attempt`로 보낸다(5.2의 `app/actions/attempts.ts:18`).
- 「내 답안 P 공개 전」은 `my-answers-link`를 눌러 연 화면이다(5.2의 `PlayerPanel.tsx:21`).
- 5.1의 코드에는 있지만 5.3의 실행 점검 화면에는 나오지 않은 표지가 셋 있다.
  - `result`: 동작 뒤에만 그림
  - `correct-choice`: 정답 공개 뒤의 내 답안
  - `question-unapprove`: ②로만 나옴
  - 이 셋이 실제 화면에 나오는지는 이번 점검에서 확인하지 않음.

## 6. 남은 한계와 확인하지 않은 것

### 6.1 DESIGN 14장(알려진 한계) 원문

```text
$ sed -n 1036,1041p docs/DESIGN.md
## 14. 알려진 한계

- 브라우저가 이탈 신호를 보내지 않으면 기록할 수 없다(R-28). 새로 고침 중의 hidden 신호를 빼는 방법도 브라우저마다 조금 다를 수 있다.
- 다른 기기로 하는 검색은 막을 수 없다(PRD 2.2절).
- 무료 모델이 채점 때 모두 막히면 AI 초안은 「실패」가 된다. 이것은 기본 기능 ⑧의 실패 경로로 처리된다.
- `now()`는 트랜잭션 시작 시각이다. 한 요청이 아주 짧은 순간 시각 경계에 걸칠 수 있으나, 승인과 응시 시작은 대회 행 잠금으로 서로 엇갈리지 않게 했다(4.5절).
```

### 6.2 확인하지 않은 것

근거로 쓴 명령 출력:

```text
$ grep -n "projects\|name:\|devices" tests/playwright.config.ts
3:import { defineConfig, devices } from '@playwright/test'
22:  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
$ grep -rn "test.skip\|QZ_LATE" tests/e2e/*.ts
tests/e2e/refresh-order-player.spec.ts:7:// 지각은 300초를 기다려야 해서 QZ_LATE=1일 때만 한 번 돈다.
tests/e2e/refresh-order-player.spec.ts:107:  test.skip(process.env.QZ_LATE !== '1', 'QZ_LATE=1일 때만(300초 기다림)')
tests/e2e/refresh-order-player.spec.ts:177:  test.skip(!free, 'norole1·norole2 모두 이미 역할이 있어 역할 선택 화면이 열리지 않는다')
$ grep -c . app/onboarding/page.tsx; git grep -n "data-testid" -- app/onboarding
(exit 1)
$ git status -sb | head -1
## main...origin/main [ahead 1]
```

| 무엇 | 확인하지 않은 까닭(사실) |
|---|---|
| Chromium 밖의 브라우저(Firefox, Safari)에서의 동작, DESIGN 14장 첫 항목의 「브라우저마다 다를 수 있는」 hidden 신호 | Playwright 설정의 `projects`가 `chromium` 하나다(위 출력 `playwright.config.ts:22`) |
| e2e 「역할 고르기(막힘 경로)」 | 시험이 `norole1·norole2 모두 이미 역할이 있어`서 건너뛴다(위 출력 `refresh-order-player.spec.ts:177`). 배포 주소 e2e 전체에서도 `-`(건너뜀)였다(`docs/REVIEW-1.md` 4장) |
| 역할 선택 화면(`/onboarding`)의 표지 | 5.3의 실행 점검에 이 화면이 없고, 코드에도 표지가 없다(위 `git grep` 결과 없음, `exit 1`) |
| `result`, `correct-choice`의 실제 화면 표시(5.3 점검 기준) | 5.4 끝 참고. 다른 e2e 시험이 이 표지를 쓰는지는 이 자료에서 따로 세지 않았다 |
| SetterPanel 사례의 고치기 전 재현 | 출력이 커밋 `e694838` 메시지에만 있다(2.4). 이번에 다시 돌리지 않았다 |
| `docs/attack-console.md` 코드를 사람이 개발자 도구 콘솔에 붙여 넣는 경우 | 2026-12-10에 같은 코드 블록을 Playwright가 배포 주소의 페이지에서 돌렸다(그 문서 7장). 사람이 콘솔에 붙여 넣어 돌린 기록은 없다 |
| `attack-console.md` (사)의 공개 뒤 결과 | 대회 B의 정답 공개(2026-12-11 20:21:20, 한국 시각) 전에만 돌렸다 |
| 이 문서를 푸시한 뒤의 배포 `build-sha` | 모을 때 배포는 `67ee685`, 저장소는 `23ad6ff`(`ahead 1`, 위 출력)였다. 이 문서의 커밋이 배포됐는지는 확인하지 않았다 |
| leaked password protection | 켜지 않았다. 이 조직은 free 요금제이고, Supabase 문서에는 Pro 요금제부터라고 되어 있다(`docs/REVIEW-1.md`) |
