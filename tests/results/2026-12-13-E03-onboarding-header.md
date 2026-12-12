# E03: 역할을 정한 뒤 화면 위 머리글이 바뀌지 않음 (2026-12-13)

- 찾은 사람: 사용자. 로그인 확인 순서의 6번(로컬 개발 서버 `http://localhost:3001`)에서 찾았다.
- 고치기 전 코드: `app/onboarding/actions.ts`. `291c9cc`에서 만든 뒤 바뀌지 않았다.
  - 사용자가 확인할 때 개발 서버의 판은 `3b2f46c`였다.
  - 이 파일을 쓴 커밋 `291c9cc` 이후 `app/` 아래에서 바뀐 것은 아래 두 가지뿐이고, 둘 다 이 문제와 관계없다.
    - `00537b1`: 콜백 `next` 거르기, `/login` 오류 안내
    - `29bcb18`: 로그인 실패 뒤 이메일 유지

## 가. 클로드가 틀렸다는 증거

- 사용자의 보고(2026-12-13 대화):
  > 6번: 「정하기」를 누르니 /로 왔지만 화면 위에 이름과 역할 대신 「역할 정하기」 링크가 그대로였어. 새로 고침하니 「깃허브출제자 (출제자)」가 보였어.
- 대화 화면 캡처와 세션 이름·시각은 사용자가 채운다: (　)
- 클로드가 이 코드를 쓴 커밋: `291c9cc`

## 원인 (클로드가 Next.js 문서로 찾음)

- `saveProfile`은 `qz_set_profile`을 부른 뒤 `redirect("/")`만 한다.
- 화면 위 머리글(`app/site-header.tsx`)은 루트 레이아웃(`app/layout.tsx`)에 있다.
- 레이아웃은 화면을 옮겨 가도 다시 그리지 않는다.
  - `node_modules/next/dist/docs/app/getting-started/layouts-and-pages.md` 43행: 「On navigation, layouts preserve state, remain interactive, and do not rerender.」
- 그래서 `/onboarding`에서 `/`로 옮겨 가도 머리글은 프로필이 없던 때의 모습(「역할 정하기」)으로 남는다.
- 이메일 로그인·로그아웃은 쿠키를 바꾼다. 쿠키를 바꾼 Server Action은 화면을 다시 그리므로 머리글이 바뀐다.
  - `node_modules/next/dist/docs/app/guides/server-actions.md` 47행
  - 사용자가 확인한 1~4번과 8번이 기대대로 된 것과 맞는다.
- 역할 저장 자체는 되었다. MCP 조회(SELECT만) 결과 `깃허브출제자`, `setter`, `provider=github`의 행이 있다.

## 나. 직접 확인한 증거

(고치기 전 상태의 화면 캡처. 같은 화면이나 바로 앞뒤 캡처에 `git log -1 --oneline`이 보여야 한다)

## 다. 고친 뒤

(고친 커밋과 다시 확인한 결과)
