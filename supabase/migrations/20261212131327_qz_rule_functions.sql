-- 2단계(계획 2.3) 초안: 규칙 함수. 아직 적용하지 않음.
-- 근거: 공고 2장(커밋 a94040f), 설계 3.4절, 계획 2.3
-- 공통: SECURITY DEFINER, search_path 고정, 첫머리에서 auth.uid()를 확인, 시각은 모두 now().
--       규칙을 어기면 '막힘: …'으로 끝낸다. EXECUTE는 public·anon에서 거두고 필요한 역할에만 준다.

-- ============================================================
-- 0. 도우미: 내 대회를 시작 전에 잠그고 가져온다(직접 실행 불가)
-- ============================================================

create function public.qz_own_contest_before_start(p_contest_id uuid)
returns public.qz_contests
language plpgsql
set search_path = public, pg_temp
as $$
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
$$;

-- ============================================================
-- 1. 출제자: 대회
-- ============================================================

create function public.qz_create_contest(p_title text, p_starts_at timestamptz, p_ends_at timestamptz)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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
$$;

create function public.qz_update_contest(p_contest_id uuid, p_title text, p_starts_at timestamptz, p_ends_at timestamptz)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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
$$;

-- ============================================================
-- 2. 출제자: 자료와 문항
-- ============================================================

create function public.qz_save_source(p_contest_id uuid, p_source_text text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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
$$;

create function public.qz_save_question(
  p_contest_id uuid, p_question_id uuid, p_body text, p_choices text[], p_correct_choice integer,
  p_criterion text, p_evidence text, p_evidence_source text, p_origin text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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
$$;

create function public.qz_delete_question(p_question_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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
$$;

create function public.qz_approve_question(p_question_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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
$$;

create function public.qz_unapprove_question(p_question_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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
$$;

-- ============================================================
-- 3. 응시자: 응시
-- ============================================================

create function public.qz_start_attempt(p_contest_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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
$$;

create function public.qz_get_attempt(p_contest_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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
$$;

-- p_answers: {"보이는 문항 번호": 보이는 선택지 자리 1~4 또는 null}. 예: {"1": 3, "2": null}
create function public.qz_submit_attempt(p_attempt_id uuid, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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
$$;

create function public.qz_record_leave(p_attempt_id uuid)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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
$$;

-- ============================================================
-- 4. 응시자: 내 답안
-- ============================================================

create function public.qz_get_my_answers(p_contest_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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
$$;

-- ============================================================
-- 5. 순위표(외부인 포함)와 출제자의 응시 목록
-- ============================================================

create function public.qz_get_leaderboard(p_contest_id uuid)
returns table (rank bigint, display_name text, score smallint, elapsed integer)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select rank() over (order by s.score desc, s.elapsed asc), s.display_name, s.score, s.elapsed
    from (select p.display_name, a.score,
                 floor(extract(epoch from a.submitted_at - a.started_at))::int as elapsed
            from public.qz_attempts a
            join public.qz_profiles p on p.user_id = a.player_id
           where a.contest_id = p_contest_id
             and a.submitted_at is not null
             and a.is_late = false) as s
   order by 1, s.display_name;
$$;

create function public.qz_get_attempt_list(p_contest_id uuid)
returns table (display_name text, started_at timestamptz, submitted_at timestamptz,
               is_late boolean, score smallint, leave_count integer)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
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
$$;

-- ============================================================
-- 6. 실행 권한
-- ============================================================

revoke all on function public.qz_own_contest_before_start(uuid) from public, anon, authenticated;

revoke all on function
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
