---
name: testid-check
description: 공고 2.6.11항의 표지 점검 코드를 화면마다 실행해, 그 화면에 있어야 할 data-testid가 모두 있고 오타가 없는지 확인한다. 화면을 만들거나 고친 뒤, 그리고 배포 앱을 제출하기 전에 쓴다.
---

# 표지 점검 (공고 2.6.11항)

이 점검은 **표지가 있는지만** 본다. 통과해도 채점 통과를 뜻하지 않는다(공고 2.6.11항).

## 절차

1. 점검할 화면과 그 화면에 있어야 할 표지를 아래 표에서 고른다.
2. Playwright MCP로 그 화면을 연다. 로그인이 필요하면 **사용자가 Playwright 창에서 직접 비밀번호를 넣는다**. 클로드는 비밀번호를 입력하지 않는다.
3. `check.js`의 코드를 그 화면에서 실행한다(`browser_evaluate`). 사용자가 크롬 F12 콘솔에 붙여 넣어도 된다.
4. ① 줄을 아래 표의 「있어야 할 표지」와 비교한다. ② 줄에 나온 이름은 철자를 고친다(`question-unapprove`처럼 일부러 다른 이름을 붙인 것은 빼고).
5. 결과를 대화에 그대로 붙이고, 그 화면 아래 `build-sha`도 함께 적는다. 배포 앱이면 `build-sha`가 보이는 캡처가 고치기 전 상태의 증거가 된다(공고 3.3절 5번 나.).
6. 같은 표지가 한 화면에 겹쳐 있지 않은지도 본다: `document.querySelectorAll('[data-testid="result"]').length`

## 화면별로 있어야 할 표지

| 화면 | 상태 | 있어야 할 표지 |
|---|---|---|
| 첫 화면 `/` | 외부인 | `contest-link`(대회가 있으면), `build-sha`, `submitter` |
| 첫 화면 `/` | 출제자 | 위 + `contest-new`, `logout` |
| `/login` | 외부인 | `login-email`, `login-password`, `login-submit`, `login-github` |
| `/contests/new` | 출제자 | `contest-title`, `contest-starts`, `contest-ends`, `contest-save` |
| 대회 화면 | 그 대회 출제자, 시작 전 | `source-text`, `source-save`, `ai-draft`, `question-body`, `question-choice-1`~`4`, `question-correct`, `question-criterion`, `question-evidence`, `question-evidence-source`, `question-save`, 초안이 있으면 `question-approve`, `leaderboard-link` |
| 대회 화면 | 그 대회 출제자, 응시가 있음 | `leave-count`(응시마다) |
| 대회 화면 | 응시자, 응시 전·진행 중 | `start-attempt` |
| 대회 화면 | 응시자, 응시 중 | `start-attempt`이 **없어야** 함(이어 풀기 링크만) |
| 대회 화면 | 응시자, 제출 뒤 | `my-answers-link`, `leaderboard-link` |
| 응시 화면 | 응시자 | `attempt-question`(문항 수만큼), `answer-choice`(문항마다 4개, 그 문항 안에), `submit-answers` |
| 응시 화면 | 제출 뒤 | `result` |
| 내 답안 | 응시자 | `my-answers`, `my-score`, `my-answer-row`, `my-choice`, 정답 공개 뒤에만 `correct-choice` |
| 순위표 | 누구나 | `leaderboard-row`, `rank`, `name`, `score`, `elapsed` |
