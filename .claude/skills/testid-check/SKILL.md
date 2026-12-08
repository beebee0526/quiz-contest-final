---
name: testid-check
description: 화면마다 공고 2.6.11항 표지 점검 코드를 Playwright로 돌려 ①(있는 표지)·②(목록에 없는 표지) 줄을 출력할 때 쓴다.
---

# testid-check: 표지 점검

점검 코드는 `tests/e2e/testid-check.ts`(공고의 표지 목록 그대로), 화면 순서는 `tests/e2e/testids.spec.ts`다.

## 단계

1. **대상 주소 정하기.** 배포 주소면 `$env:TEST_BASE_URL='https://quiz-contest-final.vercel.app'`, 로컬이면 `npm run build; npx next start -p 3000` 뒤 `$env:TEST_BASE_URL='http://localhost:3000'`
2. **돌리기.** `npx playwright test -c tests/playwright.config.ts testids`
3. **출력.** 화면마다 한 줄씩 나온다.
   ```
   [첫 화면 A] ① 7: login-email, … | ② 0: 없음
   ```
   - 통과: 모든 시험 `ok`. ①에 그 화면에서 있어야 할 표지가 모두 있고, ②는 정해 둔 것(`question-unapprove`, `my-answers-link` 등 시험에 적은 것)뿐
4. ① 줄과 ② 줄을 원문 그대로 대화에 남긴다. 실패하면 고치지 말고 멈춘다.
