-- 한 번만 응시 서버 시험(시험 계획 R12·H13, 공고 2.2절 4번, 증거 E09의 다). Supabase MCP execute_sql로 한 번에 실행한다.
-- 진행 중인 대회가 없으므로, 이미 시작된 가상의 대회와 승인 문항 5개를 이 트랜잭션 안에서만 만든다.
-- 응시자1을 흉내 내어 qz_start_attempt를 두 번 부르고, 마지막에 일부러 오류를 내어 모두 되돌린다.
-- 결과는 마지막 오류 문구로 돌려받는다. DB에는 아무것도 남지 않는다.
-- 실제 사람의 이름은 없다(채점용 계정 출제자1·응시자1과 가상의 「누리별」 문항만 씀).
begin;

do $$
declare
  v_setter uuid := 'eb650e2e-b121-434c-bba2-795c60fc7e8b'; -- 출제자1
  v_player uuid := 'e75b94ba-5885-4f7c-8f66-94ae9ae48970'; -- 응시자1
  v_contest uuid;
  v_first text;
  v_second text;
  v_rows integer;
begin
  -- 1. 준비(postgres 권한): 1분 전에 시작해 9분 뒤에 끝나는 대회, 승인 문항 5개
  insert into public.qz_contests (setter_id, title, starts_at, ends_at)
  values (v_setter, 'R12 시험(되돌림)', now() - interval '1 minute', now() + interval '9 minutes')
  returning id into v_contest;
  insert into public.qz_questions (contest_id, body, choices, correct_choice, approved, evidence, evidence_source, origin)
  select v_contest, '누리별 문항 ' || g, array['가', '나', '다', '라'], 1, true, '누리별은 가상의 행성이다.', '시험용', 'manual'
    from generate_series(1, 5) g;

  -- 2. 응시자1로 바꿈
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', v_player, 'role', 'authenticated')::text, true);

  -- 3. 첫 응시: 되어야 함
  begin
    v_first := '됨 ' || public.qz_start_attempt(v_contest)::text;
  exception when others then
    v_first := '오류 ' || sqlerrm;
  end;

  -- 4. 두 번째 응시: 「이미 응시했습니다」로 막혀야 함
  begin
    v_second := '됨 ' || public.qz_start_attempt(v_contest)::text;
  exception when others then
    v_second := '오류 ' || sqlerrm;
  end;

  execute 'reset role';
  select count(*) into v_rows from public.qz_attempts where contest_id = v_contest and player_id = v_player;

  -- 5. 결과를 오류 문구로 돌려주고 모두 되돌림
  raise exception 'R12 결과 | now=% | 첫 응시: % | 두 번째 응시: % | 이 대회 응시자1 응시 수: %',
    now(), v_first, v_second, v_rows;
end;
$$;

rollback;
