---
description: 커밋·푸시 전에 비밀 값 유출, 빌드, 린트, 표지 철자, 실명 사용을 점검하고 결과 원문을 보인다
---

커밋하기 전 점검을 아래 순서로 **실제로 실행**하고, 명령마다 출력 원문을 그대로 보여 줘. 실행하지 못한 단계는 「실행 못 함」과 까닭을 적어.

1. 맨 앞에 `git log -1 --oneline`과 `git status --short`를 찍는다(어느 판에서 점검했는지 남기기 위해).
2. **비밀 값**: 스테이징된 변경과 작업 폴더에서 키처럼 보이는 문자열을 찾는다. `.env*`(단 `.env.example`), `node_modules`, `.next`는 뺀다.
   - `git diff --cached` 와 `git grep -nE` 로 `sk-or-`, `sb_secret_`, `service_role`, `eyJhbGciOi`, `OPENROUTER_API_KEY *= *[^ ]`, `password *[:=] *['\"][^'\"]+` 를 찾는다.
   - `.env.local`, `tests/.env.test`, 대화 기록 zip이 스테이징되지 않았는지 `git diff --cached --name-only`로 본다.
   - 클라이언트 컴포넌트(`"use client"`가 있는 파일)에서 `process.env.`로 `NEXT_PUBLIC_`이 아닌 값을 읽는 곳이 있는지 찾는다.
3. **빌드와 린트**: `npm run lint`, `npm run build` (node가 PATH에 없으면 `C:\Program Files\nodejs`를 앞에 붙인다).
4. **표지 철자**: 코드의 `data-testid="..."` 값을 모두 모아, `.claude/skills/testid-check/check.js`의 `ALL` 목록에 없는 이름을 보인다. 일부러 다른 이름을 붙인 것(`question-unapprove` 등)은 그렇다고 표시한다.
5. **실명**: 시험 데이터, 시드, 문서에서 「출제자1」 같은 계정 이름과 「2488 권유진」(제출자 본인) 말고 사람 이름처럼 보이는 것이 있는지 사용자에게 목록으로 보여 주고 판단을 묻는다.
6. 마지막에 단계별 **통과 / 실패 / 실행 못 함**을 표로 정리한다. 실패가 있으면 고치기 전에 `evidence` 스킬의 절차를 따를지 사용자에게 묻는다.
