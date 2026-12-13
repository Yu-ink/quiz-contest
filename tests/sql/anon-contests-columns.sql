-- 외부인(anon)에게서 qz_contests.setter_id 읽기를 거둔다(4~6단계 보안 리뷰 S4, 설계 3.3절 「결정」).
-- Supabase MCP apply_migration 이름: qz_anon_contests_columns. 적용한 뒤 supabase/migrations/에 같은 내용으로 남긴다.
-- PostgreSQL은 표 단위 SELECT가 있으면 열 하나만 거둘 수 없다. 그래서 표 단위 SELECT를 거두고 setter_id를 뺀 열만 다시 준다.
-- RLS 정책 qz_contests_select_all(행: 모두)은 그대로 둔다. RLS는 행을 고르는 것이라 열을 감추지 못한다.
-- authenticated는 그대로 표 단위 SELECT(출제자 본인 확인에 setter_id를 씀).
revoke select on public.qz_contests from anon;
grant select (id, title, starts_at, ends_at, created_at) on public.qz_contests to anon;
