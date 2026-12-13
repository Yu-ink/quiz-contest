-- 응시 시험용 데이터(대회 A는 2026-12-13 15:02에 넣음, 이 판은 대회 B)(계획 5단계, 시험 계획 R10·R11·R14·R30). Supabase MCP execute_sql로 실행한다.
-- 출제자1을 흉내 내어(role authenticated + request.jwt.claims) 규칙 함수로만 넣는다. 되돌리지 않고 남긴다.
-- 넣는 것: 대회 1개(실행 4분 뒤 시작, 길이 15분), 자료 1개, 문항 7개(승인 6, 초안 1).
-- 자료와 문항은 지어낸 섬 이야기이며 실제 사람의 이름은 없다.
do $$
declare
  v_setter uuid;
  v_c      uuid;
  v_q      uuid;
  t        record;
begin
  select user_id into v_setter from public.qz_profiles where display_name = '출제자1';
  if v_setter is null then
    raise exception '출제자1 프로필이 없습니다';
  end if;

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_setter, 'role', 'authenticated')::text, true);

  v_c := public.qz_create_contest('응시 시험 대회 B', now() + interval '4 minutes', now() + interval '19 minutes');
  perform public.qz_save_source(v_c,
    '별빛섬은 둘레가 42킬로미터인 섬이다. 별빛섬의 등대는 1908년에 세워졌다. '
    || '별빛섬에는 마을이 세 곳 있다. 별빛섬의 특산물은 감귤이다. '
    || '별빛섬과 육지를 잇는 배는 하루에 네 번 다닌다. 별빛섬의 봉우리는 높이가 812미터이다.');

  for t in
    select * from (values
      (1, '별빛섬의 둘레는?',              array['24킬로미터','42킬로미터','52킬로미터','62킬로미터'], 2, '별빛섬은 둘레가 42킬로미터인 섬이다.', true),
      (2, '별빛섬의 등대가 세워진 해는?',   array['1890년','1898년','1908년','1918년'],               3, '별빛섬의 등대는 1908년에 세워졌다.', true),
      (3, '별빛섬에 있는 마을의 수는?',     array['두 곳','세 곳','네 곳','다섯 곳'],                 2, '별빛섬에는 마을이 세 곳 있다.', true),
      (4, '별빛섬의 특산물은?',             array['사과','배','감귤','포도'],                         3, '별빛섬의 특산물은 감귤이다.', true),
      (5, '별빛섬과 육지를 잇는 배는 하루에 몇 번 다니나?', array['두 번','세 번','네 번','다섯 번'], 3, '별빛섬과 육지를 잇는 배는 하루에 네 번 다닌다.', true),
      (6, '별빛섬 봉우리의 높이는?',        array['612미터','712미터','812미터','912미터'],           3, '별빛섬의 봉우리는 높이가 812미터이다.', true),
      (7, '(초안) 응시 화면에 나오면 안 되는 문항', array['가','나','다','라'],                        1, '별빛섬의 특산물은 감귤이다.', false)
    ) as x(n, body, choices, correct, evidence, approve)
    order by n
  loop
    v_q := public.qz_save_question(v_c, null, t.body, t.choices, t.correct, '', t.evidence, '대회의 자료', 'manual');
    if t.approve then
      perform public.qz_approve_question(v_q);
    end if;
  end loop;

  raise notice '대회 id: %', v_c;
end $$;

-- 확인(SELECT만)
select c.id, c.title,
       c.starts_at at time zone 'Asia/Seoul' as starts_kst,
       c.ends_at   at time zone 'Asia/Seoul' as ends_kst,
       count(q.*) filter (where q.approved)     as approved,
       count(q.*) filter (where not q.approved) as drafts
  from public.qz_contests c
  left join public.qz_questions q on q.contest_id = c.id
 where c.title = '응시 시험 대회 B'
 group by c.id;
