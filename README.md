# 공정한 온라인 퀴즈 대회 웹 앱 (기말 과제)

- 제출자: 2488 권유진
- 앱 주소: https://quiz-contest-ashy.vercel.app
- 저장소: https://github.com/Yu-ink/quiz-contest
- 기술: Next.js 16(App Router) + Supabase(Auth, Postgres) + OpenRouter(무료 모델), Vercel 배포
- 화면 아래 `build-sha`는 배포한 커밋 번호(앞 7자리)다.

## 쓰는 법

시각은 모두 한국 시간(KST)이다. 처음 로그인하면(이메일 또는 「깃허브로 로그인」) 표시 이름과 역할(출제자·응시자)을 한 번 정하며, 역할은 바꿀 수 없다. 채점용 계정 5개는 역할이 미리 정해져 있다.

- **출제자**: 첫 화면의 「대회 개최」에서 이름과 시작·종료 시각을 넣는다. 대회 화면에서 자료를 넣고 문항을 손으로 쓰거나 「AI로 초안 만들기」로 만든 뒤, 정답·판단 기준·근거를 확인해 「승인」한다(승인한 문항만 출제됨). 대회·자료·문항은 시작 전까지만 고칠 수 있고, 대회 화면 아래 응시 목록에서 점수와 화면 이탈 횟수를 본다.
- **응시자**: 첫 화면에서 대회를 골라 진행 중일 때 「응시 시작」을 누른다(대회마다 한 번). 문항과 선택지 순서는 사람마다 다르며, 5분 안에 「답안 내기」를 눌러야 한다(늦으면 지각으로 0점, 순위표에서 빠짐). 「내 답안 보기」에서 점수를 보고, 문항별 정답은 대회 종료 5분 뒤부터 보인다.
- **외부인(로그인 안 함)**: 대회 목록, 대회 화면(이름·시각), 순위표만 볼 수 있다. 순위는 점수가 높은 순, 같으면 풀이 시간이 짧은 순이며, 둘 다 같으면 같은 순위다(1, 1, 3).

## 접근 제한 방식

**2가지 방식을 함께 씀**(강의 7장 방식 + 강의 8장 방식). 근거는 `docs/DESIGN.md` 1절과 3.3절이다.

- 7장 방식: Next.js 서버가 로그인한 사용자의 세션(publishable 키 + 로그인 토큰)으로 DB를 읽고, 그 사용자가 볼 것만 브라우저로 보낸다.
- 8장 방식: 모든 `qz_` 표에 RLS를 켜고, `anon`·`authenticated`의 쓰기 권한을 모두 거둔다. 쓰기는 규칙을 검사하는 `SECURITY DEFINER` 함수로만 한다.
  - 외부인(`anon`)이 직접 읽을 수 있는 표는 `qz_contests`뿐이고, 그것도 출제자 번호(`setter_id`)를 뺀 열만 읽는다(열 단위 SELECT 권한). 순위표는 이름·점수·풀이 시간만 돌려주는 함수로 본다.

## DB 구조 (공고 2.7.3항에서 바꾼 것)

공고 2.7.3항의 표와 열은 이름을 바꾸지 않고 모두 그대로 두었다. 아래는 **더한** 표와 열이다. 정의 전체는 `db/schema.sql`에 있다.

| 표 | 더한 것 | 까닭 |
|---|---|---|
| `qz_profiles` | 열 `created_at` | 만든 시각 |
| `qz_contests` | 열 `created_at` | 만든 시각 |
| `qz_contest_sources` (새 표) | `contest_id`, `source_text`, `updated_at` | 대회의 자료(공고 2.5절 4번). 외부인도 읽는 `qz_contests`와 나눠 출제자만 읽게 함 |
| `qz_questions` | 열 `criterion`, `evidence`, `evidence_source`, `origin`, `created_at` | 판단 기준, 근거 문장, 근거의 출처(공고 2.5절 3~4번), 손으로 넣음/AI 초안 구분 |
| `qz_attempts` | 열 `is_late`, `leave_count` | 지각 여부(공고 2.2절 5번), 화면 이탈 횟수(공고 2.2절 8번) |
| `qz_attempt_items` (새 표) | `attempt_id`, `question_id`, `position`, `choice_order` | 응시마다 섞은 문항 순서와 선택지 순서(공고 2.2절 7번) |
| `qz_responses` | 복합 외래 키 `(attempt_id, question_id)` → `qz_attempt_items` | 그 응시에 나온 문항에만 답하게 함 |

## 실행 (로컬)

```
npm install
npm run dev
```

`.env.local`에 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `OPENROUTER_API_KEY`, `OPENROUTER_MODELS`(쉼표로 나눈 무료 모델 목록)를 넣는다. 이 파일은 커밋하지 않는다. Supabase secret 키와 `DATABASE_URL`은 쓰지 않는다.

## 문서 위치

단계별 문서는 공고 3.3절 2번의 기본 경로에 있다: `docs/PRD.md`, `docs/DESIGN.md`, `docs/PLAN.md`, `docs/TEST-PLAN.md`. DB 정의는 `db/schema.sql`, 마이그레이션은 `supabase/migrations/`, 시험 결과는 `tests/results/`, 클로드의 잘못을 고친 기록은 `docs/evidence-log.md`에 있다. 보고서(PDF)는 `report/`에 둔다. 커스텀 명령어는 `.claude/commands/`, 스킬은 `.claude/skills/`, 서브에이전트는 `.claude/agents/`에 있다.
