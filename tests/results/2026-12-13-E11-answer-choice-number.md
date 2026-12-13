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
