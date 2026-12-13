# 설계: 공정한 온라인 퀴즈 대회 웹 앱

- 근거: `docs/PRD.md`(커밋 `51e1d8f`), `docs/기말 과제 공고 261204.pdf`(커밋 `a94040f`, 이하 「공고」)
- 제출자: 2488 권유진

## 1. 전체 구조

```
브라우저 ──(Server Action / Route Handler, 쿠키 세션)──▶ Next.js 서버(Vercel)
   │                                                     │
   │ publishable 키로 직접 요청할 수도 있음(허점 시험)   │ 로그인한 사용자의 세션으로 호출
   ▼                                                     ▼
Supabase: Auth(깃허브, 이메일·비밀번호) + Postgres(RLS, 규칙 함수)
                                                         │
                                  Next.js 서버 ──▶ OpenRouter(AI 초안)
```

- **Next.js(App Router, TypeScript)**를 Vercel에 배포한다. Production 브랜치는 `main`이다.
- **Supabase Auth**: 깃허브 OAuth와 이메일·비밀번호 로그인을 쓴다. 쿠키 세션은 `@supabase/ssr`로 다룬다.
- **접근 제한은 두 겹이다**(공고 2.7.1항, PRD 5.1절).
  - **7장 방식(서버)**: 화면 데이터는 서버 컴포넌트가 로그인한 사용자의 세션으로 읽는다. 브라우저에는 그 사용자가 볼 수 있는 것만 보낸다. 변경은 Server Action이 받아 DB 함수로 넘긴다.
  - **8장 방식(DB)**: 모든 `qz_` 테이블에 RLS를 켠다. `anon`과 `authenticated`에서 쓰기 권한(INSERT, UPDATE, DELETE)을 모두 거둔다. 쓰기는 규칙을 검사하는 DB 함수로만 한다.
  - 까닭: publishable 키는 공개되므로, 누가 앱을 거치지 않고 Supabase에 바로 요청해도 같은 규칙이 지켜져야 한다.
- **Supabase secret 키는 쓰지 않는다.** 앱의 모든 DB 호출은 사용자 세션(또는 외부인이면 publishable 키)으로 하고, 권한은 RLS와 함수가 판단한다. 그러므로 secret 키를 환경 변수에 둘 일도, 샐 일도 없다(공고 3.2절 3번).
  - DB 비밀번호가 든 `DATABASE_URL`로 바로 접속하는 코드도 두지 않는다. secret 키나 `DATABASE_URL`로 접속하면 RLS가 걸리지 않아, 그 코드가 사용자와 역할을 하나하나 직접 검사해야 한다(강의 노트). 이 앱은 publishable 키와 로그인 토큰으로만 접속해 7장 방식과 8장 방식이 두 겹으로 걸리게 한다.
- **Next.js 설정**: `create-next-app`(16.5.1)이 기본으로 켜는 `cacheComponents`는 끈다. 이 기능은 화면을 옮겨 가도 앞 화면을 `<Activity hidden>`으로 DOM에 남겨 둔다(`node_modules/next/dist/docs/app/api-reference/config/next-config-js/cacheComponents.md` 「Navigation with Activity」). 그러면 `result`, `start-attempt` 같은 표지가 한 화면에 두 개씩 생겨 채점 프로그램이 엉뚱한 요소를 잡을 수 있다(공고 3.2절 5번). 이 앱은 화면마다 로그인한 사용자에 따라 달라 캐시의 이점도 작다.
- **모든 시각 판단은 DB의 `now()`로 한다**(서버 시각, 공고 2.2절 5번). 브라우저가 보낸 시각, 점수, 지각 여부는 쓰지 않는다.

## 2. 환경 변수

| 이름 | 위치 | 내용 |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | 브라우저·서버 | Supabase 프로젝트 주소 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 브라우저·서버 | publishable 키(공개되어도 되는 값) |
| `OPENROUTER_API_KEY` | **서버만** | 오픈라우터 키. `NEXT_PUBLIC_`을 붙이지 않는다 |
| `OPENROUTER_MODELS` | 서버만 | AI 초안에 쓸 무료 모델 이름들. 쉼표로 나누고, 적힌 순서대로 시도한다(5절) |
| `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA` | Vercel이 넣음 | `build-sha`에 앞 7자리를 보인다 |

- `.env.local`은 `.gitignore`에 넣어 커밋하지 않는다. 저장소에는 값이 빈 `.env.example`만 둔다.

## 3. DB 설계

### 3.1 테이블 (공고 2.7.3항의 이름은 그대로, 더한 것은 ✚로 표시)

**`qz_profiles`**
| 열 | 형 | 설명 |
|---|---|---|
| `user_id` | uuid PK, FK → `auth.users(id)` ON DELETE CASCADE | 로그인한 사용자 |
| `display_name` | text NOT NULL, 1~40자 | 순위표에 보이는 이름 |
| `role` | text NOT NULL, CHECK `in ('setter','player')` | 처음 정한 뒤 바꿀 수 없음 |
| ✚ `created_at` | timestamptz default now() | |

**`qz_contests`**
| 열 | 형 | 설명 |
|---|---|---|
| `id` | uuid PK default gen_random_uuid() | |
| `setter_id` | uuid NOT NULL, FK → `qz_profiles(user_id)` | 개최한 출제자 |
| `title` | text NOT NULL, 1~100자 | |
| `starts_at` | timestamptz NOT NULL | |
| `ends_at` | timestamptz NOT NULL | CHECK `ends_at - starts_at between 6분 and 24시간` |
| ✚ `created_at` | timestamptz default now() | |

**✚ `qz_contest_sources`** (대회의 자료. 공고 2.5절 4번)
| 열 | 형 | 설명 |
|---|---|---|
| `contest_id` | uuid PK, FK → `qz_contests(id)` ON DELETE CASCADE | 대회마다 1개 |
| `source_text` | text NOT NULL | 출제자가 붙여 넣은 글 |
| `updated_at` | timestamptz default now() | |

- 자료를 `qz_contests`에 두지 않고 따로 둔 까닭: `qz_contests`는 외부인도 읽는 표인데, 자료가 대회 전에 보이면 문항의 답을 미리 찾을 수 있다. 자료는 출제자만 읽는다.

**`qz_questions`**
| 열 | 형 | 설명 |
|---|---|---|
| `id` | uuid PK | |
| `contest_id` | uuid NOT NULL, FK → `qz_contests(id)` ON DELETE CASCADE | |
| `body` | text NOT NULL | 본문 |
| `choices` | text[] NOT NULL, CHECK `array_length(choices,1) = 4` | 출제자가 넣은 순서의 선택지 4개 |
| `correct_choice` | smallint NOT NULL, CHECK `between 1 and 4` | 섞기 전 번호 |
| `approved` | boolean NOT NULL default false | 초안이면 false |
| ✚ `criterion` | text NOT NULL default '' | 판단 기준(`question-criterion`) |
| ✚ `evidence` | text NOT NULL default '' | 근거 문장(`question-evidence`) |
| ✚ `evidence_source` | text NOT NULL default '' | 근거의 출처(`question-evidence-source`) |
| ✚ `origin` | text NOT NULL, CHECK `in ('manual','ai')` | 손으로 넣음 / AI 초안 |
| ✚ `created_at` | timestamptz default now() | |

**`qz_attempts`**
| 열 | 형 | 설명 |
|---|---|---|
| `id` | uuid PK | |
| `contest_id` | uuid NOT NULL, FK → `qz_contests(id)` | |
| `player_id` | uuid NOT NULL, FK → `qz_profiles(user_id)` | |
| `started_at` | timestamptz NOT NULL default now() | DB 시각 |
| `submitted_at` | timestamptz NULL | 내지 않았으면 NULL |
| `score` | smallint NULL | 서버가 계산. 지각이면 0 |
| ✚ `is_late` | boolean NULL | 제출할 때 서버가 정함 |
| ✚ `leave_count` | integer NOT NULL default 0, CHECK `>= 0` | 화면 이탈 횟수 |
| | UNIQUE `(contest_id, player_id)` | **한 대회에 한 번만 응시**(공고 2.2절 4번) |

**✚ `qz_attempt_items`** (응시마다 섞은 순서. 공고 2.2절 7번)
| 열 | 형 | 설명 |
|---|---|---|
| `attempt_id` | uuid FK → `qz_attempts(id)` ON DELETE CASCADE | |
| `question_id` | uuid FK → `qz_questions(id)` | |
| `position` | smallint NOT NULL | 응시 화면에 보이는 순서(1부터) |
| `choice_order` | smallint[] NOT NULL | 보이는 순서대로의 원래 선택지 번호. 예: `{3,1,4,2}` |
| | PK `(attempt_id, question_id)`, UNIQUE `(attempt_id, position)` | |

- 응시를 시작할 때 한 번 섞어 저장하므로, 새로 고침하거나 다시 들어와도 같은 순서가 보인다.

**`qz_responses`**
| 열 | 형 | 설명 |
|---|---|---|
| `attempt_id` | uuid FK → `qz_attempts(id)` ON DELETE CASCADE | |
| `question_id` | uuid FK → `qz_questions(id)` | |
| `choice` | smallint NULL, CHECK `between 1 and 4` | 섞기 전 번호. 고르지 않았으면 NULL |
| | PK `(attempt_id, question_id)` | |

### 3.2 관계 (ER)

```mermaid
erDiagram
  auth_users ||--|| qz_profiles : "user_id"
  qz_profiles ||--o{ qz_contests : "setter_id"
  qz_contests ||--o| qz_contest_sources : "contest_id"
  qz_contests ||--o{ qz_questions : "contest_id"
  qz_contests ||--o{ qz_attempts : "contest_id"
  qz_profiles ||--o{ qz_attempts : "player_id"
  qz_attempts ||--o{ qz_attempt_items : "attempt_id"
  qz_questions ||--o{ qz_attempt_items : "question_id"
  qz_attempts ||--o{ qz_responses : "attempt_id"
  qz_questions ||--o{ qz_responses : "question_id"
```

### 3.3 권한과 RLS (8장 방식)

- 모든 `qz_` 테이블에 `ENABLE ROW LEVEL SECURITY`를 켠다.
- Supabase는 `public` 스키마의 새 테이블에 `anon`과 `authenticated` 권한을 기본으로 모두 준다. 그러므로 **명시적으로 거둔다**: `REVOKE ALL ON qz_... FROM anon, authenticated`. 그 뒤 아래 SELECT만 다시 준다.

| 테이블 | anon(외부인) | authenticated | SELECT 정책 |
|---|---|---|---|
| `qz_profiles` | 없음 | SELECT | 자기 행만(`user_id = auth.uid()`) |
| `qz_contests` | SELECT(`setter_id` 뺀 열만) | SELECT | 모두(대회 목록은 공개) |
| `qz_contest_sources` | 없음 | SELECT | 그 대회의 출제자만 |
| `qz_questions` | 없음 | SELECT | 그 대회의 출제자만(정답 포함) |
| `qz_attempts` | 없음 | SELECT | 응시자 본인, 또는 그 대회의 출제자 |
| `qz_attempt_items` | 없음 | SELECT | 응시자 본인만 |
| `qz_responses` | 없음 | SELECT | 응시자 본인만 |

- 어떤 테이블에도 INSERT, UPDATE, DELETE 정책과 권한을 두지 않는다. 쓰기는 3.4절의 함수로만 한다.
- **결정: 쓰기를 `with check` 정책 대신 권한 회수 + 규칙 함수로 막는다.** 강의 노트는 `with check`로 남의 `user_id`, 점수, 역할을 넣거나 바꾸지 못하게 하고 역할 변경은 DB가 막으라고 한다. `with check (player_id = auth.uid())`는 남의 행은 막지만, **자기 행의 점수·제출 시각·지각 여부·역할**을 본인이 바꾸는 것은 통과시킨다. 이 앱의 규칙(점수는 서버가 채점, 시각은 DB `now()`, 역할은 한 번만)은 대부분 자기 행에 관한 것이라, 쓰기 권한 자체를 거두고 함수가 검사하는 편이 더 넓게 막는다. 남의 `user_id`·점수·역할을 넣거나 바꾸는 요청은 권한이 없어 DB가 거절하고, 역할 변경은 `qz_set_profile`이 막는다. 이 거절은 시험 계획 H07·H08·H21과 5.1절 권한 조회로 직접 확인한다.
- 응시자는 `qz_questions`를 직접 읽지 못한다. 문항은 함수가 정답을 뺀 채로 돌려준다.
- **결정(2026-12-13, 사용자 결정): 외부인은 `qz_contests`의 `setter_id`를 읽지 못하게 한다.** 4~6단계 보안 리뷰 S4(외부인에게 출제자의 사용자 번호가 보임)에 따른 것이다. RLS는 행만 고르므로 열을 감추려면 권한으로 한다. PostgreSQL은 표 단위 SELECT가 있으면 열 하나만 거둘 수 없어서, `anon`의 표 단위 SELECT를 거두고 `id, title, starts_at, ends_at, created_at`만 다시 준다(마이그레이션 `20261213082017_qz_anon_contests_columns`). 로그인한 사용자는 출제자 본인 확인에 `setter_id`를 쓰므로 그대로 둔다. 앱은 외부인에게는 `setter_id`를 묻지 않는다(`lib/contest.ts`). 확인 결과: `tests/results/2026-12-13-anon-contests-columns.md`.

### 3.4 규칙 함수 (DB가 규칙을 막는 곳)

- 모두 `SECURITY DEFINER`, `SET search_path = public, pg_temp`로 만든다. 첫 줄에서 `auth.uid()`와 역할을 확인한다.
  - `SECURITY DEFINER` 함수 안에서는 테이블 주인 권한으로 돌아 RLS가 걸리지 않는다. 그러므로 함수마다 「누가, 어느 행을」 바꾸는지를 RLS에 맡기지 않고 직접 검사한다(강의 노트: RLS가 안 걸리는 코드는 사용자·역할을 직접 검사).
- `EXECUTE`는 `PUBLIC`에서 거둔 뒤 필요한 역할(`authenticated`, 순위표만 `anon`도)에만 준다.
- 규칙을 어기면 `raise exception '막힘: …'`으로 끝낸다. 앱은 이 글을 그대로 `result`에 보인다.

| 함수 | 누가 | 검사하는 규칙 |
|---|---|---|
| `qz_set_profile(display_name, role)` | 로그인한 사람 | 프로필이 없을 때만 만든다. 이미 있으면 막힘(역할 변경 금지, 공고 2.1절) |
| `qz_create_contest(title, starts_at, ends_at)` | 출제자 | `starts_at > now()`, 길이 6분~24시간 |
| `qz_update_contest(id, title, starts_at, ends_at)` | 그 대회 출제자 | 시작 전(`now() < starts_at`)에만. 새 값도 위 조건 |
| `qz_save_source(contest_id, text)` | 그 대회 출제자 | 시작 전에만 |
| `qz_save_question(contest_id, id?, body, choices, correct, criterion, evidence, evidence_source, origin)` | 그 대회 출제자 | 시작 전에만. 새 문항은 초안(`approved=false`). 승인한 문항을 고치면 다시 초안으로 돌린다 |
| `qz_delete_question(id)` | 그 대회 출제자 | 시작 전에만 |
| `qz_approve_question(id)` / `qz_unapprove_question(id)` | 그 대회 출제자 | 시작 전에만. 승인은 아래 4가지 조건을 모두 통과해야 함 |
| `qz_start_attempt(contest_id)` | 응시자(`player`) | 진행 중(`starts_at <= now() < ends_at`), 승인 문항 5~20개, 응시한 적 없음. 문항 순서와 선택지 순서를 섞어 `qz_attempt_items`에 저장 |
| `qz_get_attempt(contest_id)` | 응시자 본인 | 자기 응시의 문항 본문과 **섞인 순서의 선택지 글**만 돌려줌. 정답과 원래 번호는 주지 않음. 남은 시간, 이탈 횟수, 제출 여부도 줌 |
| `qz_submit_attempt(attempt_id, answers)` | 응시자 본인 | 아직 내지 않았을 것. `answers`는 「보이는 자리 번호」로 받아 서버가 `choice_order`로 원래 번호로 바꿈. 그 응시의 `qz_attempt_items`에 없는 문항이나 1~4 밖의 값은 막힘. `now() - started_at > 300초`이면 지각(`is_late=true`, `score=0`), 아니면 맞힌 수. 종료 시각은 검사하지 않음(종료 전에 시작했으면 제한 시간 안의 제출은 정상, 공고 2.2절 5번) |
| `qz_record_leave(attempt_id)` | 응시자 본인 | 내지 않은 응시만. `leave_count + 1`만 한다(줄이기나 임의 값 불가) |
| `qz_get_my_answers(contest_id)` | 응시자 본인 | 제출한 뒤에만. 점수와 내 선택은 늘 주고, 정답과 맞고 틀림은 `now() >= ends_at + 5분`일 때만 줌 |
| `qz_get_leaderboard(contest_id)` | 누구나(anon 포함) | `submitted_at IS NOT NULL AND is_late = false`만. `rank() over (order by score desc, elapsed asc)`. 돌려주는 열은 순위, `display_name`, 점수, 풀이 시간(초)뿐 |
| `qz_get_attempt_list(contest_id)` | 그 대회 출제자 | 응시마다 `display_name`, 시작·제출 시각, 지각 여부, 점수, `leave_count` |

**승인 조건(공고 2.5절 3번)** — `qz_approve_question` 안에서 검사:
1. 본문이나 선택지 4개 중 하나에 「가장」, 「최초」, 「최고」, 「제일」, 「최대」, 「최소」가 있으면 `btrim(criterion) <> ''`
2. `btrim(evidence) <> ''`이고, `strpos(자료, btrim(evidence)) > 0`
3. `btrim(evidence_source) <> ''`
4. `btrim`한 선택지 4개가 모두 비어 있지 않고 서로 다름

**풀이 시간**: `floor(extract(epoch from submitted_at - started_at))::int` (공고 2.2절 6번).

**순위**: `rank()`는 같은 값에 같은 순위를 주고 다음 순위를 그 인원만큼 건너뛴다(1, 1, 3). 같은지 비교할 때는 초 단위로 버린 풀이 시간을 쓴다(공고 2.3절 4번).

### 3.5 채점용 계정 (공고 4.2절 1번)

- 사용자가 Supabase 화면(Authentication → Add user, Auto Confirm 켬)에서 쪽지의 비밀번호로 5개를 만든다.
- 그 뒤 `qz_profiles`에 역할과 표시 이름(출제자1, 출제자2, 응시자1~3)을 SQL로 넣는다.

## 4. 화면과 경로

| 경로 | 누가 | 내용과 표지 |
|---|---|---|
| `/` | 누구나 | 대회 목록 **전체**(시작 전·진행 중·끝남, 개수 제한 없음). 대회마다 `contest-link`. 출제자에게 `contest-new`. 로그인 상태면 `logout`, 아니면 로그인 링크 |
| `/login` | 외부인 | `login-email`, `login-password`, `login-submit`, `login-github`. 실패하면 `result`에 「막힘: …」 |
| `/auth/callback` | — | 깃허브 OAuth 코드를 세션으로 바꾼 뒤, 프로필이 없으면 `/onboarding`, 있으면 `/`로 |
| `/onboarding` | 프로필 없는 로그인 사용자 | 표시 이름과 역할을 한 번 고름. 「한 번 정하면 바꿀 수 없습니다」 안내 |
| `/contests/new` | 출제자 | `contest-title`, `contest-starts`, `contest-ends`(`datetime-local`), `contest-save` |
| `/contests/[id]` | 누구나 | 이름, 시작·종료 시각(KST로 표시), `leaderboard-link`. 아래는 역할별 |
| └ 그 대회 출제자 | | `source-text`, `source-save`, `ai-draft`, 문항 양식(`question-body`, `question-choice-1~4`, `question-correct`, `question-criterion`, `question-evidence`, `question-evidence-source`, `question-save`), 초안 카드 목록(카드마다 본문 글자 + `question-approve`), 승인 문항 목록(승인 취소는 `question-unapprove`), 응시 목록(응시마다 `leave-count`). 시작 뒤에는 바꾸는 단추를 숨기거나 막음 |
| └ 응시자 | | 응시 전이면 `start-attempt`(조건이 안 되면 누를 수 없게 하고 까닭을 보임). 응시 중이면 「이어 풀기」 링크(`start-attempt` 아님). 제출했으면 `my-answers-link` |
| `/contests/[id]/attempt` | 응시자 본인 | 문항 **전체를 한 화면**에. 문항마다 `attempt-question`이고, 그 안에 `answer-choice` 4개. `answer-choice`는 라디오와 선택지 글을 함께 감싼 `label`에 붙인다(표지 요소의 글로 선택지를 찾을 수 있게, label을 누르면 라디오가 골라짐. 2026-12-13 고침, 증거 E07: 처음에는 글자 없는 라디오 `input`에 붙였음). 자리 번호 「1)」은 label 밖 형제 요소에 두어 표지 요소의 글이 선택지 글과 똑같게 한다(2026-12-13 고침, 증거 E11). 남은 시간, 이탈 횟수 안내, `submit-answers`, `result`. 제한 시간이 지나도 문항과 선택지를 남겨 두고, **선택지와 제출 단추를 비활성으로 만들지 않는다**(채점은 약 315초 뒤에 답을 골라 냄, 공고 2.2절 5번). 이때 「제한 시간이 지났습니다. 지금 내면 지각(0점)으로 기록됩니다」를 보임 |
| `/contests/[id]/my` | 응시자 본인 | `my-answers` 안에 `my-score`, 문항마다 `my-answer-row`(그 안에 `my-choice`, 공개 뒤에만 `correct-choice`) |
| `/contests/[id]/leaderboard` | 누구나 | `leaderboard-row`마다 `rank`, `name`, `score`, `elapsed`(숫자만) |

- **모든 화면 아래(레이아웃)**: `build-sha`(커밋 앞 7자리. 로컬은 `local`) 옆에 `submitter`(「2488 권유진」).
- **정답 칸 `question-correct`**: 숫자 칸(`<input type="number" min="1" max="4">`)으로 둔다. **결정(사용자, 2026-12-13)**: 공고 2.6.4항은 「선택지 번호 1~4를 넣거나 고름」이라고만 적어, 넣는 방식(숫자 칸)과 고르는 방식(`<select>`) 가운데 넣는 방식을 골랐다. 1~4 밖이나 숫자가 아닌 값은 `qz_save_question`이 「막힘」으로 막는다.
- **시각 입력 해석**: Server Action에서 `datetime-local` 값(`2026-12-15T09:00`)에 오프셋이 없으면 `+09:00`을 붙여 해석한다. `2026-12-15T09:00:00+09:00`처럼 오프셋이 있으면 그대로 쓴다. Vercel 서버의 시간대(UTC)에 기대지 않는다.
- **화면 이탈 기록**: 응시 화면에서 `visibilitychange`(hidden)와 `window blur`를 듣는다. 한 번 벗어날 때 두 이벤트가 함께 와도 1번만 세도록, 다시 돌아오기 전까지는 한 번만 보낸다. 보낸 뒤 서버가 돌려준 횟수로 안내를 고친다.
- **결과 안내 `result`**: 제출 → 「제출: …」, 지각 → 「지각: …」, 규칙 위반 → 「막힘: …」, AI 실패 → 「실패: …」.
- **내 답안의 행**: 정답 공개 전에는 `my-answer-row` 안에 문항 번호, 본문, `my-choice`만 둔다. 앱이 「정답」, 「오답」, 「맞음」, 「틀림」, ✓ 같은 글을 넣지 않는다(공고 2.6.7항).

### 4.1 웹 앱 일반 보안 수칙

- **XSS**: 사용자가 넣은 글(대회 이름, 문항, 자료, 표시 이름)은 React가 글자로만 그리게 한다. `dangerouslySetInnerHTML`을 쓰지 않는다.
- **열린 리디렉션**: `/auth/callback`의 `next` 값은 `/`로 시작하는 앱 안 경로만 받는다. `//`나 다른 도메인은 `/`로 바꾼다.
- **CSRF**: 변경은 Server Action(POST, Next.js가 Origin을 확인함)과 쿠키 세션으로만 한다.
- **비밀 값**: 2절 표대로. 키를 로그나 오류 안내에 찍지 않는다.
- **오류 안내**: DB 오류 원문(테이블·열 이름 등)을 그대로 보이지 않고, 규칙 위반은 「막힘: …」 글만 보인다.

## 5. AI 문항 초안 (공고 2.5절, 강의 6장 실패 처리)

1. 출제자가 `ai-draft`를 누르면 Server Action이 먼저 자료를 저장하고(`qz_save_source`), 로그인한 사용자가 그 대회의 출제자인지 확인한다.
2. 서버가 OpenRouter의 Chat Completions API를 `OPENROUTER_API_KEY`로 부른다. **모델은 `OPENROUTER_MODELS`에 적힌 무료 모델을 앞에서부터 하나씩 시도한다**(강의 노트). 한 모델이 실패하면(아래 실패로 보는 경우) 다음 모델로 넘어가고, 쓸 수 있는 항목을 얻으면 멈춘다. 모델마다 시간 제한은 20초, AI 호출 전체는 50초다. 대회 화면(`app/contests/[id]/page.tsx`)의 `maxDuration`은 60초로 두어, 자료 저장과 초안 저장(DB)에 쓸 시간을 남긴다(2026-12-13 고침: 처음에는 전체 60초와 `maxDuration` 60초를 같게 적었으나, 그러면 DB 저장 전에 요청이 끊길 수 있음).
   - 모델 이름은 쓰기 전에 OpenRouter의 공개 모델 목록(`https://openrouter.ai/api/v1/models`)에 있고 값이 0원인지 확인한다. 무료 모델은 자주 바뀌므로 배포 전에 다시 확인한다.
   - **결정(사용자, 2026-12-12)**: `OPENROUTER_MODELS=google/gemma-4-31b-it:free,google/gemma-4-26b-a4b-it:free,meta/muse-ember-1.1:free,openrouter/free`. 2026-12-12 12:00 UTC 목록에서 4개 모두 있고, 값이 0원이며, 글로 답하고 `response_format`(JSON)을 지원함을 확인했다. `openrouter/free`는 OpenRouter가 무료 모델 하나를 골라 주는 이름이라 마지막 대비책으로 둔다.
3. 프롬프트로 JSON 배열을 요구한다. 항목마다 본문, 선택지 4개, 정답 번호, 판단 기준, 근거 문장(자료에서 그대로), 근거의 출처를 받는다.
4. 응답을 파싱하고 형식을 검사한다. 맞는 항목만 `qz_save_question(..., origin='ai')`로 **초안**으로 저장한다. 승인은 사람이 하며, 같은 승인 조건을 따른다.
5. **모든 모델이** 실패하면 `result`에 「실패: AI 초안을 만들지 못했습니다. 아래 칸에 문항을 직접 넣어 주세요.」를 보이고 손으로 넣는 양식으로 안내한다.
   - 실패로 보는 경우: 키나 모델이 없음, 네트워크 오류나 시간 초과, HTTP 오류, 파싱 실패, 쓸 수 있는 항목이 0개.

## 6. 폴더 구조 (예정)

```
app/
  layout.tsx              화면 아래 build-sha, submitter
  page.tsx                대회 목록
  login/page.tsx
  auth/callback/route.ts
  onboarding/page.tsx
  contests/new/page.tsx
  contests/[id]/page.tsx
  contests/[id]/attempt/page.tsx
  contests/[id]/my/page.tsx
  contests/[id]/leaderboard/page.tsx
lib/
  supabase/server.ts      쿠키 세션 클라이언트
  supabase/client.ts      브라우저 클라이언트(로그인, 이탈 기록)
  time.ts                 KST 해석과 표시
  ai.ts                   OpenRouter 호출
proxy.ts                  세션 갱신(Next.js 16에서 middleware의 이름이 proxy로 바뀜:
                          node_modules/next/dist/docs/messages/middleware-to-proxy.md)
db/
  schema.sql              마감 판 DB 정의(테이블, 제약, 정책, 함수)
docs/                     PRD, DESIGN, PLAN, TEST-PLAN, 공고
tests/                    시험 코드
.claude/agents/           리뷰어 등 서브에이전트
.claude/skills/           스킬
.claude/commands/         커스텀 명령어
```

## 7. 설정할 외부 서비스

- **GitHub OAuth App**: Callback URL은 `https://<프로젝트ID>.supabase.co/auth/v1/callback`
- **Supabase Auth**: GitHub 제공자를 켜고 Client ID와 Secret을 넣는다. Site URL은 Vercel 배포 주소, Redirect URLs에 `배포주소/auth/callback`과 `http://localhost:3000/auth/callback`을 넣는다.
- **Vercel**: 저장소 `Yu-ink/quiz-contest`의 `main`을 Production으로 연결하고 2절의 환경 변수를 넣는다.

## 8. 위험과 대응

| 위험 | 대응 |
|---|---|
| 기본 권한이 남아 표를 직접 고칠 수 있음 | 3.3절대로 `REVOKE`. Supabase MCP로 권한과 정책을 확인한다 |
| `SECURITY DEFINER` 함수가 검사를 빠뜨림 | 함수마다 `auth.uid()`, 역할, 소유, 시각을 첫머리에서 확인한다. publishable 키로 직접 RPC를 불러 시험한다 |
| Vercel 시간대(UTC) 때문에 시각이 9시간 어긋남 | 4절의 KST 해석을 쓰고, 배포 앱에서 시각을 넣어 확인한다 |
| 정답이 응시 화면 HTML이나 응답에 섞여 나감 | `qz_get_attempt`가 정답과 원래 번호를 주지 않는다. 네트워크 응답을 열어 확인한다 |
| 채점 중 DB 일시정지 | 마감 전후로 상태를 확인한다 |
