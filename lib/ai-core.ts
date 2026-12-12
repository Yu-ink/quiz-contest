// AI 문항 초안의 핵심 로직(설계 5절). 환경 변수와 fetch를 밖에서 받아 시험할 수 있게 둔다.
// 키는 이 파일에서 찍거나 돌려주지 않는다.

export type DraftItem = {
  body: string;
  choices: [string, string, string, string];
  correct: number; // 1~4
  criterion: string;
  evidence: string;
  evidenceSource: string;
};

export type Attempt = { model: string; ok: boolean; reason: string; items: number };

export type DraftResult =
  | { ok: true; model: string; items: DraftItem[]; attempts: Attempt[] }
  | { ok: false; attempts: Attempt[] };

export type DraftOptions = {
  apiKey: string | undefined;
  models: string[];
  fetchImpl?: typeof fetch;
  perModelMs?: number; // 모델마다 시간 제한
  totalMs?: number; // 전체 시간 제한
  count?: number; // 만들 문항 수
};

export const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const MAX_SOURCE_CHARS = 20000;

export function buildMessages(source: string, count: number) {
  const system = [
    "너는 4지선다 퀴즈 문항의 초안을 만드는 도우미다. 반드시 JSON만 출력한다.",
    '형식: {"questions":[{"body":"본문","choices":["선택지1","선택지2","선택지3","선택지4"],"correct":1,"criterion":"판단 기준","evidence":"근거 문장","evidence_source":"근거의 출처"}]}',
    "규칙:",
    "1. 모든 문항은 아래 자료의 내용만으로 답할 수 있어야 한다.",
    "2. evidence에는 자료에 있는 문장을 한 글자도 바꾸지 말고 그대로 복사한다(요약·번역·줄임 금지).",
    "3. choices는 서로 다른 4개이며 비어 있으면 안 된다. correct는 정답 선택지의 번호(1~4)다.",
    "4. 본문이나 선택지에 「가장」, 「최초」, 「최고」, 「제일」, 「최대」, 「최소」가 있으면 criterion에 무엇으로 잰 것인지와 언제 기준인지를 적는다. 없으면 빈 글로 둔다.",
    "5. evidence_source에는 자료에 출처가 적혀 있으면 그것을, 없으면 「대회의 자료」라고 적는다.",
    "6. 모든 글은 한국어로 쓴다.",
  ].join("\n");
  const user = `문항 ${count}개를 만들어라.\n\n[자료 시작]\n${source.slice(0, MAX_SOURCE_CHARS)}\n[자료 끝]`;
  return [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
}

// 모델의 답 글에서 JSON을 꺼낸다(코드 블록 ``` 안에 넣거나 앞뒤에 말을 붙이는 경우가 있음).
export function extractJson(text: string): unknown {
  const t = text.trim();
  try {
    return JSON.parse(t);
  } catch {
    // 아래에서 다시 시도
  }
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(t);
  if (fenced) {
    try {
      return JSON.parse(fenced[1]);
    } catch {
      // 아래에서 다시 시도
    }
  }
  const start = t.search(/[[{]/);
  const end = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]"));
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(t.slice(start, end + 1));
    } catch {
      return null;
    }
  }
  return null;
}

const str = (v: unknown) => (typeof v === "string" ? v : "");

// 형식에 맞는 항목만 남긴다. 승인 조건(근거가 자료에 있는지 등)은 여기서 거르지 않고 사람이 승인할 때 DB가 검사한다.
export function validateItems(parsed: unknown): DraftItem[] {
  const list = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === "object" && Array.isArray((parsed as { questions?: unknown }).questions)
      ? (parsed as { questions: unknown[] }).questions
      : [];
  const out: DraftItem[] = [];
  for (const raw of list) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const body = str(r.body).trim();
    const choices = Array.isArray(r.choices) ? r.choices : [];
    const correct = typeof r.correct === "string" ? Number(r.correct) : r.correct;
    if (!body || body.length > 2000) continue;
    if (choices.length !== 4 || !choices.every((c) => typeof c === "string" && c.length <= 500)) continue;
    if (typeof correct !== "number" || !Number.isInteger(correct) || correct < 1 || correct > 4) continue;
    out.push({
      body,
      choices: choices as DraftItem["choices"],
      correct,
      criterion: str(r.criterion),
      evidence: str(r.evidence),
      evidenceSource: str(r.evidence_source ?? r.evidenceSource),
    });
  }
  return out.slice(0, 20);
}

// OPENROUTER_MODELS에 적힌 순서대로 하나씩 시도하고, 쓸 수 있는 항목을 얻으면 멈춘다(강의 노트, 설계 5절).
// 실패로 보는 경우: 키나 모델이 없음, 네트워크 오류나 시간 초과, HTTP 오류, 파싱 실패, 쓸 수 있는 항목 0개.
export async function generateDrafts(source: string, opts: DraftOptions): Promise<DraftResult> {
  const attempts: Attempt[] = [];
  const doFetch = opts.fetchImpl ?? fetch;
  const perModelMs = opts.perModelMs ?? 20000;
  const deadline = Date.now() + (opts.totalMs ?? 50000);
  const count = opts.count ?? 5;

  if (!opts.apiKey) {
    attempts.push({ model: "-", ok: false, reason: "키 없음", items: 0 });
    return { ok: false, attempts };
  }
  if (opts.models.length === 0) {
    attempts.push({ model: "-", ok: false, reason: "모델 없음", items: 0 });
    return { ok: false, attempts };
  }

  for (const model of opts.models) {
    const left = deadline - Date.now();
    if (left <= 1000) {
      attempts.push({ model, ok: false, reason: "전체 시간 초과로 시도하지 않음", items: 0 });
      continue;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(perModelMs, left));
    try {
      const res = await doFetch(ENDPOINT, {
        method: "POST",
        headers: { Authorization: `Bearer ${opts.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          messages: buildMessages(source, count),
          response_format: { type: "json_object" },
          temperature: 0.3,
          max_tokens: 4000,
        }),
        signal: controller.signal,
      });
      if (!res.ok) {
        attempts.push({ model, ok: false, reason: `HTTP ${res.status}`, items: 0 });
        continue;
      }
      const data = (await res.json()) as { choices?: { message?: { content?: unknown } }[] };
      const content = data.choices?.[0]?.message?.content;
      if (typeof content !== "string" || !content.trim()) {
        attempts.push({ model, ok: false, reason: "빈 응답", items: 0 });
        continue;
      }
      const parsed = extractJson(content);
      if (parsed === null) {
        attempts.push({ model, ok: false, reason: "JSON 파싱 실패", items: 0 });
        continue;
      }
      const items = validateItems(parsed);
      if (items.length === 0) {
        attempts.push({ model, ok: false, reason: "쓸 수 있는 항목 0개", items: 0 });
        continue;
      }
      attempts.push({ model, ok: true, reason: "성공", items: items.length });
      return { ok: true, model, items, attempts };
    } catch (e) {
      const aborted = e instanceof Error && e.name === "AbortError";
      attempts.push({ model, ok: false, reason: aborted ? "시간 초과" : "네트워크 오류", items: 0 });
    } finally {
      clearTimeout(timer);
    }
  }
  return { ok: false, attempts };
}

export function parseModels(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}
