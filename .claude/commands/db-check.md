---
description: Supabase MCP로 qz_ 표의 RLS, 권한, 정책, 규칙 함수 설정을 조회해 설계 3.3~3.4절과 대조한다
argument-hint: (선택) 특정 표나 함수 이름
---

Supabase MCP의 SQL 실행 도구로 아래 조회를 **실제로 실행**하고, 결과 표를 그대로 보여 준 뒤 `docs/DESIGN.md` 3.3절(권한과 RLS)·3.4절(규칙 함수)과 대조해 줘. $ARGUMENTS 가 있으면 그 대상만 본다.

1. RLS가 켜져 있는지:
   `select tablename, rowsecurity from pg_tables where schemaname='public' and tablename like 'qz\_%' order by 1;`
2. `anon`·`authenticated`의 표 권한(SELECT 말고 다른 권한이 있으면 문제):
   `select table_name, grantee, privilege_type from information_schema.role_table_grants where table_schema='public' and table_name like 'qz\_%' and grantee in ('anon','authenticated') order by 1,2,3;`
3. 정책:
   `select tablename, policyname, cmd, roles, qual, with_check from pg_policies where schemaname='public' and tablename like 'qz\_%' order by 1,2;`
4. 규칙 함수의 보안 설정과 실행 권한:
   `select p.proname, p.prosecdef, p.proconfig, pg_get_function_identity_arguments(p.oid) as args, array(select grantee::regrole::text from aclexplode(p.proacl) where privilege_type='EXECUTE') as execute_to from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'qz\_%' order by 1;`

대조 결과는 항목마다 **설계와 같음 / 다름 / 설계에 없음**으로 표로 정리한다. 다른 곳이 있으면 고치기 전에 `evidence` 스킬의 절차를 따를지 사용자에게 묻는다. 이 대화 화면은 공고 3.3절 4번의 「Supabase MCP로 테이블과 그 접근 설정을 확인한 대화 화면」으로 쓸 수 있다.
