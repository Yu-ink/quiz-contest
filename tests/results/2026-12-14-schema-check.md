# 마감 전 db/schema.sql 대조 (2026-12-14)

- 판: `a401d0b docs: 9.3 최종 보고서 PDF(report/2602488_보고서.pdf)`
- 방법: Supabase MCP `list_migrations`와 `execute_sql`(SELECT만)로 카탈로그를 조회했다(함수 `md5(pg_get_functiondef)`, `pg_get_constraintdef`, `pg_indexes`, `pg_policies`, `pg_get_triggerdef`, `relrowsecurity`, `role_table_grants`, `column_privileges`, `proacl`, `information_schema.columns`). 그 값을 대조 스크립트에 옮겨 `db/schema.sql`과 비교했다.
- 마이그레이션: 20261212125945_qz_tables_rls, 20261212131327_qz_rule_functions, 20261213082017_qz_anon_contests_columns (3개, 머리말과 같음)

대조 스크립트 출력 원문:

```
functions in file 17 md5 same 17 / 17
constraints db 35 file 35 missing [] extra []
non-constraint indexes db 5 file 5 same True
columns db 39 file 39 missing [] extra []
```

- 정책 7개, RLS 7개(force 없음), 표 권한(authenticated 7개 표 SELECT, anon은 qz_contests의 id·title·starts_at·ends_at·created_at SELECT), 함수 실행 권한 17줄, 트리거 1개는 조회 결과와 파일의 글을 눈으로 대조했다. 모두 같았다.
- 결론: 정의는 바꾸지 않았고, 머리말에 대조한 날만 더했다.
