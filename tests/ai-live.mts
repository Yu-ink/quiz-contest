// AI 초안 실제 호출 시험(시험 계획 R28). OpenRouter 한도를 1회 이상 쓴다.
// .env.local에서 OPENROUTER_API_KEY와 OPENROUTER_MODELS를 읽는다. 키 값은 찍지 않는다.
// 실행: node tests/ai-live.mts
import { readFileSync } from "node:fs";
import { generateDrafts, parseModels } from "../lib/ai-core.ts";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);

const source =
  "이 강은 길이가 500킬로미터이다. 이 강은 세 개의 도시를 지난다. " +
  "이 산은 높이가 1950미터로 이 섬에서 가장 높다. 이 섬의 넓이는 1800제곱킬로미터이다. " +
  "이 다리는 2010년에 완공되었다. 이 다리의 길이는 1.2킬로미터이다.";

const started = Date.now();
const r = await generateDrafts(source, {
  apiKey: env.OPENROUTER_API_KEY,
  models: parseModels(env.OPENROUTER_MODELS),
});
console.log("키 있음:", Boolean(env.OPENROUTER_API_KEY), "/ 모델:", parseModels(env.OPENROUTER_MODELS).join(", "));
console.log("걸린 시간(초):", ((Date.now() - started) / 1000).toFixed(1));
console.log("시도:", JSON.stringify(r.attempts));
if (r.ok) {
  console.log("성공 모델:", r.model, "/ 항목 수:", r.items.length);
  for (const [i, q] of r.items.entries()) {
    console.log(
      `${i + 1}. ${q.body} | 선택지 ${JSON.stringify(q.choices)} | 정답 ${q.correct} | 기준 「${q.criterion}」 | 근거가 자료에 그대로 있음: ${source.includes(q.evidence.trim()) && q.evidence.trim() !== ""} | 출처 「${q.evidenceSource}」`,
    );
  }
}
