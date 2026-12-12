// AI 초안 로직 시험(시험 계획 R35 다음 모델로 넘어감, R36 모두 실패). 가짜 fetch를 써서 OpenRouter 한도를 쓰지 않는다.
// 실행: node --test tests/ai-core.test.mts
import assert from "node:assert/strict";
import { test } from "node:test";
import { extractJson, generateDrafts, validateItems } from "../lib/ai-core.ts";

const GOOD = {
  questions: [
    {
      body: "이 강의 길이는?",
      choices: ["100km", "300km", "500km", "700km"],
      correct: 3,
      criterion: "",
      evidence: "이 강은 길이가 500킬로미터이다.",
      evidence_source: "대회의 자료",
    },
  ],
};

const reply = (status: number, content: unknown) =>
  new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status });

// 모델 이름에 따라 다르게 답하는 가짜 fetch. 불린 모델 이름을 calls에 남긴다.
function fakeFetch(byModel: Record<string, (signal: AbortSignal) => Promise<Response>>, calls: string[]) {
  return (async (_url: string, init: RequestInit) => {
    const model = JSON.parse(String(init.body)).model as string;
    calls.push(model);
    return byModel[model](init.signal as AbortSignal);
  }) as unknown as typeof fetch;
}

test("R35: 앞 모델이 HTTP 429면 다음 모델로 넘어가고, 성공하면 멈춘다", async () => {
  const calls: string[] = [];
  const r = await generateDrafts("자료", {
    apiKey: "test-key",
    models: ["m1", "m2", "m3"],
    fetchImpl: fakeFetch(
      {
        m1: async () => new Response("rate limited", { status: 429 }),
        m2: async () => reply(200, JSON.stringify(GOOD)),
        m3: async () => reply(200, JSON.stringify(GOOD)),
      },
      calls,
    ),
  });
  console.log("R35", JSON.stringify(r.attempts));
  assert.equal(r.ok, true);
  assert.deepEqual(calls, ["m1", "m2"]);
  if (r.ok) {
    assert.equal(r.model, "m2");
    assert.equal(r.items.length, 1);
  }
});

test("R36: 모든 모델이 실패하면(시간 초과, 네트워크 오류, 파싱 실패, 항목 0개) ok=false", async () => {
  const calls: string[] = [];
  const r = await generateDrafts("자료", {
    apiKey: "test-key",
    models: ["slow", "down", "prose", "empty"],
    perModelMs: 100,
    fetchImpl: fakeFetch(
      {
        slow: (signal) =>
          new Promise((_, reject) =>
            signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" }))),
          ),
        down: async () => {
          throw new TypeError("fetch failed");
        },
        prose: async () => reply(200, "죄송하지만 만들 수 없습니다."),
        empty: async () => reply(200, JSON.stringify({ questions: [{ body: "선택지가 3개", choices: ["a", "b", "c"], correct: 1 }] })),
      },
      calls,
    ),
  });
  console.log("R36", JSON.stringify(r.attempts));
  assert.equal(r.ok, false);
  assert.deepEqual(calls, ["slow", "down", "prose", "empty"]);
  assert.deepEqual(
    r.attempts.map((a) => a.reason),
    ["시간 초과", "네트워크 오류", "JSON 파싱 실패", "쓸 수 있는 항목 0개"],
  );
});

test("키나 모델이 없으면 부르지 않고 실패", async () => {
  const calls: string[] = [];
  const noKey = await generateDrafts("자료", { apiKey: "", models: ["m1"], fetchImpl: fakeFetch({}, calls) });
  const noModel = await generateDrafts("자료", { apiKey: "k", models: [], fetchImpl: fakeFetch({}, calls) });
  console.log("키·모델 없음", JSON.stringify(noKey.attempts), JSON.stringify(noModel.attempts));
  assert.equal(noKey.ok, false);
  assert.equal(noModel.ok, false);
  assert.deepEqual(calls, []);
});

test("코드 블록에 싼 JSON과 배열 형식도 읽고, 형식이 틀린 항목은 버린다", () => {
  const parsed = extractJson("다음과 같습니다.\n```json\n" + JSON.stringify(GOOD.questions) + "\n```");
  assert.equal(validateItems(parsed).length, 1);
  const mixed = validateItems({
    questions: [
      GOOD.questions[0],
      { ...GOOD.questions[0], correct: 5 },
      { ...GOOD.questions[0], body: "   " },
      { ...GOOD.questions[0], choices: ["a", "b", "c", 4] },
      { ...GOOD.questions[0], correct: "2" },
    ],
  });
  assert.equal(mixed.length, 2);
  assert.equal(mixed[1].correct, 2);
});
