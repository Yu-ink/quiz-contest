-- db/schema.sql: 현재 DB 정의(qz_ 표, 제약, 색인, RLS, 권한, 정책, 함수, 트리거)
-- 내보낸 때: 2026-12-12, 마이그레이션 20261212125945_qz_tables_rls 적용 뒤
-- 내보낸 방법: 이 PC에 pg_dump가 없어 Supabase MCP execute_sql로 카탈로그를 조회(SELECT만)하고
--   pg_get_constraintdef, pg_get_indexdef, pg_policies, pg_get_functiondef, pg_get_triggerdef 결과를 그대로 옮김.
--   권한 줄은 information_schema.role_table_grants와 pg_proc.proacl의 조회 결과로 적음.
-- 만드는 원본은 supabase/migrations/ 의 파일이다.

-- ============================================================
-- 표와 제약
-- ============================================================

create table public.qz_profiles (
  user_id uuid not null,
  display_name text not null,
  role text not null,
  created_at timestamp with time zone not null default now(),
  constraint qz_profiles_pkey PRIMARY KEY (user_id),
  constraint qz_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
  constraint qz_profiles_display_name_check CHECK (((char_length(btrim(display_name)) >= 1) AND (char_length(btrim(display_name)) <= 40))),
  constraint qz_profiles_role_check CHECK ((role = ANY (ARRAY['setter'::text, 'player'::text])))
);

create table public.qz_contests (
  id uuid not null default gen_random_uuid(),
  setter_id uuid not null,
  title text not null,
  starts_at timestamp with time zone not null,
  ends_at timestamp with time zone not null,
  created_at timestamp with time zone not null default now(),
  constraint qz_contests_pkey PRIMARY KEY (id),
  constraint qz_contests_setter_id_fkey FOREIGN KEY (setter_id) REFERENCES qz_profiles(user_id),
  constraint qz_contests_length CHECK ((((ends_at - starts_at) >= '00:06:00'::interval) AND ((ends_at - starts_at) <= '24:00:00'::interval))),
  constraint qz_contests_title_check CHECK (((char_length(btrim(title)) >= 1) AND (char_length(btrim(title)) <= 100)))
);

create table public.qz_contest_sources (
  contest_id uuid not null,
  source_text text not null,
  updated_at timestamp with time zone not null default now(),
  constraint qz_contest_sources_pkey PRIMARY KEY (contest_id),
  constraint qz_contest_sources_contest_id_fkey FOREIGN KEY (contest_id) REFERENCES qz_contests(id) ON DELETE CASCADE
);

create table public.qz_questions (
  id uuid not null default gen_random_uuid(),
  contest_id uuid not null,
  body text not null,
  choices text[] not null,
  correct_choice smallint not null,
  approved boolean not null default false,
  criterion text not null default ''::text,
  evidence text not null default ''::text,
  evidence_source text not null default ''::text,
  origin text not null,
  created_at timestamp with time zone not null default now(),
  constraint qz_questions_pkey PRIMARY KEY (id),
  constraint qz_questions_contest_id_fkey FOREIGN KEY (contest_id) REFERENCES qz_contests(id) ON DELETE CASCADE,
  constraint qz_questions_choices_4 CHECK (((array_ndims(choices) = 1) AND (array_length(choices, 1) = 4) AND (array_position(choices, NULL::text) IS NULL))),
  constraint qz_questions_correct_choice_check CHECK (((correct_choice >= 1) AND (correct_choice <= 4))),
  constraint qz_questions_origin_check CHECK ((origin = ANY (ARRAY['manual'::text, 'ai'::text])))
);

create table public.qz_attempts (
  id uuid not null default gen_random_uuid(),
  contest_id uuid not null,
  player_id uuid not null,
  started_at timestamp with time zone not null default now(),
  submitted_at timestamp with time zone,
  score smallint,
  is_late boolean,
  leave_count integer not null default 0,
  constraint qz_attempts_pkey PRIMARY KEY (id),
  constraint qz_attempts_once UNIQUE (contest_id, player_id),
  constraint qz_attempts_contest_id_fkey FOREIGN KEY (contest_id) REFERENCES qz_contests(id),
  constraint qz_attempts_player_id_fkey FOREIGN KEY (player_id) REFERENCES qz_profiles(user_id),
  constraint qz_attempts_late_zero CHECK (((is_late IS DISTINCT FROM true) OR (score = 0))),
  constraint qz_attempts_leave_count_check CHECK ((leave_count >= 0)),
  constraint qz_attempts_score_check CHECK ((score >= 0)),
  constraint qz_attempts_submit_after_start CHECK (((submitted_at IS NULL) OR (submitted_at >= started_at))),
  constraint qz_attempts_submit_together CHECK ((((submitted_at IS NULL) AND (score IS NULL) AND (is_late IS NULL)) OR ((submitted_at IS NOT NULL) AND (score IS NOT NULL) AND (is_late IS NOT NULL))))
);

create table public.qz_attempt_items (
  attempt_id uuid not null,
  question_id uuid not null,
  "position" smallint not null,
  choice_order smallint[] not null,
  constraint qz_attempt_items_pkey PRIMARY KEY (attempt_id, question_id),
  constraint qz_attempt_items_position UNIQUE (attempt_id, "position"),
  constraint qz_attempt_items_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES qz_attempts(id) ON DELETE CASCADE,
  constraint qz_attempt_items_question_id_fkey FOREIGN KEY (question_id) REFERENCES qz_questions(id),
  constraint qz_attempt_items_perm CHECK (((array_ndims(choice_order) = 1) AND (array_length(choice_order, 1) = 4) AND (choice_order @> ARRAY[(1)::smallint, (2)::smallint, (3)::smallint, (4)::smallint]))),
  constraint qz_attempt_items_position_check CHECK (("position" >= 1))
);

create table public.qz_responses (
  attempt_id uuid not null,
  question_id uuid not null,
  choice smallint,
  constraint qz_responses_pkey PRIMARY KEY (attempt_id, question_id),
  constraint qz_responses_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES qz_attempts(id) ON DELETE CASCADE,
  constraint qz_responses_item_fk FOREIGN KEY (attempt_id, question_id) REFERENCES qz_attempt_items(attempt_id, question_id) ON DELETE CASCADE,
  constraint qz_responses_question_id_fkey FOREIGN KEY (question_id) REFERENCES qz_questions(id),
  constraint qz_responses_choice_check CHECK (((choice >= 1) AND (choice <= 4)))
);

-- ============================================================
-- 색인
-- ============================================================

CREATE INDEX qz_contests_setter_idx ON public.qz_contests USING btree (setter_id);
CREATE INDEX qz_questions_contest_idx ON public.qz_questions USING btree (contest_id);
CREATE INDEX qz_attempts_player_idx ON public.qz_attempts USING btree (player_id);
CREATE INDEX qz_attempt_items_question_idx ON public.qz_attempt_items USING btree (question_id);
CREATE INDEX qz_responses_question_idx ON public.qz_responses USING btree (question_id);

-- ============================================================
-- RLS
-- ============================================================

alter table public.qz_profiles enable row level security;
alter table public.qz_contests enable row level security;
alter table public.qz_contest_sources enable row level security;
alter table public.qz_questions enable row level security;
alter table public.qz_attempts enable row level security;
alter table public.qz_attempt_items enable row level security;
alter table public.qz_responses enable row level security;

-- ============================================================
-- 표 권한: anon·authenticated에 남은 권한은 아래 SELECT뿐이다(나머지는 revoke all)
-- ============================================================

revoke all on public.qz_profiles, public.qz_contests, public.qz_contest_sources, public.qz_questions,
              public.qz_attempts, public.qz_attempt_items, public.qz_responses
  from public, anon, authenticated;
grant SELECT on public.qz_attempt_items to authenticated;
grant SELECT on public.qz_attempts to authenticated;
grant SELECT on public.qz_contest_sources to authenticated;
grant SELECT on public.qz_contests to anon;
grant SELECT on public.qz_contests to authenticated;
grant SELECT on public.qz_profiles to authenticated;
grant SELECT on public.qz_questions to authenticated;
grant SELECT on public.qz_responses to authenticated;

-- ============================================================
-- 정책 (SELECT만. INSERT·UPDATE·DELETE 정책은 없다)
-- ============================================================

create policy qz_attempt_items_select_player on public.qz_attempt_items
  as permissive for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM qz_attempts a
  WHERE ((a.id = qz_attempt_items.attempt_id) AND (a.player_id = ( SELECT auth.uid() AS uid))))));

create policy qz_attempts_select_player_or_setter on public.qz_attempts
  as permissive for select to authenticated
  using (((player_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1
   FROM qz_contests c
  WHERE ((c.id = qz_attempts.contest_id) AND (c.setter_id = ( SELECT auth.uid() AS uid)))))));

create policy qz_contest_sources_select_setter on public.qz_contest_sources
  as permissive for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM qz_contests c
  WHERE ((c.id = qz_contest_sources.contest_id) AND (c.setter_id = ( SELECT auth.uid() AS uid))))));

create policy qz_contests_select_all on public.qz_contests
  as permissive for select to anon, authenticated
  using (true);

create policy qz_profiles_select_own on public.qz_profiles
  as permissive for select to authenticated
  using ((user_id = ( SELECT auth.uid() AS uid)));

create policy qz_questions_select_setter on public.qz_questions
  as permissive for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM qz_contests c
  WHERE ((c.id = qz_questions.contest_id) AND (c.setter_id = ( SELECT auth.uid() AS uid))))));

create policy qz_responses_select_player on public.qz_responses
  as permissive for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM qz_attempts a
  WHERE ((a.id = qz_responses.attempt_id) AND (a.player_id = ( SELECT auth.uid() AS uid))))));

-- ============================================================
-- 함수와 트리거
-- ============================================================

CREATE OR REPLACE FUNCTION public.qz_profiles_lock_role()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.role is distinct from old.role then
    raise exception '막힘: 역할은 처음 정한 뒤 바꿀 수 없습니다';
  end if;
  if new.user_id is distinct from old.user_id then
    raise exception '막힘: 사용자 번호는 바꿀 수 없습니다';
  end if;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.qz_set_profile(p_display_name text, p_role text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid  uuid := auth.uid();
  v_name text := btrim(coalesce(p_display_name, ''));
begin
  if v_uid is null then
    raise exception '막힘: 로그인이 필요합니다';
  end if;
  if p_role is null or p_role not in ('setter', 'player') then
    raise exception '막힘: 역할은 setter 또는 player입니다';
  end if;
  if char_length(v_name) not between 1 and 40 then
    raise exception '막힘: 이름은 1~40자입니다';
  end if;

  insert into public.qz_profiles (user_id, display_name, role)
  values (v_uid, v_name, p_role)
  on conflict (user_id) do nothing;

  if not found then
    raise exception '막힘: 이미 역할을 정했습니다. 역할은 바꿀 수 없습니다';
  end if;
end;
$function$
;

CREATE TRIGGER qz_profiles_lock_role BEFORE UPDATE ON public.qz_profiles FOR EACH ROW EXECUTE FUNCTION qz_profiles_lock_role();

-- 함수 실행 권한(조회 결과 pg_proc.proacl)
-- execute: qz_profiles_lock_role {postgres=X/postgres,service_role=X/postgres}
-- execute: qz_set_profile {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
revoke all on function public.qz_profiles_lock_role() from public, anon, authenticated;
revoke all on function public.qz_set_profile(text, text) from public, anon;
grant execute on function public.qz_set_profile(text, text) to authenticated;
