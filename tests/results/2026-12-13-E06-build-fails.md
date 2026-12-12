# E06 「나」: 고치기 전 판의 빌드 실패 (명령과 출력 원문, 줄이지 않음)

```
$ git log -1 --oneline
48eef2b feat: AI 초안(ai-draft), 무료 모델을 차례로 시도하고 모두 실패하면 「실패」 안내(계획 4.5)
$ git status --short
?? tests/results/2026-12-13-E06-build-fails.md
$ npm run build

> quiz-contest@0.1.0 build
> next build

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.local
✓ Running next.config.ts took 67ms

  Creating an optimized production build ...
✓ Compiled successfully in 1011ms
  Running TypeScript ...
tests/ai-core.test.mts(5,60): error TS5097: An import path can only end with a '.ts' extension when 'allowImportingTsExtensions' is enabled.
tests/ai-live.mts(5,45): error TS5097: An import path can only end with a '.ts' extension when 'allowImportingTsExtensions' is enabled.
Failed to type check.

(종료 코드 1)
$ git ls-files tests/*.mts tsconfig.json
tests/ai-core.test.mts
tests/ai-live.mts
tsconfig.json
$ grep -n "include\|exclude" tsconfig.json
25:  "include": [
26-    "next-env.d.ts",
27-    "**/*.ts",
28-    "**/*.tsx",
29-    ".next/types/**/*.ts",
30-    ".next/dev/types/**/*.ts",
31-    "**/*.mts"
```

## 다. 고친 뒤 같은 확인을 다시 실행

```
$ git log -1 --oneline
f9e8b83 fix: tsconfig에서 tests 폴더를 빼 npm run build가 통과하게 함(고치기 전 de2bc41, 증거 E06)
$ npm run build

> quiz-contest@0.1.0 build
> next build

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.local
✓ Running next.config.ts took 74ms

  Creating an optimized production build ...
✓ Compiled successfully in 1097ms
  Running TypeScript ...
  Finished TypeScript in 2.8s ...
  Collecting page data using 11 workers ...
  Generating static pages using 11 workers (0/8) ...
  Generating static pages using 11 workers (2/8) 
  Generating static pages using 11 workers (4/8) 
  Generating static pages using 11 workers (6/8) 
✓ Generating static pages using 11 workers (8/8) in 329ms
  Finalizing page optimization ...

Route (app)
┌ ƒ /
├ ƒ /_not-found
├ ƒ /auth/callback
├ ƒ /contests/[id]
├ ƒ /contests/[id]/edit
├ ƒ /contests/new
├ ƒ /login
└ ƒ /onboarding


ƒ Proxy (Middleware)

ƒ  (Dynamic)  server-rendered on demand

(종료 코드 0)
$ node --test tests/ai-core.test.mts  # 시험 파일은 node로 그대로 실행됨(결과 줄만)
✔ R35: 앞 모델이 HTTP 429면 다음 모델로 넘어가고, 성공하면 멈춘다 (64.1797ms)
✔ R36: 모든 모델이 실패하면(시간 초과, 네트워크 오류, 파싱 실패, 항목 0개) ok=false (110.9073ms)
✔ 키나 모델이 없으면 부르지 않고 실패 (1.3643ms)
✔ 코드 블록에 싼 JSON과 배열 형식도 읽고, 형식이 틀린 항목은 버린다 (1.5359ms)
ℹ tests 4
ℹ pass 4
ℹ fail 0
$ grep -rlE "OPENROUTER|openrouter\.ai|sk-or-" .next/static | wc -l   # 브라우저로 가는 파일에 키 이름·주소가 없는지
0
```

```
$ find .next/static -type f -name "*.js" | wc -l   # 검사한 브라우저용 js 파일 수
16
$ grep -rlE "openrouter\.ai" .next/server | wc -l   # 대조: 서버 쪽 파일에서는 같은 검색이 찾아냄
2
```
