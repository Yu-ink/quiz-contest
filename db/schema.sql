-- db/schema.sql: 현재 DB 정의(qz_ 표, 제약, 색인, RLS, 권한, 정책, 함수, 트리거)
-- 내보낸 때: 2026-12-12, 마이그레이션 20261212125945_qz_tables_rls, 20261212131327_qz_rule_functions 적용 뒤
-- 고친 때: 2026-12-13, 20261213082017_qz_anon_contests_columns 적용 뒤. 이 마이그레이션은 표 권한만 바꾸므로
--   표 권한 부분만 information_schema.role_table_grants·column_privileges를 다시 조회해 바꿈(나머지는 그대로).
-- 마감 전 대조: 2026-12-14, Supabase MCP로 카탈로그를 다시 조회해 이 파일과 대조함. 함수 17개 md5, 제약 35, 색인 5,
--   열 39, RLS 7, 정책 7, 표·열 권한, 함수 실행 권한, 트리거 1이 모두 같아 정의는 바꾸지 않음
--   (기록: tests/results/2026-12-14-schema-check.md).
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
-- 표 권한: anon·authenticated에 남은 권한은 아래 SELECT뿐이다(나머지는 revoke all, anon의 qz_contests는 열 단위)
-- ============================================================

revoke all on public.qz_profiles, public.qz_contests, public.qz_contest_sources, public.qz_questions,
              public.qz_attempts, public.qz_attempt_items, public.qz_responses
  from public, anon, authenticated;
grant SELECT on public.qz_attempt_items to authenticated;
grant SELECT on public.qz_attempts to authenticated;
grant SELECT on public.qz_contest_sources to authenticated;
-- anon은 qz_contests에서 setter_id를 뺀 열만 읽는다(설계 3.3절 「결정」).
grant SELECT (id, title, starts_at, ends_at, created_at) on public.qz_contests to anon;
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
-- 함수와 트리거 (pg_get_functiondef 결과, 함수 이름 순)
-- ============================================================

CREATE OR REPLACE FUNCTION public.qz_approve_question(p_question_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_q      public.qz_questions;
  v_source text;
begin
  if auth.uid() is null then
    raise exception '막힘: 로그인이 필요합니다';
  end if;
  select * into v_q from public.qz_questions where id = p_question_id;
  if not found then
    raise exception '막힘: 문항이 없습니다';
  end if;
  perform public.qz_own_contest_before_start(v_q.contest_id);
  select * into v_q from public.qz_questions where id = p_question_id for update;
  if v_q.approved then
    raise exception '막힘: 이미 승인한 문항입니다';
  end if;
  select source_text into v_source from public.qz_contest_sources where contest_id = v_q.contest_id;

  -- 승인 조건(공고 2.5절 3번)
  if concat_ws(' ', v_q.body, array_to_string(v_q.choices, ' ')) ~ '(가장|최초|최고|제일|최대|최소)'
     and btrim(v_q.criterion) = '' then
    raise exception '막힘: 최상급 표현이 있어 판단 기준을 적어야 합니다';
  end if;
  if btrim(v_q.evidence) = '' then
    raise exception '막힘: 근거 문장을 적어야 합니다';
  end if;
  if strpos(coalesce(v_source, ''), btrim(v_q.evidence)) = 0 then
    raise exception '막힘: 근거 문장이 대회의 자료에 없습니다';
  end if;
  if btrim(v_q.evidence_source) = '' then
    raise exception '막힘: 근거의 출처를 적어야 합니다';
  end if;
  if (select count(distinct btrim(c)) from unnest(v_q.choices) as c where btrim(c) <> '') <> 4 then
    raise exception '막힘: 선택지 4개는 비어 있지 않고 서로 달라야 합니다';
  end if;

  update public.qz_questions set approved = true where id = p_question_id;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.qz_create_contest(p_title text, p_starts_at timestamp with time zone, p_ends_at timestamp with time zone)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid   uuid := auth.uid();
  v_role  text;
  v_title text := btrim(coalesce(p_title, ''));
  v_id    uuid;
begin
  if v_uid is null then
    raise exception '막힘: 로그인이 필요합니다';
  end if;
  select role into v_role from public.qz_profiles where user_id = v_uid;
  if v_role is distinct from 'setter' then
    raise exception '막힘: 출제자만 대회를 열 수 있습니다';
  end if;
  if char_length(v_title) not between 1 and 100 then
    raise exception '막힘: 대회 이름은 1~100자입니다';
  end if;
  if p_starts_at is null or p_ends_at is null then
    raise exception '막힘: 시작 시각과 종료 시각을 넣어 주세요';
  end if;
  if p_starts_at <= now() then
    raise exception '막힘: 시작 시각은 지금 이후여야 합니다';
  end if;
  if p_ends_at - p_starts_at not between interval '6 minutes' and interval '24 hours' then
    raise exception '막힘: 대회 길이는 6분 이상 24시간 이하입니다';
  end if;

  insert into public.qz_contests (setter_id, title, starts_at, ends_at)
  values (v_uid, v_title, p_starts_at, p_ends_at)
  returning id into v_id;
  return v_id;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.qz_delete_question(p_question_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_contest_id uuid;
begin
  if auth.uid() is null then
    raise exception '막힘: 로그인이 필요합니다';
  end if;
  select contest_id into v_contest_id from public.qz_questions where id = p_question_id;
  if v_contest_id is null then
    raise exception '막힘: 문항이 없습니다';
  end if;
  perform public.qz_own_contest_before_start(v_contest_id);
  delete from public.qz_questions where id = p_question_id;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.qz_get_attempt(p_contest_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_a   public.qz_attempts;
begin
  if v_uid is null then
    raise exception '막힘: 로그인이 필요합니다';
  end if;
  select * into v_a from public.qz_attempts where contest_id = p_contest_id and player_id = v_uid;
  if not found then
    raise exception '막힘: 이 대회에 응시하지 않았습니다';
  end if;

  -- 정답(correct_choice)과 원래 선택지 번호는 넣지 않는다
  return jsonb_build_object(
    'attempt_id', v_a.id,
    'started_at', v_a.started_at,
    'server_now', now(),
    'limit_seconds', 300,
    'remaining_seconds', greatest(0, 300 - floor(extract(epoch from now() - v_a.started_at)))::int,
    'submitted', v_a.submitted_at is not null,
    'leave_count', v_a.leave_count,
    'questions', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'position', ai.position,
               'body', q.body,
               'choices', (select jsonb_agg(q.choices[o.n] order by o.i)
                             from unnest(ai.choice_order) with ordinality as o(n, i))
             ) order by ai.position), '[]'::jsonb)
        from public.qz_attempt_items ai
        join public.qz_questions q on q.id = ai.question_id
       where ai.attempt_id = v_a.id)
  );
end;
$function$
;

CREATE OR REPLACE FUNCTION public.qz_get_attempt_list(p_contest_id uuid)
 RETURNS TABLE(display_name text, started_at timestamp with time zone, submitted_at timestamp with time zone, is_late boolean, score smallint, leave_count integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
begin
  if auth.uid() is null then
    raise exception '막힘: 로그인이 필요합니다';
  end if;
  if not exists (select 1 from public.qz_contests c
                  where c.id = p_contest_id and c.setter_id = auth.uid()) then
    raise exception '막힘: 이 대회의 출제자만 볼 수 있습니다';
  end if;
  return query
    select p.display_name, a.started_at, a.submitted_at, a.is_late, a.score, a.leave_count
      from public.qz_attempts a
      join public.qz_profiles p on p.user_id = a.player_id
     where a.contest_id = p_contest_id
     order by a.started_at;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.qz_get_leaderboard(p_contest_id uuid)
 RETURNS TABLE(rank bigint, display_name text, score smallint, elapsed integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select rank() over (order by s.score desc, s.elapsed asc), s.display_name, s.score, s.elapsed
    from (select p.display_name, a.score,
                 floor(extract(epoch from a.submitted_at - a.started_at))::int as elapsed
            from public.qz_attempts a
            join public.qz_profiles p on p.user_id = a.player_id
           where a.contest_id = p_contest_id
             and a.submitted_at is not null
             and a.is_late = false) as s
   order by 1, s.display_name;
$function$
;

CREATE OR REPLACE FUNCTION public.qz_get_my_answers(p_contest_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid    uuid := auth.uid();
  v_a      public.qz_attempts;
  v_c      public.qz_contests;
  v_reveal boolean;
begin
  if v_uid is null then
    raise exception '막힘: 로그인이 필요합니다';
  end if;
  select * into v_a from public.qz_attempts where contest_id = p_contest_id and player_id = v_uid;
  if not found then
    raise exception '막힘: 이 대회에 응시하지 않았습니다';
  end if;
  if v_a.submitted_at is null then
    raise exception '막힘: 제출한 뒤에 볼 수 있습니다';
  end if;
  select * into v_c from public.qz_contests where id = p_contest_id;
  -- 정답 공개 시각 = 종료 시각 + 제한 시간 5분(공고 2.3절 1번)
  v_reveal := now() >= v_c.ends_at + interval '5 minutes';

  return jsonb_build_object(
    'score', v_a.score,
    'is_late', v_a.is_late,
    'elapsed_seconds', floor(extract(epoch from v_a.submitted_at - v_a.started_at))::int,
    'revealed', v_reveal,
    'reveal_at', v_c.ends_at + interval '5 minutes',
    'rows', (
      select coalesce(jsonb_agg(
               jsonb_build_object(
                 'position', ai.position,
                 'body', q.body,
                 'my_choice', case when r.choice is null then null else to_jsonb(q.choices[r.choice]) end)
               || case when v_reveal
                       then jsonb_build_object(
                              'correct_choice', q.choices[q.correct_choice],
                              'is_correct', coalesce(r.choice = q.correct_choice, false))
                       else '{}'::jsonb end
             order by ai.position), '[]'::jsonb)
        from public.qz_attempt_items ai
        join public.qz_questions q on q.id = ai.question_id
        left join public.qz_responses r on r.attempt_id = ai.attempt_id and r.question_id = ai.question_id
       where ai.attempt_id = v_a.id)
  );
end;
$function$
;

CREATE OR REPLACE FUNCTION public.qz_own_contest_before_start(p_contest_id uuid)
 RETURNS qz_contests
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_c   public.qz_contests;
begin
  if v_uid is null then
    raise exception '막힘: 로그인이 필요합니다';
  end if;
  select * into v_c from public.qz_contests where id = p_contest_id for update;
  if not found then
    raise exception '막힘: 대회가 없습니다';
  end if;
  if v_c.setter_id <> v_uid then
    raise exception '막힘: 이 대회의 출제자만 할 수 있습니다';
  end if;
  if now() >= v_c.starts_at then
    raise exception '막힘: 대회가 이미 시작되어 바꿀 수 없습니다';
  end if;
  return v_c;
end;
$function$
;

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

CREATE OR REPLACE FUNCTION public.qz_record_leave(p_attempt_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_n integer;
begin
  if auth.uid() is null then
    raise exception '막힘: 로그인이 필요합니다';
  end if;
  update public.qz_attempts
     set leave_count = leave_count + 1
   where id = p_attempt_id and player_id = auth.uid() and submitted_at is null
  returning leave_count into v_n;
  if v_n is null then
    raise exception '막힘: 내지 않은 내 응시에만 기록합니다';
  end if;
  return v_n;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.qz_save_question(p_contest_id uuid, p_question_id uuid, p_body text, p_choices text[], p_correct_choice integer, p_criterion text, p_evidence text, p_evidence_source text, p_origin text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_id uuid;
begin
  perform public.qz_own_contest_before_start(p_contest_id);
  if p_body is null or btrim(p_body) = '' then
    raise exception '막힘: 본문을 넣어 주세요';
  end if;
  if p_choices is null or array_ndims(p_choices) <> 1 or array_length(p_choices, 1) <> 4
     or array_position(p_choices, null) is not null then
    raise exception '막힘: 선택지는 4개입니다';
  end if;
  if p_correct_choice is null or p_correct_choice not between 1 and 4 then
    raise exception '막힘: 정답은 1~4 가운데 하나입니다';
  end if;
  if p_origin is null or p_origin not in ('manual', 'ai') then
    raise exception '막힘: origin은 manual 또는 ai입니다';
  end if;

  if p_question_id is null then
    -- 새 문항은 언제나 초안(공고 2.2절 2번)
    insert into public.qz_questions
      (contest_id, body, choices, correct_choice, approved, criterion, evidence, evidence_source, origin)
    values
      (p_contest_id, p_body, p_choices, p_correct_choice, false,
       coalesce(p_criterion, ''), coalesce(p_evidence, ''), coalesce(p_evidence_source, ''), p_origin)
    returning id into v_id;
  else
    -- 고치면 다시 초안(설계 3.4절)
    update public.qz_questions
       set body = p_body, choices = p_choices, correct_choice = p_correct_choice, approved = false,
           criterion = coalesce(p_criterion, ''), evidence = coalesce(p_evidence, ''),
           evidence_source = coalesce(p_evidence_source, ''), origin = p_origin
     where id = p_question_id and contest_id = p_contest_id
    returning id into v_id;
    if v_id is null then
      raise exception '막힘: 이 대회의 문항이 아닙니다';
    end if;
  end if;
  return v_id;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.qz_save_source(p_contest_id uuid, p_source_text text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  perform public.qz_own_contest_before_start(p_contest_id);
  if p_source_text is null then
    raise exception '막힘: 자료를 넣어 주세요';
  end if;

  insert into public.qz_contest_sources (contest_id, source_text, updated_at)
  values (p_contest_id, p_source_text, now())
  on conflict (contest_id) do update
    set source_text = excluded.source_text, updated_at = now();

  -- 자료가 바뀌어 근거 문장이 더는 자료에 없는 승인 문항은 초안으로 돌린다(공고 2.5절 3번)
  update public.qz_questions
     set approved = false
   where contest_id = p_contest_id
     and approved
     and (btrim(evidence) = '' or strpos(p_source_text, btrim(evidence)) = 0);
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

CREATE OR REPLACE FUNCTION public.qz_start_attempt(p_contest_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid  uuid := auth.uid();
  v_role text;
  v_c    public.qz_contests;
  v_n    integer;
  v_id   uuid;
begin
  if v_uid is null then
    raise exception '막힘: 로그인이 필요합니다';
  end if;
  select role into v_role from public.qz_profiles where user_id = v_uid;
  if v_role is distinct from 'player' then
    raise exception '막힘: 응시자만 응시할 수 있습니다';
  end if;
  select * into v_c from public.qz_contests where id = p_contest_id;
  if not found then
    raise exception '막힘: 대회가 없습니다';
  end if;
  if now() < v_c.starts_at then
    raise exception '막힘: 대회가 아직 시작되지 않았습니다';
  end if;
  if now() >= v_c.ends_at then
    raise exception '막힘: 대회가 끝났습니다';
  end if;
  select count(*) into v_n from public.qz_questions where contest_id = p_contest_id and approved;
  if v_n not between 5 and 20 then
    raise exception '막힘: 승인한 문항이 5~20개일 때만 응시할 수 있습니다';
  end if;

  insert into public.qz_attempts (contest_id, player_id, started_at)
  values (p_contest_id, v_uid, now())
  on conflict (contest_id, player_id) do nothing
  returning id into v_id;
  if v_id is null then
    raise exception '막힘: 이미 응시했습니다. 다시 응시할 수 없습니다';
  end if;

  -- 문항 순서와 선택지 순서를 이 응시만을 위해 섞어 저장(공고 2.2절 7번)
  insert into public.qz_attempt_items (attempt_id, question_id, position, choice_order)
  select v_id, s.id, row_number() over (order by s.r), s.ord
    from (select q.id, random() as r,
                 (select array_agg(x order by random())
                    from unnest(array[1, 2, 3, 4]::smallint[]) as x
                   where q.id is not null) as ord
            from public.qz_questions q
           where q.contest_id = p_contest_id and q.approved) as s;

  return v_id;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.qz_submit_attempt(p_attempt_id uuid, p_answers jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_uid     uuid := auth.uid();
  v_a       public.qz_attempts;
  v_key     text;
  v_val     jsonb;
  v_late    boolean;
  v_correct integer;
  v_score   integer;
begin
  if v_uid is null then
    raise exception '막힘: 로그인이 필요합니다';
  end if;
  select * into v_a from public.qz_attempts where id = p_attempt_id and player_id = v_uid for update;
  if not found then
    raise exception '막힘: 내 응시가 아닙니다';
  end if;
  if v_a.submitted_at is not null then
    raise exception '막힘: 이미 냈습니다. 제출한 답안은 고칠 수 없습니다';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then
    raise exception '막힘: 답안 형식이 맞지 않습니다';
  end if;
  for v_key, v_val in select key, value from jsonb_each(p_answers) loop
    if v_key !~ '^[1-9][0-9]{0,2}$'
       or not exists (select 1 from public.qz_attempt_items
                       where attempt_id = v_a.id and position = v_key::int) then
      raise exception '막힘: 이 응시에 없는 문항입니다';
    end if;
    if jsonb_typeof(v_val) <> 'null' and v_val::text !~ '^[1-4]$' then
      raise exception '막힘: 선택지는 1~4 가운데 하나입니다';
    end if;
  end loop;

  -- 보이는 자리 번호를 원래 선택지 번호로 바꿔 저장(고르지 않은 문항은 NULL)
  insert into public.qz_responses (attempt_id, question_id, choice)
  select ai.attempt_id, ai.question_id,
         case when jsonb_typeof(p_answers -> ai.position::text) = 'number'
              then ai.choice_order[(p_answers ->> ai.position::text)::int] end
    from public.qz_attempt_items ai
   where ai.attempt_id = v_a.id;

  -- 제한 시간 5분은 DB 시각으로 판정(공고 2.2절 5번). 종료 시각은 보지 않는다.
  v_late := now() - v_a.started_at > interval '300 seconds';
  select count(*) into v_correct
    from public.qz_responses r join public.qz_questions q on q.id = r.question_id
   where r.attempt_id = v_a.id and r.choice = q.correct_choice;
  v_score := case when v_late then 0 else v_correct end;

  update public.qz_attempts
     set submitted_at = now(), is_late = v_late, score = v_score
   where id = v_a.id;

  return jsonb_build_object(
    'score', v_score,
    'is_late', v_late,
    'elapsed_seconds', floor(extract(epoch from now() - v_a.started_at))::int);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.qz_unapprove_question(p_question_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_q public.qz_questions;
begin
  if auth.uid() is null then
    raise exception '막힘: 로그인이 필요합니다';
  end if;
  select * into v_q from public.qz_questions where id = p_question_id;
  if not found then
    raise exception '막힘: 문항이 없습니다';
  end if;
  perform public.qz_own_contest_before_start(v_q.contest_id);
  update public.qz_questions set approved = false where id = p_question_id and approved;
  if not found then
    raise exception '막힘: 승인한 문항이 아닙니다';
  end if;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.qz_update_contest(p_contest_id uuid, p_title text, p_starts_at timestamp with time zone, p_ends_at timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_title text := btrim(coalesce(p_title, ''));
begin
  perform public.qz_own_contest_before_start(p_contest_id);
  if char_length(v_title) not between 1 and 100 then
    raise exception '막힘: 대회 이름은 1~100자입니다';
  end if;
  if p_starts_at is null or p_ends_at is null then
    raise exception '막힘: 시작 시각과 종료 시각을 넣어 주세요';
  end if;
  if p_starts_at <= now() then
    raise exception '막힘: 시작 시각은 지금 이후여야 합니다';
  end if;
  if p_ends_at - p_starts_at not between interval '6 minutes' and interval '24 hours' then
    raise exception '막힘: 대회 길이는 6분 이상 24시간 이하입니다';
  end if;

  update public.qz_contests
     set title = v_title, starts_at = p_starts_at, ends_at = p_ends_at
   where id = p_contest_id;
end;
$function$
;

CREATE TRIGGER qz_profiles_lock_role BEFORE UPDATE ON public.qz_profiles FOR EACH ROW EXECUTE FUNCTION qz_profiles_lock_role();

-- ============================================================
-- 함수 실행 권한 (조회 결과 pg_proc.proacl)
-- ============================================================
-- execute: qz_approve_question {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
-- execute: qz_create_contest {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
-- execute: qz_delete_question {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
-- execute: qz_get_attempt {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
-- execute: qz_get_attempt_list {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
-- execute: qz_get_leaderboard {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres,anon=X/postgres}
-- execute: qz_get_my_answers {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
-- execute: qz_own_contest_before_start {postgres=X/postgres,service_role=X/postgres}
-- execute: qz_profiles_lock_role {postgres=X/postgres,service_role=X/postgres}
-- execute: qz_record_leave {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
-- execute: qz_save_question {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
-- execute: qz_save_source {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
-- execute: qz_set_profile {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
-- execute: qz_start_attempt {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
-- execute: qz_submit_attempt {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
-- execute: qz_unapprove_question {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}
-- execute: qz_update_contest {postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}

revoke all on function public.qz_profiles_lock_role() from public, anon, authenticated;
revoke all on function public.qz_own_contest_before_start(uuid) from public, anon, authenticated;

revoke all on function
  public.qz_set_profile(text, text),
  public.qz_create_contest(text, timestamptz, timestamptz),
  public.qz_update_contest(uuid, text, timestamptz, timestamptz),
  public.qz_save_source(uuid, text),
  public.qz_save_question(uuid, uuid, text, text[], integer, text, text, text, text),
  public.qz_delete_question(uuid),
  public.qz_approve_question(uuid),
  public.qz_unapprove_question(uuid),
  public.qz_start_attempt(uuid),
  public.qz_get_attempt(uuid),
  public.qz_submit_attempt(uuid, jsonb),
  public.qz_record_leave(uuid),
  public.qz_get_my_answers(uuid),
  public.qz_get_leaderboard(uuid),
  public.qz_get_attempt_list(uuid)
from public, anon;

grant execute on function
  public.qz_set_profile(text, text),
  public.qz_create_contest(text, timestamptz, timestamptz),
  public.qz_update_contest(uuid, text, timestamptz, timestamptz),
  public.qz_save_source(uuid, text),
  public.qz_save_question(uuid, uuid, text, text[], integer, text, text, text, text),
  public.qz_delete_question(uuid),
  public.qz_approve_question(uuid),
  public.qz_unapprove_question(uuid),
  public.qz_start_attempt(uuid),
  public.qz_get_attempt(uuid),
  public.qz_submit_attempt(uuid, jsonb),
  public.qz_record_leave(uuid),
  public.qz_get_my_answers(uuid),
  public.qz_get_leaderboard(uuid),
  public.qz_get_attempt_list(uuid)
to authenticated;

grant execute on function public.qz_get_leaderboard(uuid) to anon;
