-- 2단계(계획 2.1~2.2): qz_ 표 7개, 제약, RLS, 권한 회수, SELECT 정책, 역할 고정
-- 근거: 공고 2장·2.7.3항(커밋 a94040f), 설계 3.1~3.4절
-- 쓰기는 이 파일에서 만드는 qz_set_profile과 2.3단계의 규칙 함수로만 한다.

-- ============================================================
-- 1. 표 (공고 2.7.3항의 표·열 이름 그대로, 더한 것은 ✚)
-- ============================================================

create table public.qz_profiles (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  role         text not null check (role in ('setter', 'player')),
  created_at   timestamptz not null default now()                       -- ✚
);

create table public.qz_contests (
  id         uuid primary key default gen_random_uuid(),
  setter_id  uuid not null references public.qz_profiles(user_id),
  title      text not null check (char_length(btrim(title)) between 1 and 100),
  starts_at  timestamptz not null,
  ends_at    timestamptz not null,
  created_at timestamptz not null default now(),                        -- ✚
  constraint qz_contests_length check (ends_at - starts_at between interval '6 minutes' and interval '24 hours')
);
create index qz_contests_setter_idx on public.qz_contests (setter_id);

-- ✚ 대회의 자료(공고 2.5절 4번). 외부인도 읽는 qz_contests와 나눠 출제자만 읽게 한다.
create table public.qz_contest_sources (
  contest_id  uuid primary key references public.qz_contests(id) on delete cascade,
  source_text text not null,
  updated_at  timestamptz not null default now()
);

create table public.qz_questions (
  id              uuid primary key default gen_random_uuid(),
  contest_id      uuid not null references public.qz_contests(id) on delete cascade,
  body            text not null,
  choices         text[] not null,
  correct_choice  smallint not null check (correct_choice between 1 and 4),
  approved        boolean not null default false,
  criterion       text not null default '',                             -- ✚ question-criterion
  evidence        text not null default '',                             -- ✚ question-evidence
  evidence_source text not null default '',                             -- ✚ question-evidence-source
  origin          text not null check (origin in ('manual', 'ai')),     -- ✚
  created_at      timestamptz not null default now(),                   -- ✚
  constraint qz_questions_choices_4 check (
    array_ndims(choices) = 1 and array_length(choices, 1) = 4 and array_position(choices, null) is null
  )
);
create index qz_questions_contest_idx on public.qz_questions (contest_id);

create table public.qz_attempts (
  id           uuid primary key default gen_random_uuid(),
  contest_id   uuid not null references public.qz_contests(id),
  player_id    uuid not null references public.qz_profiles(user_id),
  started_at   timestamptz not null default now(),
  submitted_at timestamptz,
  score        smallint check (score >= 0),
  is_late      boolean,                                                  -- ✚
  leave_count  integer not null default 0 check (leave_count >= 0),     -- ✚
  constraint qz_attempts_once unique (contest_id, player_id),           -- 한 대회에 한 번만(공고 2.2절 4번)
  -- 제출 전에는 셋 다 비고, 제출 뒤에는 셋 다 채워진다
  constraint qz_attempts_submit_together check (
    (submitted_at is null and score is null and is_late is null)
    or (submitted_at is not null and score is not null and is_late is not null)
  ),
  constraint qz_attempts_late_zero check (is_late is distinct from true or score = 0),  -- 지각은 0점
  constraint qz_attempts_submit_after_start check (submitted_at is null or submitted_at >= started_at)
);
create index qz_attempts_player_idx on public.qz_attempts (player_id);

-- ✚ 응시마다 섞은 문항 순서와 선택지 순서(공고 2.2절 7번)
create table public.qz_attempt_items (
  attempt_id   uuid not null references public.qz_attempts(id) on delete cascade,
  question_id  uuid not null references public.qz_questions(id),
  position     smallint not null check (position >= 1),
  choice_order smallint[] not null,
  primary key (attempt_id, question_id),
  constraint qz_attempt_items_position unique (attempt_id, position),
  -- 1~4를 한 번씩 담은 순열
  constraint qz_attempt_items_perm check (
    array_ndims(choice_order) = 1 and array_length(choice_order, 1) = 4
    and choice_order @> array[1, 2, 3, 4]::smallint[]
  )
);
create index qz_attempt_items_question_idx on public.qz_attempt_items (question_id);

create table public.qz_responses (
  attempt_id  uuid not null references public.qz_attempts(id) on delete cascade,
  question_id uuid not null references public.qz_questions(id),
  choice      smallint check (choice between 1 and 4),
  primary key (attempt_id, question_id),
  -- 그 응시에 실제로 나온 문항에만 답할 수 있다
  constraint qz_responses_item_fk foreign key (attempt_id, question_id)
    references public.qz_attempt_items (attempt_id, question_id) on delete cascade
);
create index qz_responses_question_idx on public.qz_responses (question_id);

-- ============================================================
-- 2. RLS 켜기와 권한 회수 (설계 3.3절)
--    Supabase가 public 표에 기본으로 주는 anon·authenticated 권한을 모두 거두고 SELECT만 다시 준다.
-- ============================================================

alter table public.qz_profiles        enable row level security;
alter table public.qz_contests        enable row level security;
alter table public.qz_contest_sources enable row level security;
alter table public.qz_questions       enable row level security;
alter table public.qz_attempts        enable row level security;
alter table public.qz_attempt_items   enable row level security;
alter table public.qz_responses       enable row level security;

revoke all on public.qz_profiles, public.qz_contests, public.qz_contest_sources, public.qz_questions,
              public.qz_attempts, public.qz_attempt_items, public.qz_responses
  from public, anon, authenticated;

grant select on public.qz_contests to anon, authenticated;
grant select on public.qz_profiles, public.qz_contest_sources, public.qz_questions,
                public.qz_attempts, public.qz_attempt_items, public.qz_responses
  to authenticated;

-- ============================================================
-- 3. SELECT 정책 (INSERT·UPDATE·DELETE 정책은 두지 않는다)
-- ============================================================

create policy qz_profiles_select_own on public.qz_profiles
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy qz_contests_select_all on public.qz_contests
  for select to anon, authenticated
  using (true);

create policy qz_contest_sources_select_setter on public.qz_contest_sources
  for select to authenticated
  using (exists (select 1 from public.qz_contests c
                 where c.id = contest_id and c.setter_id = (select auth.uid())));

create policy qz_questions_select_setter on public.qz_questions
  for select to authenticated
  using (exists (select 1 from public.qz_contests c
                 where c.id = contest_id and c.setter_id = (select auth.uid())));

create policy qz_attempts_select_player_or_setter on public.qz_attempts
  for select to authenticated
  using (player_id = (select auth.uid())
         or exists (select 1 from public.qz_contests c
                    where c.id = contest_id and c.setter_id = (select auth.uid())));

create policy qz_attempt_items_select_player on public.qz_attempt_items
  for select to authenticated
  using (exists (select 1 from public.qz_attempts a
                 where a.id = attempt_id and a.player_id = (select auth.uid())));

create policy qz_responses_select_player on public.qz_responses
  for select to authenticated
  using (exists (select 1 from public.qz_attempts a
                 where a.id = attempt_id and a.player_id = (select auth.uid())));

-- ============================================================
-- 4. 역할 고정 (공고 2.1절, 2.3절 5번)
--    겹 1: anon·authenticated에 UPDATE·DELETE 권한이 없다(위 2).
--    겹 2: 트리거가 누가 고치든(규칙 함수, SQL 편집기 포함) role과 user_id의 변경을 거절한다.
--    겹 3: qz_set_profile은 프로필이 없을 때만 만든다.
-- ============================================================

create function public.qz_profiles_lock_role()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.role is distinct from old.role then
    raise exception '막힘: 역할은 처음 정한 뒤 바꿀 수 없습니다';
  end if;
  if new.user_id is distinct from old.user_id then
    raise exception '막힘: 사용자 번호는 바꿀 수 없습니다';
  end if;
  return new;
end;
$$;

create trigger qz_profiles_lock_role
  before update on public.qz_profiles
  for each row execute function public.qz_profiles_lock_role();

revoke all on function public.qz_profiles_lock_role() from public, anon, authenticated;

create function public.qz_set_profile(p_display_name text, p_role text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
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
$$;

revoke all on function public.qz_set_profile(text, text) from public, anon;
grant execute on function public.qz_set_profile(text, text) to authenticated;
