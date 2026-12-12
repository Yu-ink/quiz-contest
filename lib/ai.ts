import "server-only";
import { generateDrafts, parseModels, type DraftResult } from "./ai-core";

// 서버에서만 키를 읽는다(NEXT_PUBLIC_을 붙이지 않음, 설계 2절). 키는 로그나 안내에 찍지 않는다.
export function makeDrafts(source: string): Promise<DraftResult> {
  return generateDrafts(source, {
    apiKey: process.env.OPENROUTER_API_KEY,
    models: parseModels(process.env.OPENROUTER_MODELS),
  });
}
