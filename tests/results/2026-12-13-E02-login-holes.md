# E02: 로그인 코드의 두 허점 (2026-12-13)

- 찾은 곳: 보안 리뷰어 에이전트(`.claude/agents/security-reviewer.md`)의 지적. 아래는 클로드가 같은 터미널에서 **직접 실행한** 결과이다(리뷰어의 출력이 아님).
- 고치기 전 커밋: `291c9cc`
- 로컬 개발 서버 `http://localhost:3001`(`npm run dev`)

## 나. 고치기 전 (명령과 출력 원문)

명령: `git log -1 --oneline`, 그다음 `app/auth/callback/route.ts`의 `safeNext` 함수 원문을 파일에서 꺼내 node로 실행, 그다음 `curl`로 `/login?error=…` 상태 코드 확인

```
291c9cc 고치기 전: 로그인 코드(3.1·3.3). /auth/callback next 거르기가 탭·줄바꿈으로 뚫리고, /login?error=constructor 등이 기본 속성에 걸림
route.ts의 safeNext를 그대로 꺼내 실행:
next=//evil.com        "/"                -> https://app.example/
next=/%5Cevil.com      "/"                -> https://app.example/
next=/%09/evil.com     "/\t/evil.com"     -> https://evil.com/
next=/%0A/evil.com     "/\n/evil.com"     -> https://evil.com/
next=/%0D/evil.com     "/\r/evil.com"     -> https://evil.com/
next=/contests/1       "/contests/1"      -> https://app.example/contests/1
GET /login?error=github          -> HTTP 200
GET /login?error=constructor     -> HTTP 500
GET /login?error=toString        -> HTTP 500
GET /login?error=__proto__       -> HTTP 500
GET /login?error=hasOwnProperty  -> HTTP 500
```

- 1번(열린 리디렉션, 설계 4.1절, 시험 H23): `%09`·`%0A`·`%0D`가 든 `next`가 거르기를 통과하고, `new URL()`이 이 문자를 지워 `//evil.com`, 곧 다른 도메인으로 해석한다.
  - 실제 깃허브 로그인으로 끝까지 재현하지는 않았다. 깃허브 제공자가 아직 꺼져 있어 유효한 `code`를 받을 수 없기 때문이다.
  - 그래서 위 결과는 거르기 함수와 URL 해석까지만 보인다.
- 2번: `?error=`에 객체의 기본 속성 이름을 넣으면 `/login`이 500 오류를 낸다.

## 다. 고친 뒤

고친 커밋: `00537b1`. 같은 명령을 다시 실행했다. 고친 함수는 인자가 `(value, origin)`이다. 경우를 몇 개 더 넣었다.

```
291c9cc 고치기 전: 로그인 코드(3.1·3.3). /auth/callback next 거르기가 탭·줄바꿈으로 뚫리고, /login?error=constructor 등이 기본 속성에 걸림
 app/auth/callback/route.ts | 19 ++++++++++++++-----
 app/login/page.tsx         |  3 ++-
 2 files changed, 16 insertions(+), 6 deletions(-)
route.ts의 safeNext를 그대로 꺼내 실행(고친 뒤):
next=//evil.com        "/"                -> https://app.example/
next=/%5Cevil.com      "/"                -> https://app.example/
next=/%09/evil.com     "/"                -> https://app.example/
next=/%0A/evil.com     "/"                -> https://app.example/
next=/%0D/evil.com     "/"                -> https://app.example/
next=/%09%5Cevil.com   "/"                -> https://app.example/
next=/contests/1       "/contests/1"      -> https://app.example/contests/1
next=/contests/1?x=1#a "/contests/1?x=1"  -> https://app.example/contests/1?x=1
GET /login?error=github          -> HTTP 200
GET /login?error=constructor     -> HTTP 200
GET /login?error=toString        -> HTTP 200
GET /login?error=__proto__       -> HTTP 200
GET /login?error=hasOwnProperty  -> HTTP 200
GET /auth/callback?next=/%09/evil.com -> 307 http://localhost:3001/login?error=github
```

- 첫 줄의 `291c9cc`는 고친 내용을 아직 커밋하지 않은 작업 폴더에서 실행했기 때문이다. 둘째 줄의 `git diff --stat`이 고친 두 파일을 보여 준다. 그 뒤 같은 내용을 `00537b1`로 커밋했다.
- `#a`가 빠진 것은 바깥 주소의 조각(`#`)으로 해석되어 `next` 값에 들어가지 않기 때문이다.
- 깃허브로 실제 로그인하는 흐름에서 다시 확인하는 일은 3.2(깃허브 설정)가 끝난 뒤에 한다.
