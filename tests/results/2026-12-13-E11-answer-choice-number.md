# E11 answer-choice 글 앞의 번호 (규칙 리뷰 Q1, 공고 2.6.6항)

- 찾은 곳: 8.3 규칙 대조 리뷰(rule-reviewer 에이전트)가 지적. 클로드가 코드와 빌드 산출물로 직접 확인함.
- 문제: 응시 화면의 `answer-choice`(라디오와 선택지 글을 감싼 `label`) 글이 「1) 하늘마루」처럼 자리 번호가 붙는다(`app/contests/[id]/attempt/attempt-form.tsx` 117~119줄 `{slot}) {choice}`). 내 답안의 `my-choice`에는 선택지 글만 나온다. 채점 프로그램이 넣은 선택지 글로 `answer-choice`를 찾으면, 정확히 같은 글 비교는 맞는 것이 없고, 숫자 선택지(예: 「2」)는 「2) 5」처럼 다른 자리의 선택지에도 걸릴 수 있다(추측: 채점 방식은 공개되지 않음).
- 클로드가 틀린 곳: E07에서 클로드가 표지를 `label`로 옮기며 「표지 요소의 글로 선택지를 찾을 수 있게」(`docs/DESIGN.md` 206줄)라고 했지만, 그 글에 번호를 남겨 두었다.
- 사용자 결정(2026-12-13 22:4x KST): 고침. 같은 리뷰의 Q3(두 번째 이탈부터 `hasFocus()` 필요)는 고치지 않음.

## 나. 고치기 전 (Bash, 2026-12-13 22:44 KST)

같은 판에서 `npm run build`(종료 코드 0) 뒤 빌드 산출물을 찾음.

```
$ git log -1 --oneline
395bb5f docs: 8.2 C2 결과와 8.3 보안·규칙 리뷰 지적별 판단 기록(Q1·Q3 판단 대기)
$ grep -rhoE '"data-testid":"answer-choice".{0,265}' .next/static
"data-testid":"answer-choice",className:"flex cursor-pointer items-center gap-2",children:[(0,b.jsx)("input",{type:"radio",name:`q-${a.position}`,value:e,checked:l[a.position]===e,onChange:()=>m(b=>({...b,[a.position]:e})),disabled:t}),(0,b.jsxs)("span",{children:[e,") ",c]})]},e)})})]},a.posi
$ git log -1 --oneline
395bb5f docs: 8.2 C2 결과와 8.3 보안·규칙 리뷰 지적별 판단 기록(Q1·Q3 판단 대기)
```

- 표지 `label`의 자식 `span`이 `[e,") ",c]`(자리 번호, 「) 」, 선택지 글)이다. 표지 요소의 글은 「1) 선택지」가 된다.
- 대조: 같은 빌드의 `.next/server`에서 `"data-testid":"my-choice",children:c.my_choice??"고르지 않음"`(선택지 글만).

## 다. 고친 뒤 (Bash, 2026-12-13 22:46 KST)

고친 커밋 `109119b`: 표지 `label` 안에는 라디오와 선택지 글만 두고, 자리 번호 「1)」은 `label` 옆의 형제 요소(`aria-hidden`)로 옮김. 커밋 전 점검: 비밀 값 0건, `npm run lint` 종료 코드 0, `npm run build` 종료 코드 0, 표지 40개 그대로. 그 빌드의 산출물을 같은 명령으로 다시 찾음.

```
$ git log -1 --oneline
109119b 고침: answer-choice 글을 선택지 글과 똑같게, 자리 번호는 label 밖으로(E11, 고치기 전 a29c98b)
$ grep -rhoE '"data-testid":"answer-choice".{0,270}' .next/static
"data-testid":"answer-choice",className:"flex cursor-pointer items-center gap-2",children:[(0,b.jsx)("input",{type:"radio",name:`q-${a.position}`,value:e,checked:l[a.position]===e,onChange:()=>m(b=>({...b,[a.position]:e})),disabled:t}),(0,b.jsx)("span",{children:c})]})]},e)})})]},a.position))}),(0,
```

- 표지 `label`의 자식은 라디오와 `span`(`children:c`, 선택지 글만). 번호는 바로 앞 형제 `("span",{"aria-hidden":"true",…,children:[e,")"]})`에 있음(같은 명령을 앞 120자까지 넓혀 확인).
- 한계: 배포 화면에서 표지 글을 읽지 못했다. Playwright 응시자1 탭(22:45:30 KST, 배포 `a29c98b`로 아직 고치기 전)으로 응시 화면을 열었으나, 제출을 마친 응시라 `/my`로 넘어가 `attempt-question` 0개. 진행 중인 대회의 내지 않은 응시가 있어야 화면으로 확인할 수 있다.
