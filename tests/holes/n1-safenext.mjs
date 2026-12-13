// 보안 리뷰 N1(증거 E10): safeNext 열린 리디렉션 우회 확인. 네트워크 요청 없음.
// 파일에서 safeNext 함수 본문을 그대로 떼어 와, 넣은 값 → safeNext 결과 → 실제로 보낼 주소를 보인다.
// 실행: node tests/holes/n1-safenext.mjs <safeNext가 든 파일>
import { readFileSync } from "node:fs";
const src = readFileSync(process.argv[2], "utf8");
const m = src.match(/function safeNext\(value: string \| null, origin: string\): string \{[\s\S]*?\n\}/);
if (!m) throw new Error("safeNext를 찾지 못함: " + process.argv[2]);
const body = m[0].replace("value: string | null, origin: string): string", "value, origin)");
const safeNext = new Function(body + "; return safeNext;")();
const origin = "https://quiz-contest-ashy.vercel.app";
for (const v of ["//example.com", "/.//example.com", "/a/..//example.com", "/%2e//example.com", "/contests/abc", "/./contests"]) {
  const next = safeNext(v, origin);
  const dest = new URL(next, origin);
  console.log(JSON.stringify(v), "->", JSON.stringify(next), "-> redirect", dest.href, dest.origin === origin ? "(앱 안)" : "(다른 도메인!)");
}
