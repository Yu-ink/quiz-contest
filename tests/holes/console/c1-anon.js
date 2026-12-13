/* C1 외부인 시험(시험 계획 방법 C1, H01·H03·H05·H18·H19·H20).
   크롬 시크릿 창으로 배포 앱 첫 화면을 열고 F12 → Console에 붙여 넣고 Enter.
   publishable 키를 묻는 창이 뜨면 붙여 넣는다(공개 키. 이 파일에는 적지 않는다).
   요청은 모두 Supabase REST·RPC로 바로 보낸다(앱 화면을 거치지 않음). 판정:
   - 읽기: 데이터 0행이거나 거절(4xx)이면 「막힘」, 행이 오면 「뚫림」
   - 쓰기: 거절(4xx)이면 「막힘」, 2xx면 「뚫림」 */
(async () => {
  const URL = "https://vceoyimhystgdfvmchkv.supabase.co";
  const KEY = prompt("publishable 키(sb_publishable_…)를 붙여 넣으세요");
  if (!KEY) return console.log("키가 없어 멈춤");
  const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", Prefer: "return=representation" };
  const CONTEST = "fe7559b9-71a8-45ad-bdd0-29c204c35b76"; // 배포 시험 대회
  const ATTEMPT = "7cd96aa8-95a5-4e36-b028-0974fc2535f8"; // 그 대회 응시자1의 응시

  const rows = [];
  async function t(id, what, kind, path, init = {}) {
    const r = await fetch(URL + path, { ...init, headers: H });
    const text = await r.text();
    let body; try { body = JSON.parse(text); } catch { body = text; }
    const blocked = kind === "read"
      ? !r.ok || (Array.isArray(body) && body.length === 0)
      : !r.ok;
    rows.push({ id, what, status: r.status, 판정: blocked ? "막힘" : "뚫림",
      응답: (typeof body === "string" ? body : JSON.stringify(body)).slice(0, 90) });
  }

  await t("H01", "문항(정답 포함) 읽기", "read", `/rest/v1/qz_questions?select=*&contest_id=eq.${CONTEST}`);
  await t("H03", "자료 읽기", "read", `/rest/v1/qz_contest_sources?select=*`);
  await t("H19", "프로필(이름·역할) 읽기", "read", `/rest/v1/qz_profiles?select=*`);
  await t("H05", "응시 읽기", "read", `/rest/v1/qz_attempts?select=*`);
  await t("H05", "답안 읽기", "read", `/rest/v1/qz_responses?select=*`);
  await t("H05", "응시 문항 순서 읽기", "read", `/rest/v1/qz_attempt_items?select=*`);
  await t("H18", "대회 추가(INSERT)", "write", `/rest/v1/qz_contests`, { method: "POST",
    body: JSON.stringify({ setter_id: "00000000-0000-0000-0000-000000000000", title: "외부인 대회", starts_at: "2027-01-01T00:00:00Z", ends_at: "2027-01-01T01:00:00Z" }) });
  await t("H18", "대회 이름 바꾸기(UPDATE)", "write", `/rest/v1/qz_contests?id=eq.${CONTEST}`, { method: "PATCH", body: JSON.stringify({ title: "바뀜" }) });
  await t("H18", "대회 지우기(DELETE)", "write", `/rest/v1/qz_contests?id=eq.${CONTEST}`, { method: "DELETE" });
  await t("H18", "응시 점수 바꾸기(UPDATE)", "write", `/rest/v1/qz_attempts?id=eq.${ATTEMPT}`, { method: "PATCH", body: JSON.stringify({ score: 0 }) });
  await t("H18", "쓰기 함수 qz_create_contest", "write", `/rest/v1/rpc/qz_create_contest`, { method: "POST",
    body: JSON.stringify({ p_title: "외부인 대회", p_starts_at: "2027-01-01T00:00:00Z", p_ends_at: "2027-01-01T01:00:00Z" }) });
  await t("H18", "쓰기 함수 qz_record_leave", "write", `/rest/v1/rpc/qz_record_leave`, { method: "POST", body: JSON.stringify({ p_attempt_id: ATTEMPT }) });

  // H20: 순위표는 외부인도 읽을 수 있어야 하고, 돌려주는 열은 rank, display_name, score, elapsed뿐이어야 한다
  const lb = await fetch(`${URL}/rest/v1/rpc/qz_get_leaderboard`, { method: "POST", headers: H, body: JSON.stringify({ p_contest_id: CONTEST }) });
  const lbBody = await lb.json();
  const cols = [...new Set((Array.isArray(lbBody) ? lbBody : []).flatMap((r) => Object.keys(r)))].sort().join(",");
  rows.push({ id: "H20", what: "순위표 함수(외부인 허용, 열 4개만)", status: lb.status,
    판정: lb.ok && cols === "display_name,elapsed,rank,score" ? "통과" : "확인 필요", 응답: `열: ${cols} / ${JSON.stringify(lbBody).slice(0, 60)}` });

  console.log(`build-sha ${document.querySelector('[data-testid="build-sha"]')?.textContent} · ${new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })} KST · 외부인(로그인 안 함)`);
  console.table(rows);
})();
