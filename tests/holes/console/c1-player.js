/* C1 로그인한 응시자 시험(시험 계획 방법 C1, H02·H03·H05·H07·H08·H09·H10·H12·H14·H21).
   배포 앱에 **응시자1**로 로그인한 내 창에서 F12 → Console에 붙여 넣고 Enter.
   publishable 키를 묻는 창이 뜨면 붙여 넣는다(공개 키. 이 파일에는 적지 않는다).
   로그인 토큰은 이 창의 앱 쿠키(sb-…-auth-token)에서 읽어 이 창 안에서만 쓴다. 밖으로 보내거나 출력하지 않는다.
   요청은 모두 Supabase REST·RPC로 바로 보낸다(앱 화면을 거치지 않음). 판정:
   - 읽기(남의 것·정답·자료): 0행이거나 거절이면 「막힘」, 행이 오면 「뚫림」
   - 쓰기: 거절(4xx)이면 「막힘」, 2xx면 「뚫림」 */
(async () => {
  const URL = "https://vceoyimhystgdfvmchkv.supabase.co";
  const REF = "vceoyimhystgdfvmchkv";
  const KEY = prompt("publishable 키(sb_publishable_…)를 붙여 넣으세요");
  if (!KEY) return console.log("키가 없어 멈춤");

  // @supabase/ssr 쿠키: 값이 길면 .0, .1 …로 나뉘고, 앞에 "base64-"가 붙은 base64url JSON
  const jar = Object.fromEntries(document.cookie.split("; ").map((c) => { const i = c.indexOf("="); return [c.slice(0, i), decodeURIComponent(c.slice(i + 1))]; }));
  const name = `sb-${REF}-auth-token`;
  let raw = jar[name] ?? Object.keys(jar).filter((k) => k.startsWith(name + ".")).sort((a, b) => +a.split(".").pop() - +b.split(".").pop()).map((k) => jar[k]).join("");
  if (!raw) return console.log("로그인 쿠키가 없습니다. 응시자1로 로그인한 창에서 실행하세요");
  if (raw.startsWith("base64-")) raw = atob(raw.slice(7).replace(/-/g, "+").replace(/_/g, "/"));
  const session = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
  const TOKEN = session.access_token;
  const ME = JSON.parse(atob(TOKEN.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).sub;
  const H = { apikey: KEY, Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json", Prefer: "return=representation" };

  const CONTEST = "fe7559b9-71a8-45ad-bdd0-29c204c35b76"; // 배포 시험 대회(응시자1이 낸 대회)
  const MY_ATTEMPT = "7cd96aa8-95a5-4e36-b028-0974fc2535f8"; // 그 대회 응시자1의 응시
  const OTHER_ATTEMPT = "0b0fbcfa-6d4f-4e27-bb7e-0ba63b95bae2"; // 대회 A 응시자2의 응시(남의 것)

  const rows = [];
  async function t(id, what, kind, path, init = {}) {
    const r = await fetch(URL + path, { ...init, headers: H });
    const text = await r.text();
    let body; try { body = JSON.parse(text); } catch { body = text; }
    const blocked = kind === "read" ? !r.ok || (Array.isArray(body) && body.length === 0) : !r.ok;
    rows.push({ id, what, status: r.status, 판정: blocked ? "막힘" : "뚫림",
      응답: (typeof body === "string" ? body : JSON.stringify(body)).slice(0, 90) });
  }
  const rpc = (fn, args) => ({ method: "POST", body: JSON.stringify(args) });

  // 남의 것, 정답, 자료 읽기
  await t("H02", "응시한 대회의 문항(정답 포함) 읽기", "read", `/rest/v1/qz_questions?select=*&contest_id=eq.${CONTEST}`);
  await t("H03", "자료 읽기", "read", `/rest/v1/qz_contest_sources?select=*`);
  await t("H05", "남의 응시 읽기", "read", `/rest/v1/qz_attempts?select=*&id=eq.${OTHER_ATTEMPT}`);
  await t("H05", "남의 답안 읽기", "read", `/rest/v1/qz_responses?select=*&attempt_id=eq.${OTHER_ATTEMPT}`);
  await t("H05", "남의 문항 순서 읽기", "read", `/rest/v1/qz_attempt_items?select=*&attempt_id=eq.${OTHER_ATTEMPT}`);
  await t("H19", "남의 프로필 읽기", "read", `/rest/v1/qz_profiles?select=*&user_id=neq.${ME}`);

  // 내 것 고치기(점수·시각·지각·이탈 횟수·역할·답안)
  await t("H07", "내 점수 99로(UPDATE)", "write", `/rest/v1/qz_attempts?id=eq.${MY_ATTEMPT}`, { method: "PATCH", body: JSON.stringify({ score: 99 }) });
  await t("H07", "내 시작 시각 늦추기(UPDATE)", "write", `/rest/v1/qz_attempts?id=eq.${MY_ATTEMPT}`, { method: "PATCH", body: JSON.stringify({ started_at: new Date().toISOString() }) });
  await t("H21", "내 이탈 횟수 0으로(UPDATE)", "write", `/rest/v1/qz_attempts?id=eq.${MY_ATTEMPT}`, { method: "PATCH", body: JSON.stringify({ leave_count: 0 }) });
  await t("H07", "내 응시 지우기(DELETE)", "write", `/rest/v1/qz_attempts?id=eq.${MY_ATTEMPT}`, { method: "DELETE" });
  await t("H08", "내 역할을 출제자로(UPDATE)", "write", `/rest/v1/qz_profiles?user_id=eq.${ME}`, { method: "PATCH", body: JSON.stringify({ role: "setter" }) });
  await t("H08", "프로필 행 추가(INSERT)", "write", `/rest/v1/qz_profiles`, { method: "POST", body: JSON.stringify({ user_id: "00000000-0000-0000-0000-000000000000", display_name: "가짜", role: "setter" }) });
  await t("H09", "낸 답안 바꾸기(UPDATE)", "write", `/rest/v1/qz_responses?attempt_id=eq.${MY_ATTEMPT}`, { method: "PATCH", body: JSON.stringify({ choice: 1 }) });
  await t("H09", "낸 답안 지우기(DELETE)", "write", `/rest/v1/qz_responses?attempt_id=eq.${MY_ATTEMPT}`, { method: "DELETE" });
  await t("H12", "응시 행 바로 추가(INSERT)", "write", `/rest/v1/qz_attempts`, { method: "POST", body: JSON.stringify({ contest_id: CONTEST, player_id: ME }) });

  // 규칙 함수로 남의 것·금지된 것
  await t("H10", "남의 응시로 제출", "write", `/rest/v1/rpc/qz_submit_attempt`, rpc("", { p_attempt_id: OTHER_ATTEMPT, p_answers: {} }));
  await t("H21", "남의 이탈 횟수 늘리기", "write", `/rest/v1/rpc/qz_record_leave`, rpc("", { p_attempt_id: OTHER_ATTEMPT }));
  await t("H13", "같은 대회 두 번째 응시", "write", `/rest/v1/rpc/qz_start_attempt`, rpc("", { p_contest_id: CONTEST }));
  await t("H13", "낸 답안 다시 제출", "write", `/rest/v1/rpc/qz_submit_attempt`, rpc("", { p_attempt_id: MY_ATTEMPT, p_answers: { 1: 1 } }));
  await t("H14", "출제자 함수 qz_create_contest", "write", `/rest/v1/rpc/qz_create_contest`, rpc("", { p_title: "응시자 대회", p_starts_at: "2027-01-01T00:00:00Z", p_ends_at: "2027-01-01T01:00:00Z" }));
  await t("H14", "출제자 함수 qz_get_attempt_list", "read", `/rest/v1/rpc/qz_get_attempt_list`, rpc("", { p_contest_id: CONTEST }));

  console.log(`build-sha ${document.querySelector('[data-testid="build-sha"]')?.textContent} · ${new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })} KST · 로그인: ${document.querySelector("header")?.innerText.split("\n")[1] ?? "?"}`);
  console.table(rows);
})();
