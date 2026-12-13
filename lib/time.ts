// 대회 시각의 해석과 표시(설계 4절, 공고 2.6.10항).
// 서버(Vercel)의 시간대는 UTC이므로 시간대에 기대지 않고 +09:00을 직접 붙인다.

// datetime-local 값(2026-12-15T09:00, 초가 붙을 수도 있음)
const LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?$/;
// 오프셋이 붙은 값(2026-12-15T09:00:00+09:00, Z)
const WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

// 칸의 값을 ISO 시각 글로 바꾼다. 오프셋이 없으면 한국 시각(+09:00)으로 읽는다.
// 형식이 맞지 않거나 없는 날짜(2월 30일 등)면 null.
export function parseKstInput(raw: string): string | null {
  const v = raw.trim();
  const m = LOCAL.exec(v);
  let iso: string;
  if (m) {
    const [, y, mo, d, h, mi, s] = m;
    // 없는 날짜를 걸러 낸다(Date는 2월 30일을 3월 2일로 넘긴다)
    const check = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, s ? +s : 0));
    if (
      check.getUTCFullYear() !== +y ||
      check.getUTCMonth() !== +mo - 1 ||
      check.getUTCDate() !== +d ||
      check.getUTCHours() !== +h ||
      check.getUTCMinutes() !== +mi
    ) {
      return null;
    }
    iso = `${y}-${mo}-${d}T${h}:${mi}:${s ?? "00"}+09:00`;
  } else if (WITH_OFFSET.test(v)) {
    iso = v;
  } else {
    return null;
  }
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

const KST_PARTS = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function kstParts(value: string | Date) {
  const parts = Object.fromEntries(KST_PARTS.formatToParts(new Date(value)).map((p) => [p.type, p.value]));
  return parts as Record<"year" | "month" | "day" | "hour" | "minute", string>;
}

// 화면에 보이는 한국 시각: 2026-12-15 09:00 (KST)
export function formatKst(value: string | Date): string {
  const p = kstParts(value);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute} (KST)`;
}

// datetime-local 칸에 미리 넣을 값: 2026-12-15T09:00
export function toKstInputValue(value: string | Date): string {
  const p = kstParts(value);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export type ContestPhase = "before" | "running" | "ended";

// 화면 안내용 상태. 규칙 판단(시작 전인지 등)은 DB 함수가 now()로 다시 한다.
export function contestPhase(startsAt: string, endsAt: string, now = Date.now()): ContestPhase {
  if (now < Date.parse(startsAt)) return "before";
  if (now < Date.parse(endsAt)) return "running";
  return "ended";
}

export const PHASE_NAME: Record<ContestPhase, string> = {
  before: "시작 전",
  running: "진행 중",
  ended: "끝남",
};

// 지금부터 그 시각까지 남은 밀리초(지났으면 음수). 화면이 시작·종료 때 단추를 바꾸는 데만 쓴다.
export function msUntil(value: string, now = Date.now()): number {
  return Date.parse(value) - now;
}

const KST_SECONDS = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

// 초까지 보이는 한국 시각: 12-13 15:06:02 (응시 목록에서 이름이 같은 응시자를 시작 시각으로 구별하려고 씀)
export function formatKstSeconds(value: string | Date): string {
  const p = Object.fromEntries(KST_SECONDS.formatToParts(new Date(value)).map((x) => [x.type, x.value]));
  return `${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}
