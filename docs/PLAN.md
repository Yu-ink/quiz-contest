# 구현 계획

- 근거: `docs/PRD.md`, `docs/DESIGN.md`(커밋 `34c3fae`), 공고(커밋 `a94040f`)
- 마감: **2026-12-14(월) 23:59 KST**. 안전하게 **12/14 21:00까지 제출을 마친다**.
- 표기: 🧑 = 사용자가 직접 할 일(계정, 비밀번호, 외부 화면 설정, 캡처), 🤖 = 클로드가 할 일

## 0. 작업 원칙 (공고 1.2절, 3.3절)

1. 작업 단위마다 커밋하고 푸시한다. 한 커밋에는 한 가지 일만 담는다.
2. 클로드의 결과에서 틀린 곳을 찾으면 **고치기 전에 먼저 그 상태를 커밋**한다. 그다음 증거를 남긴다(아래 표). 그 뒤에 고치고, 고친 것을 따로 커밋하고 푸시한다.

   | 증거의 종류 | 고치기 전 상태임을 보이는 방법 |
   |---|---|
   | 클로드의 잘못된 보고 | 대화 화면 캡처 + 세션 이름과 시각 |
   | 터미널 출력 | 같은 터미널에 `git log -1 --oneline` 출력 |
   | 배포 앱 화면 | 화면 아래 `build-sha`가 보이는 캡처 |
   | 로컬 앱·콘솔 화면 | 같은 화면이나 바로 앞뒤 캡처에 `git log -1 --oneline` |

3. 일부러 틀리게 만들게 하지 않는다. 하지 않은 일이나 찍지 않은 화면을 꾸며 넣지 않는다(공고 3.2절 8번).
4. 키와 비밀번호는 코드와 커밋에 넣지 않는다. `.env.local`만 쓴다.
5. 문항, 계정, 캡처에 실제 사람 이름을 쓰지 않는다(제출자 본인은 예외).
6. 클로드 세션의 대화 기록은 지우지 않으며, 저장소에 커밋하지 않는다. 키와 메일 주소가 들어 있기 때문이다(공고 4.1절 6번). 코드를 만들거나 고친 세션은 모두 마지막에 내보낸다.
7. 기본 기능 8가지가 먼저다. 기본 기능이 안 되면 허점 점검 점수도 인정되지 않는다(공고 3.1.1항).

## 1. 일정

| 언제 | 단계 |
|---|---|
| 12/12(토) | 1단계 준비, 2단계 DB, 3단계 로그인 |
| 12/13(일) | 4단계 출제자 기능, 5단계 응시자 기능, 6단계 순위표, 7단계 배포 |
| 12/14(월) 오전~오후 | 8단계 확인과 허점 막기, 9단계 문서와 보고서 |
| 12/14(월) 21:00까지 | 10단계 제출 |
| 12/14 23:59 뒤 | 11단계: 아무것도 바꾸지 않음. 12/15 08:00까지 저장소 공개 |

## 2. 단계와 작업

### 1단계: 준비

| # | 작업 | 누가 | 끝난 기준 |
|---|---|---|---|
| 1.1 | 시험 계획 `docs/TEST-PLAN.md` 작성 | 🤖 | 커밋됨 |
| 1.2 | `CLAUDE.md` 작성: 공고 위치, 규칙 요약, 증거 절차, 금지 사항(키, 실명, 꾸미기) | 🤖 | 커밋됨 |
| 1.3 | 서브에이전트 `.claude/agents/`: 보안 리뷰어(다른 사용자의 데이터를 읽거나 고치는 요청을 막는지 점검), 공고 규칙 대조 리뷰어 | 🤖 | 커밋됨 |
| 1.4 | 스킬 `.claude/skills/`: 표지 점검(공고 2.6.11항 코드로 화면마다 확인), 증거 남기기 절차 | 🤖 | 커밋됨 |
| 1.5 | 커스텀 명령어 `.claude/commands/` 1개 이상: 예) 허점 시험 실행, 커밋 전 점검 | 🤖 | 커밋됨 |
| 1.6 | Next.js 앱 뼈대(TypeScript, App Router), `.gitignore`, 값이 빈 `.env.example`, 화면 아래 `build-sha`와 `submitter` | 🤖 | 로컬에서 첫 화면이 뜨고 커밋됨 |
| 1.7 | Supabase **새 프로젝트** 만들기(결정: 사용자가 새로 만듦), 주소와 publishable 키를 `.env.local`에 넣기, 프로젝트 ID를 클로드에게 알림 | 🧑 | 프로젝트가 활성 상태. 프로젝트 ID `vceoyimhystgdfvmchkv` |
| 1.8 | Supabase MCP를 `project_ref`로 **이 프로젝트 하나에만** 연결, Playwright MCP 연결 | 🧑🤖 | 클로드가 두 MCP를 부를 수 있고, Supabase MCP가 다른 프로젝트를 보지 못함 |

- 1.8 Supabase MCP(2026-12-12): `claude mcp add --scope local --transport http supabase "https://mcp.supabase.com/mcp?project_ref=vceoyimhystgdfvmchkv"`. local 범위라 설정은 사용자 홈의 `.claude.json`에서 이 폴더 항목에만 들어가고 저장소에는 들어가지 않는다. 인증은 사용자가 브라우저에서 한다.
- 1.8 Supabase MCP 확인(2026-12-12, 조회만 함):
  - `get_project_url` → `https://vceoyimhystgdfvmchkv.supabase.co`. 1.7의 프로젝트 ID와 같다.
  - `list_tables`(`public`) → `{"tables":[]}`. 아직 표가 없다. 모든 스키마로 조회하면 Supabase 기본 표(`auth.*`, `storage.*`, `realtime.*`, `vault.secrets`)만 있고, 사용자 데이터 표는 모두 0행이다.
  - 다른 프로젝트: `ToolSearch`로 `list_projects`, `get_project`, `list_organizations`를 찾으면 `No matching deferred tools found`. 프로젝트·조직을 조회하는 도구가 없어 Supabase MCP는 다른 프로젝트를 보지 못한다. 다만 계정에 다른 프로젝트가 실제로 있는지는 MCP로 알 수 없다.
  - 프로젝트 이름은 `get_project`가 없어 MCP로 알 수 없다. 대시보드에서 확인한다.
  - Playwright MCP 연결은 아직 확인하지 않았다.

### 2단계: DB (설계 3절)

| # | 작업 | 누가 | 끝난 기준 |
|---|---|---|---|
| 2.1 | 테이블 7개와 제약 만들기(Supabase MCP 마이그레이션) | 🤖 | MCP로 테이블 목록 확인 |
| 2.2 | RLS 켜기, `anon`·`authenticated` 권한 거두기, SELECT 정책 | 🤖 | MCP로 정책과 권한 확인 → **보고서용 캡처 ①: 「Supabase MCP로 테이블과 접근 설정을 확인한 대화 화면」** 🧑 |
| 2.3 | 규칙 함수(설계 3.4절)와 EXECUTE 권한 | 🤖 | 함수마다 SQL로 정상·위반 경우를 한 번씩 불러 봄 |
| 2.4 | `db/schema.sql`로 내보내기(이후 DB를 바꿀 때마다 다시 내보냄) | 🤖 | 커밋됨 |

- 2.3 출제자 응시 목록의 응시자 이름(사용자 요청, 2026-12-12):
  - `qz_profiles`는 본인 행만 읽히므로(정책 `qz_profiles_select_own`), 출제자가 응시자의 프로필을 직접 읽을 수 없다. 이 정책은 넓히지 않는다(넓히면 응시자끼리도 이름과 역할 목록을 읽게 됨, 시험 계획 H19).
  - 이름은 `qz_get_attempt_list(contest_id)`(`SECURITY DEFINER`)가 준다. 첫머리에서 `auth.uid()`가 그 대회의 `setter_id`인지 확인하고, 아니면 「막힘」. `qz_attempts`와 `qz_profiles`를 이어 응시마다 `display_name`, 시작·제출 시각, 지각 여부, 점수, `leave_count`만 돌려준다. 이메일, `user_id`, 역할은 돌려주지 않는다.
  - 화면(설계 4절 `/contests/[id]`의 출제자 부분): 응시 목록 표의 행마다 첫 칸에 `display_name`을 글자로 보이고, 같은 행에 `leave-count`(숫자)를 둔다. 순서는 시작 시각 순서다. 이름이 같은 응시자가 있으면 시작 시각 칸으로 구별한다.
  - 시험: 그 대회 출제자는 목록을 받고, 다른 출제자·응시자·외부인은 「막힘」 또는 권한 없음을 받는지 MCP SQL로 한 번씩 불러 본다.
- 2.1~2.2 결과(2026-12-12):
  - `apply_migration`으로 `20261212125945_qz_tables_rls`를 적용했다. 넣은 SQL은 대화에서 보인 SQL과 같고, `supabase/migrations/20261212125945_qz_tables_rls.sql`과도 같다. 적용 전에 보인 SQL과 파일이 달랐던 일은 증거 E01(`docs/evidence-log.md`)에 적었다.
  - MCP 조회 결과: `qz_` 표 7개 모두 RLS가 켜져 있다. `anon`은 `qz_contests` SELECT만, `authenticated`는 7개 표의 SELECT만 갖는다. 정책은 SELECT 정책 7개뿐이다. `qz_set_profile`은 `authenticated`만 실행할 수 있다.
  - 보안 권고 1건(WARN): `authenticated`가 `SECURITY DEFINER` 함수 `qz_set_profile`을 실행할 수 있음. 설계 3.3~3.4절의 「쓰기는 규칙 함수로만」에 따른 의도된 것이라 그대로 둔다.
  - 역할 고정 시험은 **MCP SQL에서 사용자를 흉내 낸 것**이다(`set local role authenticated`와 `request.jwt.claims`). 브라우저 콘솔의 실제 거절 확인은 사용자가 나중에 한다(시험 계획 C1, H08).
    - `authenticated`로 `qz_profiles` UPDATE·INSERT: `permission denied for table qz_profiles`
    - `anon`으로 `qz_profiles` SELECT: `permission denied for table qz_profiles`
    - `authenticated`로 DELETE: 승인 창에서 사용자가 거절해 **실행하지 않음**
    - `DO` 블록(가짜 사용자 1명, 끝에 오류를 내 모두 되돌림): 처음 정하기 성공 → `qz_set_profile` 다시 부르기 「막힘: 이미 역할을 정했습니다…」 → 직접 UPDATE `permission denied` → postgres로 UPDATE해도 트리거가 「막힘: 역할은 처음 정한 뒤 바꿀 수 없습니다」 → 마지막 `role=player`
    - 되돌림 확인(SELECT만): 가짜 사용자 0행, `qz_profiles` 0행, `auth.users` 0행
  - `db/schema.sql`은 `pg_dump`가 없어 카탈로그 조회(SELECT만) 결과로 만들었다.
- 2.3 결과(2026-12-12):
  - 사용자가 초안을 「그대로 적용」으로 승인했다. 승인한 결정: 자료를 바꾸면 근거가 사라진 승인 문항을 초안으로 돌림, 본문이 빈 문항은 저장하지 않음, 답안 형식 `{"보이는 문항 번호": 보이는 자리 1~4 또는 null}`, 순위표는 대회 중에도 보임, 300초를 넘긴 제출만 지각, 도우미 함수 `qz_own_contest_before_start`(직접 실행 불가).
  - `apply_migration`으로 `20261212131327_qz_rule_functions`를 적용했다. DB의 `supabase_migrations.schema_migrations`에 기록된 SQL의 md5와 글자 수가 파일과 같다(두 마이그레이션 모두). 파일 첫 줄 주석의 「아직 적용하지 않음」은 적용 전에 쓴 글이며, 적용한 SQL과 같게 두려고 고치지 않았다.
  - 실행 권한(조회): `qz_` 함수 17개 가운데 `authenticated`가 15개, `anon`은 `qz_get_leaderboard` 1개만 실행할 수 있다. 트리거 함수와 도우미는 둘 다 실행할 수 없다.
  - 보안 권고: WARN 16건, 모두 「`SECURITY DEFINER` 함수를 authenticated(순위표는 anon도) 실행 가능」. 설계 3.3~3.4절의 의도된 방식이라 그대로 둔다.
  - `db/schema.sql`을 다시 내보냈다. 함수 17개는 DB의 `md5(pg_get_functiondef)`와 파일이 모두 같고, 표 7, 색인 5, RLS 7, 정책 7, 트리거 1, 표 권한 8의 개수도 같다.
  - **아직 하지 않은 것**: 함수마다 정상·위반 경우를 불러 보는 시험(2.3의 끝난 기준). 데이터를 넣어야 하므로(되돌리는 `DO` 블록), 사용자가 SQL을 보고 승인한 뒤에 한다. 선택지가 문항마다 따로 섞이는지도 이때 확인한다.

### 3단계: 로그인과 역할

| # | 작업 | 누가 | 끝난 기준 |
|---|---|---|---|
| 3.1 | 이메일·비밀번호 로그인(`/login`), 로그아웃, 세션 미들웨어 | 🤖 | 로컬에서 로그인·로그아웃 됨 |
| 3.2 | GitHub OAuth App 만들기, Supabase에 GitHub 제공자 켜기 | 🧑 | Client ID·Secret 입력 끝. **보고서용으로 설정 과정 캡처** |
| 3.3 | `login-github` 단추, `/auth/callback`, `/onboarding`(역할과 표시 이름 한 번 선택) | 🤖 | 로컬에서 깃허브 로그인 후 역할 선택까지 됨 |
| 3.4 | 채점용 계정 5개 만들기(Authentication → Add user, Auto Confirm, **쪽지의 비밀번호 그대로**) | 🧑 | 5개 모두 확인 메일 없이 로그인됨 |
| 3.5 | 채점용 계정의 `qz_profiles` 행 넣기(출제자1·2 = `setter`, 응시자1~3 = `player`) | 🤖 | MCP로 5행 확인 |

- 3.1·3.3 코드(2026-12-13):
  - DB 접속: `lib/supabase/server.ts`가 `@supabase/ssr`의 `createServerClient`에 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, 쿠키의 로그인 토큰만 넘긴다. secret 키와 `DATABASE_URL`은 읽지 않는다.
  - `.env.local`의 `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`가 비어 있어, MCP `get_publishable_keys`로 받은 `sb_publishable_…` 키를 클로드가 채웠다(공개 키. 커밋하지 않음).
  - 세션 갱신은 `proxy.ts`(Next.js 16의 middleware)에 두었다. 권한 판단은 하지 않는다.
  - `/login`: `login-email`, `login-password`, `login-submit`, `login-github`. 실패하면 `result`에 「막힘: …」. 로그인 뒤 프로필이 없으면 `/onboarding`으로 간다.
  - `/auth/callback`: 코드를 세션으로 바꾸고, 프로필이 없으면 `/onboarding`으로 간다. `next`는 `/`로 시작하고 `//`·`/\`로 시작하지 않는 값만 받는다.
  - `/onboarding`: 표시 이름과 역할을 `qz_set_profile`로 한 번 정한다. 모든 화면 위에 `logout`(로그인 상태) 또는 로그인 링크가 있다.
  - 로컬 확인(로그인하지 않고 한 것): 빌드·린트 통과. `/login`에 표지 4개, `/login?error=github`에 `result`, `/onboarding`은 `/login`으로, 코드 없는 `/auth/callback`은 `/login?error=github`으로 간다. `login-github`를 누르면 Supabase 인증 주소로 가지만, 깃허브 제공자를 켜지 않아 `provider is not enabled`(400)가 나온다(3.2가 남음).
  - 아직 하지 않은 것: 실제 로그인·로그아웃·역할 선택(3.2 깃허브 설정과 3.4 채점용 계정이 필요하고, 비밀번호는 사용자가 넣음).
  - 보안 리뷰어 점검(2026-12-13). 지적마다 직접 실행해 받아들일지 정했다.
    - ① 콜백 `next`가 탭·줄바꿈 문자로 거르기를 통과함: 받아들임.
    - ② `/login?error=constructor` 등이 500을 냄: 받아들임.
    - ①·②는 둘 다 고치기 전 `291c9cc`에서 재현했고, `00537b1`에서 고쳤다(증거 E02).
    - ③ `appOrigin()`이 `host` 헤더를 믿음: 지금은 고치지 않는다. 브라우저는 남의 요청 헤더를 바꿀 수 없고, Supabase는 Redirect URLs에 없는 주소로 돌려보내지 않는다. 다만 Redirect URLs에 `**` 같은 넓은 값이 없어야 한다. 3.2·7.2에서 🧑가 확인한다.
    - ④ 익명 로그인(anonymous sign-in)이 꺼져 있는지: MCP로 Auth 설정을 읽는 도구가 없어 확인하지 못했다. 🧑가 대시보드(Authentication → Sign In / Providers)에서 꺼져 있는지 확인한다.
  - 3.2·3.4(사용자, 2026-12-13): 깃허브 제공자를 켰고, Redirect URLs에 3000·3001 콜백 주소를 넣었으며, 익명 로그인이 꺼져 있음을 확인했다. 채점용 계정 5개를 Auto Confirm으로 만들었다. 이 내용은 사용자가 알려 준 것이며, 클로드가 대시보드에서 직접 본 것은 아니다.
  - 3.5(2026-12-13):
    - 조회: `auth.users`에는 채점용 이메일 5개만 있었다. 모두 `provider=email`이고 확인됨 상태이며, 프로필은 0개였다.
    - 사용자 승인 뒤 `execute_sql`로 INSERT 한 문장을 실행했다. 계정과 역할은 이메일로 이었다.
    - 다시 조회한 결과: 5행. 출제자1·2는 `setter`, 응시자1·2·3은 `player`이고, `display_name`은 공고 4.2절 표와 같다.
    - 데이터만 넣었고 구조는 바꾸지 않아, `db/schema.sql`은 다시 내보내지 않았다.
  - 개발 서버가 3000번이 아닌 3001번 포트로 떴다(3000번을 다른 프로그램이 쓰는 중). 로컬에서 깃허브 로그인을 시험하려면 Redirect URLs에 `http://localhost:3001/auth/callback`도 넣거나, 3000번을 비운다.

### 4단계: 출제자 기능

| # | 작업 | 누가 | 끝난 기준 |
|---|---|---|---|
| 4.1 | 첫 화면 대회 목록(전체, 개수 제한 없음), `contest-link`, `contest-new` | 🤖 | |
| 4.2 | 대회 개최 `/contests/new`(KST 해석), 시작 전 수정 | 🤖 | `2026-12-15T09:00`이 KST 09:00으로 저장됨 |
| 4.3 | 대회 화면: 자료 저장(`source-text`, `source-save`) | 🤖 | |
| 4.4 | 문항 양식과 저장(초안), 초안 카드(본문 글자 + `question-approve`), 승인·승인 취소 | 🤖 | 승인 조건 4가지를 어긴 초안은 「막힘」 |
| 4.5 | AI 초안(`ai-draft`, OpenRouter 무료 모델 여러 개를 차례로 시도, 모두 실패하면 「실패」와 손 입력 안내) | 🤖 | 성공, 다음 모델로 넘어감, 모두 실패를 각각 확인(시험 R28, R35, R36) |
| 4.6 | OpenRouter 키를 `.env.local`과 Vercel 환경 변수에 넣기(키는 대화창에 붙이지 않음), 모델 이름들을 `OPENROUTER_MODELS`에 넣기 | 🧑 | 모델 이름은 클로드가 넣기 직전에 무료 목록에서 확인 |

- 4.1~4.4 결과(2026-12-13):
  - 커밋: 4.1·4.2 `c335069`, 4.3 `0fc9176`, 4.4 `8e8146c`(문항 양식·초안 카드)·`ceb6f47`(승인·승인 취소). 4.1~4.3과 4.4의 문항 양식(`8e8146c`까지)은 사용자가 브라우저에서 확인함(대화의 「확인함」). 승인·승인 취소(`ceb6f47`)의 브라우저 확인은 아직 받지 않음.
  - 4.2: 출제자1이 만든 대회를 MCP로 조회해 `starts_at = 2026-12-15 00:00:00+00`(KST 09:00)임을 확인.
  - 4.4 결정(사용자): 정답 칸 `question-correct`는 숫자 칸(설계 4절).
  - 대회 화면의 출제자 부분은 `result`를 하나만 두고 마지막으로 누른 양식이나 카드 안에 그린다. 성공 안내는 `result`가 아닌 글로 보인다.
  - 4.4 승인 조건 DB 시험: `tests/sql/approve-rules.sql`을 사용자 승인 뒤 MCP로 실행, 16개 모두 기대대로(`tests/results/2026-12-13-approve-rules.md`). 실행 전후 행 수가 같아 모두 되돌려짐. 이로써 2.3의 함수 시험 가운데 `qz_create_contest`, `qz_save_source`, `qz_save_question`, `qz_approve_question`, `qz_unapprove_question`, `qz_delete_question`은 정상·위반을 한 번 이상 불러 봄. 응시 쪽 함수는 5단계에서 한다.
  - 증거 E04: 파이썬으로 고친 파일 7개가 CRLF로 커밋됨 → `5b5c08e`에서 LF로 되돌림.

### 5단계: 응시자 기능

| # | 작업 | 누가 | 끝난 기준 |
|---|---|---|---|
| 5.1 | 대회 화면의 `start-attempt` / 이어 풀기 / `my-answers-link` | 🤖 | 조건이 안 되면 누를 수 없음 |
| 5.2 | 응시 화면: 전체 문항 한 화면, 섞인 순서, 남은 시간, `submit-answers`, `result` | 🤖 | 새로 고침해도 같은 응시와 같은 순서 |
| 5.3 | 화면 이탈 기록과 안내 | 🤖 | 탭을 옮기면 1씩 늘어남 |
| 5.4 | 지각 처리: 300초가 지나도 선택과 제출이 되고 「지각」 | 🤖 | |
| 5.5 | 내 답안 `/contests/[id]/my`(공개 전에는 정답 관련 글 없음) | 🤖 | |

### 6단계: 순위표와 응시 목록

| # | 작업 | 누가 | 끝난 기준 |
|---|---|---|---|
| 6.1 | 순위표(외부인 포함, 숫자만, 1·1·3 순위, 지각·미제출 제외) | 🤖 | |
| 6.2 | 출제자의 응시 목록(`leave-count`) | 🤖 | |

### 7단계: 배포

| # | 작업 | 누가 | 끝난 기준 |
|---|---|---|---|
| 7.1 | Vercel에 저장소 연결, 환경 변수 4개 입력, 「시스템 환경 변수 자동 노출」이 켜져 있는지 확인(`NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA`용) | 🧑 | Production 배포 주소가 열리고, 화면 아래 `build-sha`에 커밋 번호 7자리가 보임 |
| 7.2 | Supabase Site URL과 Redirect URLs에 배포 주소 넣기 | 🧑 | 배포 앱에서 깃허브 로그인 후 배포 주소로 돌아옴 |
| 7.3 | 배포 앱에서 기본 기능 8가지를 한 번씩 확인 | 🤖🧑 | 8가지 모두 됨 |

### 8단계: 확인과 허점 막기 (보고서의 가장 큰 몫)

| # | 작업 | 누가 | 끝난 기준 |
|---|---|---|---|
| 8.1 | 시험 계획대로 배포 앱을 Playwright MCP로 시험 | 🤖 | **보고서용 캡처 ②: 「Playwright MCP로 배포 앱을 시험한 대화 화면」** 🧑 |
| 8.2 | publishable 키로 Supabase에 직접 요청해 허점 시험(남의 데이터 조회·삭제·추가·수정, 정답 미리 읽기, 점수·역할 바꾸기 등). 크롬 **시크릿 창**(외부인)과 **로그인한 내 창**의 콘솔에서 시도(시험 계획 C1), 터미널 스크립트로도 시도(C2) | 🧑🤖 | 거절된 콘솔 화면 캡처(`build-sha`가 보이게), 명령과 출력 원문을 저장 |
| 8.3 | 보안 리뷰어 에이전트, 규칙 대조 리뷰어 실행 | 🤖 | 지적마다 받아들였는지와 그 근거를 기록 |
| 8.4 | 표지 점검 코드를 화면마다 실행 | 🧑🤖 | 콘솔 캡처 |
| 8.5 | 클로드에게 시켜 Supabase MCP로 접근 설정 바꾸기(8.1~8.3에서 찾은 문제를 고칠 때) | 🤖 | **보고서용 캡처 ③: 「Supabase MCP로 접근 설정을 바꾼 대화 화면」** 🧑 |
| 8.6 | 찾은 문제마다 0절 2번의 증거 절차를 따름 | 🧑🤖 | 고치기 전 커밋, 증거, 고친 커밋이 모두 있음 |
| 8.7 | DB를 바꿨으면 `db/schema.sql` 다시 내보내기 | 🤖 | 커밋됨 |

### 9단계: 문서와 보고서

| # | 작업 | 누가 | 끝난 기준 |
|---|---|---|---|
| 9.1 | `README.md`: 앱 주소, 역할별 쓰는 법(3줄 안팎), 접근 제한 방식(「2가지 방식을 함께 씀」), 더한 테이블과 열 | 🤖 | 커밋됨 |
| 9.2 | 깃허브 계정으로 로그인해 앱을 쓴 화면 캡처 | 🧑 | |
| 9.3 | 보고서 PDF(「보고서 작성 지침」 형식). 표지(2488 권유진), 서론, 본문(화면 구성, 해결하지 못한 문제와 원인), 결론, ER 다이어그램, 서브에이전트와 스킬의 쓰임, 캡처 3가지, 깃허브 로그인 설정, 사례마다 가·나·다 증거 | 🧑🤖 | `report/`에 넣고 커밋 |

### 10단계: 제출 (12/14 21:00까지)

| # | 작업 | 누가 |
|---|---|---|
| 10.1 | Supabase가 활성 상태인지 확인 | 🧑 |
| 10.2 | **마감 판의 최종 DB로 `db/schema.sql`을 다시 내보낸다**(2.3 이후 DB를 바꾼 것이 모두 들어가야 함). 이 PC에는 `pg_dump`가 없으므로 2.4처럼 Supabase MCP 카탈로그 조회(SELECT만)로 내보낸다. 내보낸 뒤 표, 열, 제약(PK·UNIQUE·FK·CHECK), NOT NULL, 기본값, 색인, RLS 켜짐, 정책, 함수, 트리거, 표 권한, 함수 실행 권한의 **개수를 DB와 파일에서 각각 세어 대조**하고, 결과 원문을 남긴 뒤 커밋한다. 10.3의 태그 `final`보다 **먼저** 한다. `db/schema.sql`은 공고 3.2절 1번의 「앱 코드」라 마감 뒤에는 고칠 수 없다 | 🤖 |
| 10.3 | `git status`가 깨끗한지 확인 → `git tag final` → `git push origin main --tags`. 보고서에 든 증거 커밋이 모두 `final`의 이력에 있는지 확인 | 🤖 |
| 10.4 | `git clone . ../제출용` → `tar -a -c -f ..\학번_저장소.zip -C ..\제출용 .` → `tar -tf ..\학번_저장소.zip \| Select-String '.git/HEAD'`로 1줄 나오는지 확인 | 🤖 |
| 10.5 | 과제에 쓴 세션마다 그 세션의 작업을 모두 마친 뒤 「이 세션을 내보내 줘」 → zip들을 풀지 않고 `학번_대화기록.zip` 하나로 묶기(1시간에 6회까지) | 🧑🤖 |
| 10.6 | e-class 「직접 작성」 칸에 3줄을 **순서대로**: ① 저장소 주소 ② 배포 주소 ③ Supabase 주소와 publishable 키(한 줄에 띄어 씀) | 🧑 |
| 10.7 | 첨부: `학번_저장소.zip`, `학번_보고서.pdf`, `학번_대화기록.zip` | 🧑 |

### 11단계: 마감 뒤

- 저장소, Vercel, Supabase에서 아무것도 바꾸지 않는다. `main`에 커밋하지 않고 태그 `final`을 옮기지 않는다.
- **12/15 08:00까지 저장소를 공개로 바꾼다.**
- 채점 기간(12/15~12/16)에 DB가 일시정지되지 않았는지 확인한다. 일시정지되었다면 깨우기만 한다.
- 채점용 계정의 비밀번호를 바꾸지 않는다.

## 3. 아직 정하지 않은 것

- 새 Supabase 프로젝트의 ID (1.7, 사용자가 만든 뒤 알려 줌)
- 제출 파일 이름의 「학번」이 전체 학번인지 (10단계)

정한 것: Supabase는 새 프로젝트(1.7). OpenRouter 모델은 설계 5절의 4개를 그 순서대로(4.6. 처음 고른 `quiz-model`은 2026-12-12 공개 모델 목록에 없어 바꿈). 강의 노트는 사용자가 요약해 준 내용을 `CLAUDE.md`의 「강의 노트 요약」에 적었다.
