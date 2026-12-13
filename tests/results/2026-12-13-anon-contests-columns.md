# 외부인 qz_contests 열 단위 SELECT (보안 리뷰 S4, 보고서 캡처 ②③)

- 마이그레이션: `supabase/migrations/20261213082017_qz_anon_contests_columns.sql`. Supabase MCP `apply_migration`(이름 `qz_anon_contests_columns`), 사용자 승인 뒤 2026-12-13 17:20 KST 무렵.
- 앱 준비: `lib/contest.ts`가 외부인에게는 `setter_id`를 묻지 않게 먼저 고쳐 배포(`5598004`).
- 캡처 ②③은 사용자가 이 세션(「AI 초안 브라우저 확인」)의 도구 결과 화면을 찍음.

## 적용 전 확인 (MCP execute_sql, git `3c94cd0`)

```
권한·정책: [{"kind":"rls enabled","who":"-","what":"true","detail":"qz_contests"},
 {"kind":"rls policy","who":"anon,authenticated","what":"SELECT","detail":"qz_contests_select_all using (true)"},
 {"kind":"table grant","who":"anon","what":"SELECT","detail":"(표 전체)"},
 {"kind":"table grant","who":"authenticated","what":"SELECT","detail":"(표 전체)"}]
열 목록: id(uuid) 허용, setter_id(uuid) 뺌, title(text) 허용, starts_at 허용, ends_at 허용, created_at 허용
```

- 외부인이 지나가는 코드 grep: `qz_contests`를 읽는 곳은 `app/page.tsx:14-15`(`id, title, starts_at, ends_at`, 정렬 `starts_at`)와 `lib/contest.ts:17`(외부인은 `id, title, starts_at, ends_at`, 거름 `id`)뿐. `select("*")`나 빈 `select()`는 없음.

## 적용 뒤 (MCP execute_sql)

```
[{"kind":"column grant","who":"anon","what":"SELECT","detail":"created_at"},
 {"kind":"column grant","who":"anon","what":"SELECT","detail":"ends_at"},
 {"kind":"column grant","who":"anon","what":"SELECT","detail":"id"},
 {"kind":"column grant","who":"anon","what":"SELECT","detail":"starts_at"},
 {"kind":"column grant","who":"anon","what":"SELECT","detail":"title"},
 {"kind":"rls enabled","who":"-","what":"true","detail":"qz_contests"},
 {"kind":"rls policy","who":"anon,authenticated","what":"SELECT","detail":"qz_contests_select_all using (true)"},
 {"kind":"table grant","who":"authenticated","what":"SELECT","detail":"(표 전체)"}]
list_migrations: … {"version":"20261213082017","name":"qz_anon_contests_columns"}
```

## 외부인 REST 요청 (클로드, 앱 안 브라우저, publishable 키만, 17:20:31 KST)

| 요청 | 상태 | 응답 앞부분 |
|---|---|---|
| `select=setter_id` | 401 | `{"code":"42501", … "hint":"Grant the required privileges …` |
| `select=*` | 401 | `42501` |
| `select=id&setter_id=not.is.null`(거르기로 엿보기) | 401 | `42501` |
| `select=id,title,starts_at,ends_at,created_at` | 200 | `[{"id":"9d5b3c8e-…","title":"순위 시험 대회 C",…` |

## 로그인한 사용자 (MCP, 되돌리는 DO 블록, 출제자1 흉내)

```
ERROR: P0001: 확인(되돌림): authenticated로 setter_id = 출제자1인 대회 5개 읽힘
```

## 배포 앱 외부인 화면 (클로드, 쿠키 없이 요청, 17:20:44 KST, build-sha `3c94cd0`)

| 화면 | 상태 | 결과 |
|---|---|---|
| `/` | 200 | 「대회 목록」, `contest-link` 5개 |
| `/contests/9d5b3c8e-…`(대회 C) | 200 | 제목, `leaderboard-link` 있음 |
| `/contests/9d5b3c8e-…/leaderboard` | 200 | `1 응시자1 5 0`, `1 응시자2 5 0`, `3 응시자3 3 0` |
| `/contests/fe7559b9-…`(배포 시험 대회) | 200 | 제목, `leaderboard-link` 있음 |

- 확인하지 못한 것: 로그인한 출제자의 화면(출제자 부분이 보이는지)은 클로드가 로그인할 수 없어 브라우저로 확인하지 않음. DB 쪽은 위 되돌리는 블록으로 authenticated가 `setter_id`를 읽음을 확인.
