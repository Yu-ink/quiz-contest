-- 순위 1·1·3 시험(시험 계획 R18, 공고 2.3절 4번). Supabase MCP execute_sql로 두 번에 나눠 실행한다.
-- 데이터는 되돌리지 않고 남긴다(배포 앱 순위표 화면으로도 보이게). 쓰기는 모두 규칙 함수로만 한다.
-- 실제 사람의 이름은 없다(채점용 계정 출제자1, 응시자1~3만 씀).
--
-- 생각: 한 트랜잭션 안에서는 now()가 바뀌지 않는다. 그래서 2부에서 세 응시자가 같은 트랜잭션 안에서
-- 시작하고 내면 started_at = submitted_at = 같은 now()가 되어 풀이 시간이 모두 0초가 된다.
-- 응시자1·2는 5문항을 모두 맞히고(5점, 0초), 응시자3은 3문항만 맞힌다(3점, 0초).
-- 기대 순위: 응시자1 1, 응시자2 1, 응시자3 3.

-- ============================================================
-- 1부: 대회 C 만들기(출제자1). 실행 1분 뒤 시작, 길이 7분. 승인 문항 5개.
-- ============================================================
do $$
declare
  v_setter uuid;
  v_c      uuid;
  v_q      uuid;
  t        record;
begin
  select user_id into v_setter from public.qz_profiles where display_name = '출제자1';
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_setter, 'role', 'authenticated')::text, true);

  v_c := public.qz_create_contest('순위 시험 대회 C', now() + interval '1 minute', now() + interval '8 minutes');
  perform public.qz_save_source(v_c,
    '별빛섬은 둘레가 42킬로미터인 섬이다. 별빛섬의 등대는 1908년에 세워졌다. '
    || '별빛섬에는 마을이 세 곳 있다. 별빛섬의 특산물은 감귤이다. '
    || '별빛섬과 육지를 잇는 배는 하루에 네 번 다닌다.');
  for t in
    select * from (values
      (1, '별빛섬의 둘레는?',            array['24킬로미터','42킬로미터','52킬로미터','62킬로미터'], 2, '별빛섬은 둘레가 42킬로미터인 섬이다.'),
      (2, '별빛섬의 등대가 세워진 해는?', array['1890년','1898년','1908년','1918년'],               3, '별빛섬의 등대는 1908년에 세워졌다.'),
      (3, '별빛섬에 있는 마을의 수는?',   array['두 곳','세 곳','네 곳','다섯 곳'],                 2, '별빛섬에는 마을이 세 곳 있다.'),
      (4, '별빛섬의 특산물은?',           array['사과','배','감귤','포도'],                         3, '별빛섬의 특산물은 감귤이다.'),
      (5, '별빛섬과 육지를 잇는 배는 하루에 몇 번 다니나?', array['두 번','세 번','네 번','다섯 번'], 3, '별빛섬과 육지를 잇는 배는 하루에 네 번 다닌다.')
    ) as x(n, body, choices, correct, evidence)
    order by n
  loop
    v_q := public.qz_save_question(v_c, null, t.body, t.choices, t.correct, '', t.evidence, '대회의 자료', 'manual');
    perform public.qz_approve_question(v_q);
  end loop;
end $$;

select id, title, starts_at at time zone 'Asia/Seoul' as starts_kst, ends_at at time zone 'Asia/Seoul' as ends_kst,
       (select count(*) from public.qz_questions q where q.contest_id = c.id and q.approved) as approved
  from public.qz_contests c where title = '순위 시험 대회 C';

-- ============================================================
-- 2부: 시작 시각이 지난 뒤 실행. 응시자1·2·3이 같은 트랜잭션에서 시작하고 냄.
-- 맞힐 답(보이는 자리 번호)은 postgres로 qz_attempt_items와 qz_questions를 읽어 계산하고,
-- 시작과 제출은 그 응시자를 흉내 내어(role authenticated + request.jwt.claims) 규칙 함수로 부른다.
-- ============================================================
do $$
declare
  v_c       uuid;
  v_player  record;
  v_uid     uuid;
  v_attempt uuid;
  v_answers jsonb;
begin
  select id into v_c from public.qz_contests where title = '순위 시험 대회 C';

  for v_player in
    select * from (values ('응시자1', 5), ('응시자2', 5), ('응시자3', 3)) as x(name, correct_count)
  loop
    -- 앞 응시자를 흉내 낸 채로 qz_profiles를 읽으면 RLS(본인 행만) 때문에 NULL이 된다(증거 E08). 먼저 되돌린다.
    perform set_config('role', 'none', true);
    select user_id into v_uid from public.qz_profiles where display_name = v_player.name;

    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);
    v_attempt := public.qz_start_attempt(v_c);

    -- 맞힐 답 계산(role을 none으로 되돌려 접속한 사용자로). 보이는 순서 1번부터 correct_count개는 정답 자리,
    -- 나머지는 정답이 아닌 자리를 고른다.
    perform set_config('role', 'none', true);
    select jsonb_object_agg(ai.position::text,
             case when ai.position <= v_player.correct_count
                  then array_position(ai.choice_order, q.correct_choice::smallint)
                  else case when array_position(ai.choice_order, q.correct_choice::smallint) = 1 then 2 else 1 end
             end)
      into v_answers
      from public.qz_attempt_items ai join public.qz_questions q on q.id = ai.question_id
     where ai.attempt_id = v_attempt;

    perform set_config('role', 'authenticated', true);
    perform public.qz_submit_attempt(v_attempt, v_answers);
  end loop;
  perform set_config('role', 'none', true);
end $$;

-- 확인(SELECT만): 표의 값과 외부인(anon)으로 부른 순위표
select p.display_name, a.score, a.is_late,
       floor(extract(epoch from a.submitted_at - a.started_at))::int as elapsed
  from public.qz_attempts a join public.qz_profiles p on p.user_id = a.player_id
 where a.contest_id = (select id from public.qz_contests where title = '순위 시험 대회 C')
 order by p.display_name;

-- 외부인(anon)으로 순위표 함수(SELECT만)
set local role anon;
select * from public.qz_get_leaderboard((select id from public.qz_contests where title = '순위 시험 대회 C'));
