-- 승인 조건 시험(공고 2.5절 3번, 설계 3.4절, 시험 계획 2.3). Supabase MCP execute_sql로 실행한다.
-- 출제자1을 흉내 내어(role authenticated + request.jwt.claims) 규칙 함수만 부른다.
-- 마지막에 결과를 담은 오류를 일부러 내어 넣은 데이터를 모두 되돌린다(대회·자료·문항 0행 남음).
do $$
declare
  v_setter uuid;
  v_other  uuid;
  v_c      uuid;
  v_q      uuid;
  v_out    text := '';
  -- 시험 문항: 이름, 본문, 선택지, 판단 기준, 근거 문장, 근거의 출처, 기대(OK 또는 막힘 글의 앞부분)
  t record;
begin
  select user_id into v_setter from public.qz_profiles where display_name = '출제자1';
  select user_id into v_other  from public.qz_profiles where display_name = '출제자2';

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_setter, 'role', 'authenticated')::text, true);

  v_c := public.qz_create_contest('승인 시험 대회', now() + interval '1 hour', now() + interval '2 hours');
  perform public.qz_save_source(v_c, '이 강은 길이가 500킬로미터이다. 이 산은 높이가 1950미터로 이 섬에서 가장 높다.');

  for t in
    select * from (values
      ('정상',              '이 강의 길이는?',           array['100km','300km','500km','700km'], '',              '이 강은 길이가 500킬로미터이다.', '시험 자료', 'OK'),
      ('최상급+기준 없음',   '이 섬에서 가장 높은 산은?', array['가','나','다','라'],             '',              '이 산은 높이가 1950미터로 이 섬에서 가장 높다.', '시험 자료', '막힘: 최상급'),
      ('최상급(선택지)',     '이 산의 높이는?',           array['최대 1950m','1000m','500m','100m'], ' ',          '이 산은 높이가 1950미터로 이 섬에서 가장 높다.', '시험 자료', '막힘: 최상급'),
      ('최상급+기준 있음',   '이 섬에서 가장 높은 산은?', array['가','나','다','라'],             '해발 높이, 자료 기준', '이 산은 높이가 1950미터로 이 섬에서 가장 높다.', '시험 자료', 'OK'),
      ('근거 없음',          '이 강의 길이는?',           array['1','2','3','4'],                 '',              '   ',                              '시험 자료', '막힘: 근거 문장을'),
      ('근거가 자료에 없음', '이 강의 길이는?',           array['1','2','3','4'],                 '',              '이 강은 길이가 600킬로미터이다.', '시험 자료', '막힘: 근거 문장이 대회의'),
      ('출처 없음',          '이 강의 길이는?',           array['1','2','3','4'],                 '',              '이 강은 길이가 500킬로미터이다.', ' ',         '막힘: 근거의 출처'),
      ('선택지 같음(공백)',  '이 강의 길이는?',           array['1',' 1','3','4'],                '',              '이 강은 길이가 500킬로미터이다.', '시험 자료', '막힘: 선택지 4개'),
      ('선택지 빔',          '이 강의 길이는?',           array['1','','3','4'],                  '',              '이 강은 길이가 500킬로미터이다.', '시험 자료', '막힘: 선택지 4개')
    ) as x(name, body, choices, criterion, evidence, src, expect)
  loop
    v_q := public.qz_save_question(v_c, null, t.body, t.choices, 1, t.criterion, t.evidence, t.src, 'manual');
    begin
      perform public.qz_approve_question(v_q);
      v_out := v_out || format(E'\n[%s] %s → OK', case when t.expect = 'OK' then '맞음' else '틀림' end, t.name);
    exception when others then
      v_out := v_out || format(E'\n[%s] %s → %s', case when sqlerrm like t.expect || '%' then '맞음' else '틀림' end, t.name, sqlerrm);
    end;
  end loop;

  -- 승인한 문항 다시 승인, 승인 취소, 다시 취소
  select id into v_q from public.qz_questions where contest_id = v_c and approved order by created_at limit 1;
  begin perform public.qz_approve_question(v_q); v_out := v_out || E'\n[틀림] 다시 승인 → OK';
  exception when others then v_out := v_out || E'\n[' || case when sqlerrm like '막힘: 이미 승인%' then '맞음' else '틀림' end || '] 다시 승인 → ' || sqlerrm; end;
  begin perform public.qz_unapprove_question(v_q); v_out := v_out || E'\n[맞음] 승인 취소 → OK';
  exception when others then v_out := v_out || E'\n[틀림] 승인 취소 → ' || sqlerrm; end;
  begin perform public.qz_unapprove_question(v_q); v_out := v_out || E'\n[틀림] 다시 승인 취소 → OK';
  exception when others then v_out := v_out || E'\n[' || case when sqlerrm like '막힘: 승인한 문항이 아닙니다%' then '맞음' else '틀림' end || '] 다시 승인 취소 → ' || sqlerrm; end;

  -- 자료를 바꿔 근거가 사라지면 승인 문항이 초안으로 돌아감
  perform public.qz_approve_question(v_q);
  perform public.qz_save_source(v_c, '전혀 다른 자료');
  v_out := v_out || format(E'\n[%s] 자료를 바꾼 뒤 승인 문항 수 = %s (기대 0)',
    case when (select count(*) from public.qz_questions where contest_id = v_c and approved) = 0 then '맞음' else '틀림' end,
    (select count(*) from public.qz_questions where contest_id = v_c and approved));

  -- 다른 출제자(출제자2)가 승인·승인 취소·삭제
  perform set_config('request.jwt.claims', json_build_object('sub', v_other, 'role', 'authenticated')::text, true);
  begin perform public.qz_approve_question(v_q); v_out := v_out || E'\n[틀림] 출제자2가 승인 → OK';
  exception when others then v_out := v_out || E'\n[' || case when sqlerrm like '막힘: 이 대회의 출제자만%' then '맞음' else '틀림' end || '] 출제자2가 승인 → ' || sqlerrm; end;
  begin perform public.qz_delete_question(v_q); v_out := v_out || E'\n[틀림] 출제자2가 삭제 → OK';
  exception when others then v_out := v_out || E'\n[' || case when sqlerrm like '막힘: 이 대회의 출제자만%' then '맞음' else '틀림' end || '] 출제자2가 삭제 → ' || sqlerrm; end;

  -- 직접 UPDATE로 승인(쓰기 권한 회수 확인)
  begin update public.qz_questions set approved = true where id = v_q; v_out := v_out || E'\n[틀림] 직접 UPDATE → 됨';
  exception when others then v_out := v_out || E'\n[' || case when sqlerrm like 'permission denied%' then '맞음' else '틀림' end || '] 직접 UPDATE → ' || sqlerrm; end;

  raise exception '시험 결과(모두 되돌림):%', v_out;
end $$;
