# 공정한 온라인 퀴즈 대회 웹 앱 (기말 과제)

- 제출자: 2488 권유진
- 앱 주소: 작성 예정(Vercel 배포 뒤)

## 쓰는 법

작성 예정(역할마다 3줄 안팎, 공고 4.2절 2번).

## 접근 제한 방식

**2가지 방식을 함께 씀**(강의 7장 방식 + 강의 8장 방식). 근거는 `docs/DESIGN.md` 1절과 3.3절이다.

- 7장 방식: Next.js 서버가 로그인한 사용자의 세션(publishable 키 + 로그인 토큰)으로 DB를 읽고, 그 사용자가 볼 것만 브라우저로 보낸다.
- 8장 방식: 모든 `qz_` 표에 RLS를 켜고, `anon`·`authenticated`의 쓰기 권한을 모두 거둔다. 쓰기는 규칙을 검사하는 `SECURITY DEFINER` 함수로만 한다.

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

## 문서 위치

단계별 문서는 공고 3.3절 2번의 기본 경로에 있다: `docs/PRD.md`, `docs/DESIGN.md`, `docs/PLAN.md`, `docs/TEST-PLAN.md`. 커스텀 명령어는 `.claude/commands/`, 스킬은 `.claude/skills/`, 서브에이전트는 `.claude/agents/`에 있다.
