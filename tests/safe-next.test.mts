// safeNext 시험(시험 계획 H23, 증거 E02·E10). 네트워크 요청 없음.
// 실행: node --test tests/safe-next.test.mts
import assert from "node:assert/strict";
import { test } from "node:test";
import { safeNext } from "../lib/safe-next.ts";

const ORIGIN = "https://quiz-contest-ashy.vercel.app";
// 부르는 쪽(app/auth/callback/route.ts 끝 줄)처럼 다시 해석해 실제로 보낼 주소를 만든다.
const dest = (v: string | null) => new URL(safeNext(v, ORIGIN), ORIGIN);

test("다른 도메인으로 가는 값은 모두 / (E02·E10)", () => {
  for (const v of [
    "//example.com", "https://example.com", "/\\example.com", "/\t/example.com", "/%09/example.com",
    "/.//example.com", "/a/..//example.com", "/%2e//example.com", "/././/example.com", "/a/b/../..//example.com",
    "example.com", "", null,
  ]) {
    assert.equal(dest(v).origin, ORIGIN, JSON.stringify(v));
    if (v !== "/%09/example.com") assert.equal(safeNext(v, ORIGIN), "/", JSON.stringify(v));
  }
});

test("앱 안 경로는 그대로(정리만 함)", () => {
  assert.equal(safeNext("/contests/abc", ORIGIN), "/contests/abc");
  assert.equal(safeNext("/./contests", ORIGIN), "/contests");
  assert.equal(safeNext("/contests?x=1#y", ORIGIN), "/contests?x=1#y");
  assert.equal(safeNext("/", ORIGIN), "/");
});
