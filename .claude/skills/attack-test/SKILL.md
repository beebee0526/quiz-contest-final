---
name: attack-test
description: tests/db의 공격 시험(fast, live, slow)을 차례로 돌리고, 실패한 시험을 규칙 ID별로 정리할 때 쓴다.
---

# attack-test: DB 공격 시험 전체

시험은 채점 대상 Supabase 프로젝트에 `[시험]` 대회와 응시를 남긴다(지우지 않는다, DESIGN 9장).

## 단계

1. **fast.** `npx vitest run -c tests/vitest.config.ts --project db-fast`
   - 통과: `Test Files  N passed`, `Tests  N passed`(건너뜀은 이름과 까닭을 함께 보인다)
2. **live.** `npx vitest run -c tests/vitest.config.ts --project db-live`(대회가 실제로 시작되기를 기다려 몇 분 걸린다. 길면 백그라운드로)
   - 통과: 실패 0
3. **slow.** `npx vitest run -c tests/vitest.config.ts --project db-slow`(정답 공개를 기다려 약 15분)
   - 통과: 실패 0
4. **정리.** 실패한 시험마다 시험 이름의 규칙 ID(R-xx, TR-xx, S-xx)로 묶어 아래 표를 만든다. 출력 원문은 표 아래에 그대로 붙인다.

| 규칙 ID | 시험 이름 | 기대 | 실제 |
|---|---|---|---|

5. 실패가 있으면 고치지 말고 멈춰서 사용자에게 보인다.
