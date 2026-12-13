# E07: answer-choice 표지가 글자 없는 라디오 input에 붙음 (규칙 리뷰 R1)

- 찾은 곳: rule-reviewer 에이전트의 4~6단계 리뷰(2026-12-13). 클로드가 코드(`app/contests/[id]/attempt/attempt-form.tsx` 108~120행)와 아래 빌드 산출물로 직접 확인함.
- 문제: 공고 2.6.6항 「answer-choice: 응시 화면의 선택지(문항마다 4개)」. 표지가 `<input type="radio">`에 붙어 있고 선택지 글은 옆의 형제 `<label>`에 있음. input은 글을 담지 않으므로 표지 요소의 글이 늘 빈 글이라, 채점 프로그램이 선택지 글로 표지를 찾으면 하나도 찾지 못함(채점이 글로 찾는다는 것은 추측. 순서가 섞여 몇 번째로는 정답을 고를 수 없음).
- 틀린 판: 이 코드를 쓴 커밋 `07156fb`. 고치기 전 커밋 `e00655f`(내용은 `679d05a`와 같고, 표시용 빈 커밋).

## 나. 고치기 전 상태 (명령과 출력 원문, 이 세션의 Bash)

```
$ git log -1 --oneline
e00655f 고치기 전: answer-choice 표지가 글자 없는 라디오 input에 붙어 선택지 글로 찾을 수 없음(규칙 리뷰 R1), 증거 E07
$ git status --short
$ npm run build (끝 3줄)

ƒ  (Dynamic)  server-rendered on demand

종료 코드 0
$ grep -rlo "answer-choice" .next/static/chunks
.next/static/chunks/37jmzkl1-5ti5.js
$ grep -rhoE ".{0,40}\"data-testid\":\"answer-choice\".{0,60}" .next/static/chunks
ter gap-2",children:[(0,b.jsx)("input",{"data-testid":"answer-choice",type:"radio",id:f,name:`q-${a.position}`,value:e,checked:l[
```

- 컴파일된 화면 코드에서 표지가 `jsx)("input",{"data-testid":"answer-choice",type:"radio",…})`, 곧 라디오 input에 붙어 있음.

## 다. 고친 뒤 (같은 명령을 다시 실행, 이 세션의 Bash)

```
$ git log -1 --oneline
3792d83 fix: answer-choice 표지를 라디오와 선택지 글을 감싼 label로 옮김(고치기 전 e00655f, 증거 E07)
$ git status --short
?? tests/results/2026-12-13-E07-answer-choice.md
$ npm run build (끝 3줄)

ƒ  (Dynamic)  server-rendered on demand

종료 코드 0
$ grep -rl "answer-choice" .next/static/chunks
.next/static/chunks/05njvmuewm64r.js
$ grep -rhoE ".{0,40}\"data-testid\":\"answer-choice\".{0,140}" .next/static/chunks
)=>{let e=d+1;return(0,b.jsxs)("label",{"data-testid":"answer-choice",className:"flex cursor-pointer items-center gap-2",children:[(0,b.jsx)("input",{type:"radio",name:`q-${a.position}`,value:e,checked:l[a.pos
```

- 표지가 `jsxs)("label",{"data-testid":"answer-choice",…,children:[jsx)("input",{type:"radio",…})…]})`, 곧 라디오와 선택지 글(`<span>`)을 감싼 label에 붙음. `npm run lint` 출력 없음(커밋 전 같은 작업 트리에서 실행).
- 로그인한 응시 화면(사용자, 2026-12-13 15:43 KST, 코드 `3792d83` 위의 개발 서버 3001번, 대회 B `9ff99161-…`, 응시자3): 1~4번 「통과」. ① 콘솔에서 `answer-choice`의 글 24개가 선택지 글 ② 선택지 글을 눌러 라디오가 골라짐 ③ 표지 점검 코드 ①에 `attempt-question, answer-choice, submit-answers`, ② 없음 ④ 「제출: …」. 콘솔 화면 캡처는 사용자가 가짐(있으면 이름을 채움: (　)).
- 대조(클로드): 서버 로그 `startAttempt` → `submitAnswers("589a505b-…", {"1":1,"2":3,"3":3,…})`. MCP SELECT(15:44:02 KST): 응시자3, 시작 15:43:01, 제출 15:43:18, 17초, 지각 false, 점수 6, 고른 답 6, 문항 6.
