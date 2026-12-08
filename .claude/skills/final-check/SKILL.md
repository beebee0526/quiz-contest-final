---
name: final-check
description: 마감(12/14 23:59) 전에 모델 목록, DB 보안 경고, schema.sql 차이, 환경 변수, DB 일시정지, final 태그와 zip 절차를 점검할 때 쓴다.
---

# final-check: 마감 전 점검표

마감 뒤에는 앱 코드, DB 구조, Vercel 설정을 바꿀 수 없다(PRD 9.2절). 그래서 이 점검은 마감 전에 끝낸다.
각 단계의 명령과 출력 원문을 남긴다. 걸리는 것이 있으면 고치기 전에 사용자에게 묻는다.

## 단계

1. **작업 트리.** `git status --short`, `git log origin/main..main --oneline`
   - 통과: 둘 다 비어 있음(커밋과 푸시가 끝남)
2. **무료 모델 목록 다시 조회.** `curl.exe -s https://openrouter.ai/api/v1/models`에서 `:free`로 끝나는 id와 `openrouter/free`를 뽑아 `lib/server/openrouter.ts`의 `MODELS` 네 개가 모두 있는지 본다.
   - 통과: 네 개 모두 「있음」. 없는 것이 있으면 바꾸기 전에 사용자에게 묻는다
3. **DB 보안 경고.** Supabase MCP `get_advisors`(type = `security`)
   - 통과: 경고 0개
4. **schema.sql 차이.** `/db-export`를 돌린 뒤 `git diff --stat db/schema.sql`
   - 통과: 차이 없음(있으면 무엇이 바뀌었는지 보이고, 의도한 것인지 사용자에게 묻는다)
5. **비밀 값.** `/secret-scan`
   - 통과: 모든 단계 0건
6. **Vercel 환경 변수 이름.** 제출자가 대시보드에서 Production에 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `OPENROUTER_API_KEY`(Secret)가 있는지 본다(값은 대화에 쓰지 않는다).
7. **DB 일시정지.** Supabase MCP `get_project` 또는 대시보드에서 상태가 `ACTIVE_HEALTHY`인지. 무료 프로젝트는 7일 쓰지 않으면 멈춘다(채점 12/15~12/16).
8. **배포 판.** 배포 주소 화면 아래 `build-sha`가 `git rev-parse --short=7 HEAD`와 같은지.
9. **마지막 시험.** `/attack-test`, `/testid-check`, Playwright 전체(배포 주소)
   - 통과: 모두 PASS
10. **final 태그와 제출물(공고 4.1절 4번, PRD 9.1절).** 아래는 PRD에 옮겨 둔 절차다. 공고 PDF 4.1절 4번의 ①~⑤ 원문과 한 줄씩 대조한 뒤 진행한다(제출자가 직접 한다).
    1. `git tag final` 뒤 `git push origin main`과 `git push origin final`
    2. `git ls-remote --tags origin final`이 `git rev-parse HEAD`와 같은지
    3. 저장소 zip을 만든다(학번 자리는 제출자가 채운다). `.git` 폴더가 들어 있어야 한다:
       `tar -tf ..\학번_저장소.zip | Select-String '.git/HEAD'`
       - 통과: `.git/HEAD` 줄이 나옴
    4. 보고서 PDF를 `report/`에 두고 커밋했는지, 대화 기록 zip(`session-export-*.zip`)은 커밋하지 않았는지
    5. 12/15 08:00까지 저장소를 공개로 바꾼다(마감 뒤 허용되는 예외)
11. **마감 뒤 금지 다시 보기(PRD 9.2절).** `main` 커밋·배포, Supabase 구조 변경, Vercel 설정 변경, `final` 태그 이동, 이력 덮어쓰기를 하지 않는다.
