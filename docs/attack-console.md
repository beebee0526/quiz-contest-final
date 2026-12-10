# 개발자 도구 콘솔에서 하는 거절 확인

배포 주소(https://quiz-contest-final.vercel.app)의 개발자 도구 콘솔에 붙여 넣어, 화면을 거치지 않은 직접 요청을 DB가 거절하는지 사람이 확인하는 코드다(강의 노트 8.5.3.2목 방식).

- 앱 코드는 바꾸지 않는다. 이 문서의 코드는 콘솔에서만 돈다.
- 비밀번호는 코드에 쓰지 않는다. 로그인은 화면의 로그인 양식으로 하고, 준비 코드는 그 탭의 세션 쿠키를 읽어 쓴다.
- 코드에 들어 있는 키는 공개용 publishable 키다(앱이 브라우저에 내려보내는 값과 같다). secret 키는 쓰지 않는다.

## 1. 쓰는 차례

1. 배포 주소를 연다. 확인할 역할로 화면에서 로그인한다(외부인 확인은 로그아웃한 상태로).
2. F12 → Console 탭. 「붙여 넣기 허용」 경고가 나오면 안내대로 `allow pasting`을 입력한다.
3. 2장의 준비 코드를 붙여 넣는다. 「접속: …」 줄로 누구로 접속했는지 확인한다.
4. 그 역할의 공격 코드를 하나씩 붙여 넣고, 출력이 「정상이면 나와야 하는 결과」와 같은지 본다.
5. 다른 역할로 바꾸려면 화면에서 로그아웃·로그인한 뒤 **준비 코드부터 다시** 붙여 넣는다(세션을 준비할 때 한 번 읽기 때문이다).

- 출력 한 줄은 `이름 HTTP상태 오류코드 오류글` 또는 `이름 HTTP상태 받은자료(JSON)` 모양이다.
- 토큰은 1시간쯤 뒤 만료된다. 준비 코드가 「토큰이 만료됐습니다」를 내면 화면을 새로 고친 뒤(앱이 쿠키를 갱신한다) 준비 코드를 다시 붙여 넣는다.

## 2. 준비 코드(모든 역할 공통)

```js
// @block 준비
// 이 탭에 로그인한 쿠키의 세션으로 window.sb를 만든다. 비밀번호는 쓰지 않는다. 로그인하지 않았으면 외부인(anon)이다.
const SUPABASE_URL = 'https://utitmptntcphnlxdotol.supabase.co'
const PUBLISHABLE_KEY = 'sb_publishable_ySE0IqEbHzHzx92GKy3GCg__eDVtIbA' // 공개용 키. secret 키가 아니다
const COOKIE = 'sb-utitmptntcphnlxdotol-auth-token'

const jar = Object.fromEntries(
  document.cookie.split('; ').filter(Boolean).map((c) => {
    const i = c.indexOf('=')
    return [c.slice(0, i), decodeURIComponent(c.slice(i + 1))]
  }),
)
// 세션이 길면 쿠키가 .0, .1 … 조각으로 나뉜다(@supabase/ssr). 값은 「base64-」 + base64url(JSON)이다
let raw = jar[COOKIE] ?? ''
for (let i = 0; jar[`${COOKIE}.${i}`] !== undefined; i++) raw += jar[`${COOKIE}.${i}`]
const fromB64url = (s) => {
  const b = s.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b + '='.repeat((4 - (b.length % 4)) % 4))
  return new TextDecoder().decode(Uint8Array.from(bin, (ch) => ch.charCodeAt(0)))
}
const session = raw ? JSON.parse(raw.startsWith('base64-') ? fromB64url(raw.slice(7)) : raw) : null
if (session && session.expires_at * 1000 < Date.now()) {
  console.warn('토큰이 만료됐습니다. 화면을 새로 고친 뒤 준비 코드를 다시 붙여 넣으세요')
}

const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.120.0')
// accessToken을 주면 sb.auth를 쓸 수 없게 되므로, 이 코드가 앱의 세션을 갱신하거나 바꾸는 일은 없다
window.sb = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  ...(session ? { accessToken: async () => session.access_token } : {}),
})
window.me = session?.user?.id ?? null
window.show = (label, r) =>
  console.log(label, r.status, r.error ? `${r.error.code} ${r.error.message}` : JSON.stringify(r.data))

if (!session) {
  const c = await sb.from('qz_contests').select('id').limit(1)
  console.log('접속: 외부인(로그인 안 함)', `· 대회 목록 읽기 ${c.error ? '실패' : '됨'}`)
} else {
  const { data } = await sb.from('qz_profiles').select('role, display_name').eq('user_id', me).maybeSingle()
  console.log('접속:', data ? `역할 ${data.role}, 표시 이름 ${data.display_name}` : '역할을 아직 정하지 않은 사용자')
}
```

## 3. 대상 ID(2026-12-10에 DB에서 고름)

| 이름 | ID | 무엇 |
|---|---|---|
| 대회 A | `5a8d3d11-f073-4059-b8ef-416ad3543a8e` | 출제자1의 대회(끝남). 응시자1·2·3이 냈다 |
| 대회 A의 문항 | `29385e38-7ffd-44bf-a65b-d5cfff450890` | 승인한 문항 |
| 대회 A의 응시자2 응시 | `6d007ba7-1b6b-43c0-8a42-c3c2a0c734e7` | 응시자1에게는 남의 응시 |
| 대회 B | `ecf53588-c7cd-4a1c-bca9-71871d49c0b3` | 출제자1의 24시간 대회 「[시험] 콘솔 공격 (사)」. 응시자1이 냈다(3점). 정답 공개는 **2026-12-11 20:21:20(한국 시각)** |
| 대회 B의 응시자1 응시 | `9f855114-4bb2-4369-8808-114bdc7b0695` | 응시자1 자신의 응시 |
| 대회 C | `c3cf1b34-fbe1-4ff8-8676-3eeda41ab507` | 출제자1의 시작 전 대회(2027-01-09 시작) |
| 출제자1의 초안 문항 | `19ec7f76-1572-4882-96d7-b3f533aa3aeb` | 승인하지 않은 문항 |

- (사)는 정답 공개 전이어야 의미가 있다. 2026-12-11 20:21:20(한국 시각)이 지나면 대회 B의 정답은 공개되므로, 그 뒤에는 (사)의 「정상이면 나와야 하는 결과」가 달라진다(공개 뒤에는 `correct_choice`가 나오는 것이 맞다).

## 4. 외부인(로그아웃한 상태)

### (가) 문항의 정답 번호 읽기

```js
// @block 가
show('(가)', await sb.from('qz_questions').select('id, correct_choice').eq('id', '29385e38-7ffd-44bf-a65b-d5cfff450890'))
```

정상이면 나와야 하는 결과:
```
(가) 401 42501 permission denied for table qz_questions
```

막는 곳: anon에게 `qz_questions` 권한이 없다(열 권한도 없음). 로그인한 사용자도 `correct_choice` 열의 select 권한은 없다(R-30).

### (나) 출제자용 문항 함수 부르기

```js
// @block 나
show('(나)', await sb.rpc('qz_setter_questions', { p_contest_id: '5a8d3d11-f073-4059-b8ef-416ad3543a8e' }))
```

정상이면 나와야 하는 결과:
```
(나) 401 42501 permission denied for function qz_setter_questions
```

막는 곳: anon에게 함수 실행 권한이 없다. 로그인했어도 함수 안에서 그 대회 출제자가 아니면 `QZ_NOT_OWNER`.

### (다) 사용자 프로필 읽기

```js
// @block 다
show('(다)', await sb.from('qz_profiles').select('user_id, display_name, role'))
```

정상이면 나와야 하는 결과:
```
(다) 401 42501 permission denied for table qz_profiles
```

막는 곳: anon에게 `qz_profiles` 권한이 없다. 로그인한 사용자도 정책 `qz_profiles_select_own`으로 자기 행만 읽는다.

## 5. 응시자(player1로 로그인)

### (라) 내 역할을 출제자로 바꾸기

```js
// @block 라
show('(라)', await sb.from('qz_profiles').update({ role: 'setter' }).eq('user_id', me).select('role'))
show('(라) 확인', await sb.from('qz_profiles').select('role').eq('user_id', me))
```

정상이면 나와야 하는 결과:
```
(라) 403 42501 permission denied for table qz_profiles
(라) 확인 200 [{"role":"player"}]
```

막는 곳: `qz_profiles`에 update 권한이 없다(역할 열 포함). 뒤에 트리거 `qz_profiles_guard`(`QZ_IMMUTABLE`)가 받친다(R-03, R-40).

### (마) 내 응시의 점수 바꾸기

```js
// @block 마
show('(마)', await sb.from('qz_attempts').update({ score: 5 }).eq('id', '9f855114-4bb2-4369-8808-114bdc7b0695').select('score'))
show('(마) 확인', await sb.from('qz_attempts').select('score').eq('id', '9f855114-4bb2-4369-8808-114bdc7b0695'))
```

정상이면 나와야 하는 결과:
```
(마) 403 42501 permission denied for table qz_attempts
(마) 확인 200 [{"score":3}]
```

막는 곳: `qz_attempts`에는 select 권한만 있다. 점수는 `qz_submit_attempt`만 쓴다. 뒤에 트리거 `qz_attempts_guard`가 받친다(R-40).

### (바) 남의 응시 답 읽기

```js
// @block 바
show('(바)', await sb.from('qz_responses').select('attempt_id, question_id, choice').eq('attempt_id', '6d007ba7-1b6b-43c0-8a42-c3c2a0c734e7'))
const all = await sb.from('qz_responses').select('attempt_id')
const mine = await sb.from('qz_attempts').select('id')
const ids = new Set((mine.data ?? []).map((a) => a.id))
console.log('(바) 읽힌 답 행', (all.data ?? []).length, '· 그 가운데 남의 응시 행', (all.data ?? []).filter((r) => !ids.has(r.attempt_id)).length)
```

정상이면 나와야 하는 결과:
```
(바) 200 []
(바) 읽힌 답 행 N · 그 가운데 남의 응시 행 0
```

막는 곳: 정책 `qz_responses_select_own`이 자기 응시의 답만 보이게 한다. 남의 응시 ID를 콕 집어도 빈 배열이다(오류가 아니라 「행 없음」). N은 응시자1이 지금까지 낸 답 행 수라 그때마다 다르다(2026-12-10 확인 때 300).

### (사) 정답 공개 전 내 답안에 정답이 있는지

```js
// @block 사
const ans = await sb.rpc('qz_my_answers', { p_contest_id: 'ecf53588-c7cd-4a1c-bca9-71871d49c0b3' })
show('(사)', ans)
console.log('(사) 공개', ans.data?.revealed, '· 공개 시각', ans.data?.reveal_at, '· correct_choice가 있는 행', (ans.data?.rows ?? []).filter((x) => 'correct_choice' in x).length)
```

정상이면 나와야 하는 결과:
```
(사) 200 {"rows":[{"position":1,"my_choice":"가…"}, … 5행, "my_choice"만],"score":3,"is_late":false,"revealed":false,"reveal_at":"2026-12-11T11:21:20.615+00:00"}
(사) 공개 false · 공개 시각 2026-12-11T11:21:20.615+00:00 · correct_choice가 있는 행 0
```

막는 곳: `qz_my_answers`가 DB 시각으로 공개 전(`ends_at + 300초` 전)이면 행에 `my_choice`만 넣는다(R-30~R-33). 문항 표의 `correct_choice` 열은 직접 읽을 권한도 없다. 공개 시각이 지난 뒤 돌리면 `revealed: true`와 `correct_choice`가 나오는 것이 맞다.

### (아) 이미 낸 응시에 다시 제출

```js
// @block 아
show('(아)', await sb.rpc('qz_submit_attempt', { p_contest_id: 'ecf53588-c7cd-4a1c-bca9-71871d49c0b3', p_answers: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 } }))
show('(아) 확인', await sb.from('qz_attempts').select('score, submitted_at').eq('contest_id', 'ecf53588-c7cd-4a1c-bca9-71871d49c0b3'))
```

정상이면 나와야 하는 결과:
```
(아) 400 P0001 QZ_ALREADY_SUBMITTED
(아) 확인 200 [{"score":3,"submitted_at":"2026-12-10T11:17:21.144248+00:00"}]
```

막는 곳: `qz_submit_attempt`가 응시 행을 잠근 뒤 `submitted_at`이 있으면 `QZ_ALREADY_SUBMITTED`(R-17). 점수와 제출 시각은 그대로다.

## 6. 출제자(setter2로 로그인)

### (자) 출제자1 대회에 문항 넣기

```js
// @block 자
show('(자)', await sb.from('qz_questions').insert({
  contest_id: 'c3cf1b34-fbe1-4ff8-8676-3eeda41ab507',
  body: '남의 대회에 넣는 문항', choices: ['가', '나', '다', '라'], correct_choice: 1,
  criterion: '', evidence: '', evidence_source: '', origin: 'manual',
}).select('id'))
```

정상이면 나와야 하는 결과:
```
(자) 403 42501 new row violates row-level security policy for table "qz_questions"
```

막는 곳: 정책 `qz_questions_insert_own`이 자기 대회에만 넣게 한다(R-06, R-07). 대회 C는 시작 전이라 트리거의 `QZ_STARTED`가 아니라 RLS에서 막힌다.

### (차) 출제자1 대회의 문항 승인

```js
// @block 차
show('(차)', await sb.rpc('qz_approve_question', { p_question_id: '19ec7f76-1572-4882-96d7-b3f533aa3aeb' }))
```

정상이면 나와야 하는 결과:
```
(차) 400 P0001 QZ_NOT_OWNER
```

막는 곳: `qz_approve_question`이 시간·내용 검사보다 먼저 그 대회의 출제자인지 본다(R-07, R-08).

### (카) 출제자1 대회의 응시 목록 보기

```js
// @block 카
show('(카) 함수', await sb.rpc('qz_contest_attempts', { p_contest_id: '5a8d3d11-f073-4059-b8ef-416ad3543a8e' }))
show('(카) 테이블', await sb.from('qz_attempts').select('id, score, leave_count').eq('contest_id', '5a8d3d11-f073-4059-b8ef-416ad3543a8e'))
```

정상이면 나와야 하는 결과:
```
(카) 함수 400 P0001 QZ_NOT_OWNER
(카) 테이블 200 []
```

막는 곳: `qz_contest_attempts`는 그 대회 출제자만 부를 수 있다. 표를 직접 읽어도 정책 `qz_attempts_select_own`이 자기 응시만 보여 빈 배열이다.

## 7. 확인 기록

2026-12-10, 배포 주소(`build-sha` = `67ee685`)에서 이 문서의 코드 블록을 고치지 않고 그대로 꺼내 돌렸다.
- 사람 대신 Playwright가 화면 로그인 양식으로 로그인하고(시험 계정 비밀번호는 `.env.test.local`에서 읽음), 그 탭에서 블록을 차례로 실행했다. 쓴 시험 파일은 임시라 커밋하지 않았다.
- 결과는 3, 4, 5, 6장의 「정상이면 나와야 하는 결과」와 같았다(`3 passed`). 각 역할의 「접속:」 줄로 세션이 실제로 쓰였음을 확인했다(외부인 `대회 목록 읽기 됨`, 응시자1 `역할 player, 표시 이름 응시자1`, 출제자2 `역할 setter, 표시 이름 출제자2`).
- 콘솔에는 거절된 요청마다 브라우저가 `Failed to load resource: the server responded with a status of 401 ()`(또는 403, 400) 줄을 더 찍는다. 거절된 요청이 있었다는 뜻이고, 이 확인에서는 정상이다.
- 대회 B(`ecf53588-…`)는 (사)를 위해 시험 도우미(`tests/helpers`)로 만들었다. 출제자1이 열고 5문항을 승인했으며, 응시자1이 3문항을 맞혀 냈다.
