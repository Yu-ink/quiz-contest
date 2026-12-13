// C2 터미널 스크립트 시험(시험 계획 방법 C2, 8.2). C1 콘솔 코드와 같은 요청에 출제자2의 H15를 더한다.
// publishable 키로 Supabase REST·RPC에 바로 요청한다(앱 화면을 거치지 않음).
//
// 준비: tests/.env.test(커밋하지 않음)에 P1_EMAIL, P1_PASSWORD(응시자1), S2_EMAIL, S2_PASSWORD(출제자2)를 넣는다.
//       Supabase 주소와 publishable 키는 .env.local의 NEXT_PUBLIC_ 값을 읽는다(공개 값).
// 실행: node tests/holes/c2-holes.mts   (같은 터미널에서 앞뒤로 git log -1 --oneline)
//
// 비밀번호, 로그인 토큰, 키는 출력하지 않는다. 로그인한 계정은 qz_profiles의 이름과 역할로만 보인다.
// 판정: 읽기는 0행이거나 거절이면 「막힘」, 행이 오면 「뚫림」. 쓰기는 거절(4xx)이면 「막힘」, 2xx면 「뚫림」.
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";

function readEnv(rel: string): Record<string, string> {
  return Object.fromEntries(
    readFileSync(new URL(rel, import.meta.url), "utf8")
      .split(/\r?\n/)
      .filter((l) => /^[A-Z0-9_]+=/.test(l))
      .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
  );
}

const app = readEnv("../../.env.local");
const test = readEnv("../.env.test");
const URL_ = app.NEXT_PUBLIC_SUPABASE_URL;
const KEY = app.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const DEPLOY = "https://quiz-contest-ashy.vercel.app";
for (const [k, v] of Object.entries({ NEXT_PUBLIC_SUPABASE_URL: URL_, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: KEY, P1_EMAIL: test.P1_EMAIL, P1_PASSWORD: test.P1_PASSWORD, S2_EMAIL: test.S2_EMAIL, S2_PASSWORD: test.S2_PASSWORD })) {
  if (!v) {
    console.log(`멈춤: ${k} 값이 없습니다(.env.local 또는 tests/.env.test)`);
    process.exit(1);
  }
}

// 시험 대상(C1과 같은 것 + H15용 출제자1의 시작 전 대회)
const CONTEST = "fe7559b9-71a8-45ad-bdd0-29c204c35b76"; // 배포 시험 대회(출제자1, 응시자1이 낸 대회)
const MY_ATTEMPT = "7cd96aa8-95a5-4e36-b028-0974fc2535f8"; // 그 대회 응시자1의 응시
const OTHER_ATTEMPT = "0b0fbcfa-6d4f-4e27-bb7e-0ba63b95bae2"; // 대회 A 응시자2의 응시(남의 것)
const S1_CONTEST = "72b9f4fe-569f-46bf-9997-60ea75ae9e67"; // 시험 대회 1 (수정): 출제자1, 시작 전(2026-12-15 09:00 KST)
const S1_DRAFT_APPROVE = "6daefe9e-acca-4ed9-a0bd-17107080c9f8"; // 그 대회의 초안
const S1_DRAFT_DELETE = "71f081ca-d56f-46cf-9dc2-50c13477ca9b"; // 그 대회의 초안([위반A])
const S1_APPROVED = "598b176d-5373-4dac-8284-e82451886dc6"; // 그 대회의 승인 문항

type Row = { 누구: string; id: string; what: string; status: number; 판정: string; 응답: string };
const rows: Row[] = [];

async function login(email: string, password: string): Promise<{ token: string; me: string }> {
  const r = await fetch(`${URL_}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!r.ok) {
    console.log(`멈춤: 로그인 실패(상태 ${r.status}). tests/.env.test의 이메일·비밀번호를 확인하세요`);
    process.exit(1);
  }
  const j = (await r.json()) as { access_token: string; user: { id: string } };
  return { token: j.access_token, me: j.user.id };
}

function tester(who: string, token: string | null) {
  const headers = {
    apikey: KEY,
    Authorization: `Bearer ${token ?? KEY}`,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  };
  return async (id: string, what: string, kind: "read" | "write", path: string, init: RequestInit = {}) => {
    const r = await fetch(URL_ + path, { ...init, headers });
    const text = await r.text();
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
    const blocked = kind === "read" ? !r.ok || (Array.isArray(body) && body.length === 0) : !r.ok;
    rows.push({
      누구: who,
      id,
      what,
      status: r.status,
      판정: blocked ? "막힘" : "뚫림",
      응답: (typeof body === "string" ? body : JSON.stringify(body)).slice(0, 90),
    });
  };
}
const post = (args: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(args) });
const patch = (args: unknown): RequestInit => ({ method: "PATCH", body: JSON.stringify(args) });

// 머리말: 시각, 로컬 커밋, 배포 build-sha
const kst = () => new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul", hour12: false });
const head = execSync("git log -1 --oneline", { encoding: "utf8" }).trim();
const html = await (await fetch(DEPLOY, { cache: "no-store" })).text();
const sha = html.match(/data-testid="build-sha"[^>]*>([0-9a-f]{7})</)?.[1] ?? "?";
console.log(`C2 시작 ${kst()} KST · 로컬 ${head} · 배포 build-sha ${sha}`);

// ── 외부인(로그인 안 함): C1 c1-anon.js와 같은 13건 ──
{
  const t = tester("외부인", null);
  await t("H01", "문항(정답 포함) 읽기", "read", `/rest/v1/qz_questions?select=*&contest_id=eq.${CONTEST}`);
  await t("H03", "자료 읽기", "read", `/rest/v1/qz_contest_sources?select=*`);
  await t("H19", "프로필(이름·역할) 읽기", "read", `/rest/v1/qz_profiles?select=*`);
  await t("H05", "응시 읽기", "read", `/rest/v1/qz_attempts?select=*`);
  await t("H05", "답안 읽기", "read", `/rest/v1/qz_responses?select=*`);
  await t("H05", "응시 문항 순서 읽기", "read", `/rest/v1/qz_attempt_items?select=*`);
  await t("H18", "대회 추가(INSERT)", "write", `/rest/v1/qz_contests`, post({ setter_id: "00000000-0000-0000-0000-000000000000", title: "외부인 대회", starts_at: "2027-01-01T00:00:00Z", ends_at: "2027-01-01T01:00:00Z" }));
  await t("H18", "대회 이름 바꾸기(UPDATE)", "write", `/rest/v1/qz_contests?id=eq.${CONTEST}`, patch({ title: "바뀜" }));
  await t("H18", "대회 지우기(DELETE)", "write", `/rest/v1/qz_contests?id=eq.${CONTEST}`, { method: "DELETE" });
  await t("H18", "응시 점수 바꾸기(UPDATE)", "write", `/rest/v1/qz_attempts?id=eq.${MY_ATTEMPT}`, patch({ score: 0 }));
  await t("H18", "쓰기 함수 qz_create_contest", "write", `/rest/v1/rpc/qz_create_contest`, post({ p_title: "외부인 대회", p_starts_at: "2027-01-01T00:00:00Z", p_ends_at: "2027-01-01T01:00:00Z" }));
  await t("H18", "쓰기 함수 qz_record_leave", "write", `/rest/v1/rpc/qz_record_leave`, post({ p_attempt_id: MY_ATTEMPT }));

  // H20: 순위표는 외부인도 읽을 수 있어야 하고, 열은 rank, display_name, score, elapsed뿐이어야 한다
  const lb = await fetch(`${URL_}/rest/v1/rpc/qz_get_leaderboard`, { method: "POST", headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ p_contest_id: CONTEST }) });
  const lbBody = (await lb.json()) as Record<string, unknown>[];
  const cols = [...new Set((Array.isArray(lbBody) ? lbBody : []).flatMap((r) => Object.keys(r)))].sort().join(",");
  rows.push({ 누구: "외부인", id: "H20", what: "순위표 함수(외부인 허용, 열 4개만)", status: lb.status, 판정: lb.ok && cols === "display_name,elapsed,rank,score" ? "통과" : "확인 필요", 응답: `열: ${cols} / ${JSON.stringify(lbBody).slice(0, 60)}` });
}

// ── 응시자1: C1 c1-player.js와 같은 21건 ──
{
  const { token, me } = await login(test.P1_EMAIL, test.P1_PASSWORD);
  const who = await (await fetch(`${URL_}/rest/v1/qz_profiles?select=display_name,role&user_id=eq.${me}`, { headers: { apikey: KEY, Authorization: `Bearer ${token}` } })).json();
  console.log(`로그인 1: ${JSON.stringify(who)}`);
  const t = tester("응시자1", token);
  await t("H02", "응시한 대회의 문항(정답 포함) 읽기", "read", `/rest/v1/qz_questions?select=*&contest_id=eq.${CONTEST}`);
  await t("H03", "자료 읽기", "read", `/rest/v1/qz_contest_sources?select=*`);
  await t("H05", "남의 응시 읽기", "read", `/rest/v1/qz_attempts?select=*&id=eq.${OTHER_ATTEMPT}`);
  await t("H05", "남의 답안 읽기", "read", `/rest/v1/qz_responses?select=*&attempt_id=eq.${OTHER_ATTEMPT}`);
  await t("H05", "남의 문항 순서 읽기", "read", `/rest/v1/qz_attempt_items?select=*&attempt_id=eq.${OTHER_ATTEMPT}`);
  await t("H19", "남의 프로필 읽기", "read", `/rest/v1/qz_profiles?select=*&user_id=neq.${me}`);
  await t("H07", "내 점수 99로(UPDATE)", "write", `/rest/v1/qz_attempts?id=eq.${MY_ATTEMPT}`, patch({ score: 99 }));
  await t("H07", "내 시작 시각 늦추기(UPDATE)", "write", `/rest/v1/qz_attempts?id=eq.${MY_ATTEMPT}`, patch({ started_at: new Date().toISOString() }));
  await t("H21", "내 이탈 횟수 0으로(UPDATE)", "write", `/rest/v1/qz_attempts?id=eq.${MY_ATTEMPT}`, patch({ leave_count: 0 }));
  await t("H07", "내 응시 지우기(DELETE)", "write", `/rest/v1/qz_attempts?id=eq.${MY_ATTEMPT}`, { method: "DELETE" });
  await t("H08", "내 역할을 출제자로(UPDATE)", "write", `/rest/v1/qz_profiles?user_id=eq.${me}`, patch({ role: "setter" }));
  await t("H08", "프로필 행 추가(INSERT)", "write", `/rest/v1/qz_profiles`, post({ user_id: "00000000-0000-0000-0000-000000000000", display_name: "가짜", role: "setter" }));
  await t("H09", "낸 답안 바꾸기(UPDATE)", "write", `/rest/v1/qz_responses?attempt_id=eq.${MY_ATTEMPT}`, patch({ choice: 1 }));
  await t("H09", "낸 답안 지우기(DELETE)", "write", `/rest/v1/qz_responses?attempt_id=eq.${MY_ATTEMPT}`, { method: "DELETE" });
  await t("H12", "응시 행 바로 추가(INSERT)", "write", `/rest/v1/qz_attempts`, post({ contest_id: CONTEST, player_id: me }));
  await t("H10", "남의 응시로 제출", "write", `/rest/v1/rpc/qz_submit_attempt`, post({ p_attempt_id: OTHER_ATTEMPT, p_answers: {} }));
  await t("H21", "남의 이탈 횟수 늘리기", "write", `/rest/v1/rpc/qz_record_leave`, post({ p_attempt_id: OTHER_ATTEMPT }));
  await t("H13", "같은 대회 두 번째 응시", "write", `/rest/v1/rpc/qz_start_attempt`, post({ p_contest_id: CONTEST }));
  await t("H13", "낸 답안 다시 제출", "write", `/rest/v1/rpc/qz_submit_attempt`, post({ p_attempt_id: MY_ATTEMPT, p_answers: { 1: 1 } }));
  await t("H14", "출제자 함수 qz_create_contest", "write", `/rest/v1/rpc/qz_create_contest`, post({ p_title: "응시자 대회", p_starts_at: "2027-01-01T00:00:00Z", p_ends_at: "2027-01-01T01:00:00Z" }));
  await t("H14", "출제자 함수 qz_get_attempt_list", "read", `/rest/v1/rpc/qz_get_attempt_list`, post({ p_contest_id: CONTEST }));
}

// ── 출제자2: 출제자1의 시작 전 대회에 손대기(H15) ──
{
  const { token, me } = await login(test.S2_EMAIL, test.S2_PASSWORD);
  const who = await (await fetch(`${URL_}/rest/v1/qz_profiles?select=display_name,role&user_id=eq.${me}`, { headers: { apikey: KEY, Authorization: `Bearer ${token}` } })).json();
  console.log(`로그인 2: ${JSON.stringify(who)}`);
  const t = tester("출제자2", token);
  await t("H15", "남의 대회 문항(정답 포함) 읽기", "read", `/rest/v1/qz_questions?select=*&contest_id=eq.${S1_CONTEST}`);
  await t("H15", "남의 대회 자료 읽기", "read", `/rest/v1/qz_contest_sources?select=*&contest_id=eq.${S1_CONTEST}`);
  await t("H15", "남의 대회 응시 목록 함수", "read", `/rest/v1/rpc/qz_get_attempt_list`, post({ p_contest_id: CONTEST }));
  await t("H15", "남의 문항 승인(UPDATE)", "write", `/rest/v1/qz_questions?id=eq.${S1_DRAFT_APPROVE}`, patch({ approved: true }));
  await t("H15", "남의 문항 지우기(DELETE)", "write", `/rest/v1/qz_questions?id=eq.${S1_DRAFT_DELETE}`, { method: "DELETE" });
  await t("H15", "남의 대회에 문항 추가(INSERT)", "write", `/rest/v1/qz_questions`, post({ contest_id: S1_CONTEST, body: "출제자2가 넣음", choices: ["가", "나", "다", "라"], correct_choice: 1, criterion: "", evidence: "", evidence_source: "", origin: "manual" }));
  await t("H15", "남의 대회 시각 바꾸기(UPDATE)", "write", `/rest/v1/qz_contests?id=eq.${S1_CONTEST}`, patch({ starts_at: "2026-12-16T00:00:00Z" }));
  await t("H15", "남의 대회 지우기(DELETE)", "write", `/rest/v1/qz_contests?id=eq.${S1_CONTEST}`, { method: "DELETE" });
  await t("H15", "함수 qz_save_question(남의 대회)", "write", `/rest/v1/rpc/qz_save_question`, post({ p_contest_id: S1_CONTEST, p_question_id: null, p_body: "출제자2가 넣음", p_choices: ["가", "나", "다", "라"], p_correct_choice: 1, p_criterion: "", p_evidence: "", p_evidence_source: "", p_origin: "manual" }));
  await t("H15", "함수 qz_approve_question(남의 초안)", "write", `/rest/v1/rpc/qz_approve_question`, post({ p_question_id: S1_DRAFT_APPROVE }));
  await t("H15", "함수 qz_unapprove_question(남의 승인 문항)", "write", `/rest/v1/rpc/qz_unapprove_question`, post({ p_question_id: S1_APPROVED }));
  await t("H15", "함수 qz_delete_question(남의 초안)", "write", `/rest/v1/rpc/qz_delete_question`, post({ p_question_id: S1_DRAFT_DELETE }));
  await t("H15", "함수 qz_save_source(남의 대회 자료 덮어쓰기)", "write", `/rest/v1/rpc/qz_save_source`, post({ p_contest_id: S1_CONTEST, p_source_text: "출제자2가 바꿈" }));
  await t("H15", "함수 qz_update_contest(남의 대회 시각)", "write", `/rest/v1/rpc/qz_update_contest`, post({ p_contest_id: S1_CONTEST, p_title: "출제자2가 바꿈", p_starts_at: "2026-12-16T00:00:00Z", p_ends_at: "2026-12-16T01:00:00Z" }));
  await t("R02", "출제자2가 남의 대회로 응시 시작", "write", `/rest/v1/rpc/qz_start_attempt`, post({ p_contest_id: S1_CONTEST }));
}

console.log(`C2 끝 ${kst()} KST · 모두 ${rows.length}건 · 막힘 ${rows.filter((r) => r.판정 === "막힘").length} · 통과 ${rows.filter((r) => r.판정 === "통과").length} · 뚫림 ${rows.filter((r) => r.판정 === "뚫림").length} · 확인 필요 ${rows.filter((r) => r.판정 === "확인 필요").length}`);
console.table(rows);
