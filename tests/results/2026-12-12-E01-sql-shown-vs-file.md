# E01: 「SQL 전문」으로 보여 준 SQL과 마이그레이션 파일 대조 (고치기 전)

- `tests/results/2026-12-12-E01-shown.sql`: 대화에서 「SQL 전문」으로 보여 준 글을 그대로 옮긴 파일
- 아래는 명령과 출력 원문이다(Bash 도구, 고치지 않음).

```
$ git log -1 --oneline
0fb965d 고치기 전: 「SQL 전문」으로 보여 준 SQL과 마이그레이션 파일의 주석·줄바꿈이 다름
$ git status --short
?? tests/
$ diff -u supabase/migrations/qz_tables_rls.sql tests/results/2026-12-12-E01-shown.sql
--- supabase/migrations/qz_tables_rls.sql	2026-12-12 21:55:16.852593400 +0900
+++ tests/results/2026-12-12-E01-shown.sql	2026-12-12 21:58:39.027917500 +0900
@@ -2,10 +2,7 @@
 -- 근거: 공고 2장·2.7.3항(커밋 a94040f), 설계 3.1~3.4절
 -- 쓰기는 이 파일에서 만드는 qz_set_profile과 2.3단계의 규칙 함수로만 한다.
 
--- ============================================================
 -- 1. 표 (공고 2.7.3항의 표·열 이름 그대로, 더한 것은 ✚)
--- ============================================================
-
 create table public.qz_profiles (
   user_id      uuid primary key references auth.users(id) on delete cascade,
   display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
@@ -59,7 +56,6 @@
   is_late      boolean,                                                  -- ✚
   leave_count  integer not null default 0 check (leave_count >= 0),     -- ✚
   constraint qz_attempts_once unique (contest_id, player_id),           -- 한 대회에 한 번만(공고 2.2절 4번)
-  -- 제출 전에는 셋 다 비고, 제출 뒤에는 셋 다 채워진다
   constraint qz_attempts_submit_together check (
     (submitted_at is null and score is null and is_late is null)
     or (submitted_at is not null and score is not null and is_late is not null)
@@ -77,7 +73,6 @@
   choice_order smallint[] not null,
   primary key (attempt_id, question_id),
   constraint qz_attempt_items_position unique (attempt_id, position),
-  -- 1~4를 한 번씩 담은 순열
   constraint qz_attempt_items_perm check (
     array_ndims(choice_order) = 1 and array_length(choice_order, 1) = 4
     and choice_order @> array[1, 2, 3, 4]::smallint[]
@@ -90,17 +85,12 @@
   question_id uuid not null references public.qz_questions(id),
   choice      smallint check (choice between 1 and 4),
   primary key (attempt_id, question_id),
-  -- 그 응시에 실제로 나온 문항에만 답할 수 있다
   constraint qz_responses_item_fk foreign key (attempt_id, question_id)
     references public.qz_attempt_items (attempt_id, question_id) on delete cascade
 );
 create index qz_responses_question_idx on public.qz_responses (question_id);
 
--- ============================================================
 -- 2. RLS 켜기와 권한 회수 (설계 3.3절)
---    Supabase가 public 표에 기본으로 주는 anon·authenticated 권한을 모두 거두고 SELECT만 다시 준다.
--- ============================================================
-
 alter table public.qz_profiles        enable row level security;
 alter table public.qz_contests        enable row level security;
 alter table public.qz_contest_sources enable row level security;
@@ -118,17 +108,12 @@
                 public.qz_attempts, public.qz_attempt_items, public.qz_responses
   to authenticated;
 
--- ============================================================
 -- 3. SELECT 정책 (INSERT·UPDATE·DELETE 정책은 두지 않는다)
--- ============================================================
-
 create policy qz_profiles_select_own on public.qz_profiles
-  for select to authenticated
-  using (user_id = (select auth.uid()));
+  for select to authenticated using (user_id = (select auth.uid()));
 
 create policy qz_contests_select_all on public.qz_contests
-  for select to anon, authenticated
-  using (true);
+  for select to anon, authenticated using (true);
 
 create policy qz_contest_sources_select_setter on public.qz_contest_sources
   for select to authenticated
@@ -156,17 +141,9 @@
   using (exists (select 1 from public.qz_attempts a
                  where a.id = attempt_id and a.player_id = (select auth.uid())));
 
--- ============================================================
--- 4. 역할 고정 (공고 2.1절, 2.3절 5번)
---    겹 1: anon·authenticated에 UPDATE·DELETE 권한이 없다(위 2).
---    겹 2: 트리거가 누가 고치든(규칙 함수, SQL 편집기 포함) role과 user_id의 변경을 거절한다.
---    겹 3: qz_set_profile은 프로필이 없을 때만 만든다.
--- ============================================================
-
+-- 4. 역할 고정 (공고 2.1절, 2.3절 5번): 권한 없음 + 트리거 + 한 번만 만드는 함수
 create function public.qz_profiles_lock_role()
-returns trigger
-language plpgsql
-set search_path = public, pg_temp
+returns trigger language plpgsql set search_path = public, pg_temp
 as $$
 begin
   if new.role is distinct from old.role then
@@ -186,10 +163,7 @@
 revoke all on function public.qz_profiles_lock_role() from public, anon, authenticated;
 
 create function public.qz_set_profile(p_display_name text, p_role text)
-returns void
-language plpgsql
-security definer
-set search_path = public, pg_temp
+returns void language plpgsql security definer set search_path = public, pg_temp
 as $$
 declare
   v_uid  uuid := auth.uid();
(diff exit 1)
$ (주석·공백을 빼고 비교)
주석·공백 빼면 같음
```

## 고친 뒤

```
$ git log -1 --oneline
a2231e6 fix: 마이그레이션 파일을 대화에서 보여 준 SQL과 같게 맞춤(고치기 전 0fb965d)
$ diff -u supabase/migrations/qz_tables_rls.sql tests/results/2026-12-12-E01-shown.sql
(diff exit 0)
```
