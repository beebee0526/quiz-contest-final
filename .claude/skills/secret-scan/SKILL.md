---
name: secret-scan
description: 비밀 값(Supabase secret 키, 오픈라우터 키, 비밀번호가 든 DB 주소, JWT secret)이 작업 트리, 커밋 이력, 빌드 결과에 없는지 찾을 때 쓴다.
---

# secret-scan: 비밀 값 찾기(DESIGN 12장, R-53, S-05)

무늬는 `.githooks/pre-commit`의 `PATTERN`과 같다. 이 파일이 그 훅에 걸리지 않게 `=`는 `[=]`로 적는다. 다만 `OPENROUTER_API_KEY` 다음에 `=`가 오는 줄은 뒤에 영숫자 8자 이상이 올 때만 찾는다(무늬를 설명하는 「이름=값」 꼴의 문서 줄을 거르려고, 2026-12-09). 찾은 줄의 **값은 출력하지 않는다.** 파일 이름과 줄 번호, 개수만 보인다.

## 단계

1. **훅이 켜져 있는지.** `git config --local core.hooksPath`
   - 통과: `.githooks`
2. **작업 트리(추적 중인 파일).**
   ```powershell
   git grep -n -I -E -c "sb_secret_[A-Za-z0-9_-]{8,}|sk-or-v1-[A-Za-z0-9]{8,}|postgres(ql)?://[^[:space:]:@/]+:[^[:space:]@]+@|eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.|OPENROUTER_API_KEY[=][A-Za-z0-9_-]{8,}" -- . ":(exclude).githooks/pre-commit"
   ```
   - 통과: 아무것도 나오지 않음(종료 코드 1)
3. **커밋 이력 전체.**
   ```powershell
   git log --all -p --no-color -- . ":(exclude).githooks/pre-commit" | Select-String -Pattern "sb_secret_[A-Za-z0-9_-]{8,}","sk-or-v1-[A-Za-z0-9]{8,}","postgres(ql)?://[^\s:@/]+:[^\s@]+@","eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.","OPENROUTER_API_KEY[=][A-Za-z0-9_-]{8,}" | Measure-Object | Select-Object Count
   ```
   - 통과: `Count 0`
4. **추적하면 안 되는 파일.** `git ls-files | Select-String -Pattern '^\.env','session-export-.*\.zip$','^\.vercel/'`
   - 통과: `.env.example` 말고는 없음
5. **빌드 결과.** `npm run build` 뒤
   ```powershell
   Get-ChildItem -Recurse -Path .next\static -Filter *.js | Select-String -Pattern 'sk-or-v1-','OPENROUTER_API_KEY','sb_secret_' | Measure-Object | Select-Object Count
   ```
   - 통과: `Count 0`
6. 2~5의 명령과 출력 원문을 남긴다. 하나라도 걸리면 값은 보이지 말고 파일·줄만 보인 뒤 멈춘다.
