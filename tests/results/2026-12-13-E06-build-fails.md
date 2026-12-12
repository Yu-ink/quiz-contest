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
