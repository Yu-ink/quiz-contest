"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

// 대회 화면의 출제자 부분에는 양식이 여러 개(자료, 문항, 승인, AI 초안) 있지만,
// 채점 표지 result는 한 화면에 하나만 있어야 한다(설계 1절: 같은 표지가 겹치면 엉뚱한 요소를 잡음).
// 그래서 결과 안내를 한 곳에 두고, 마지막으로 누른 양식 옆에만 그린다.
type Result = { slot: string; message: string } | null;

const Ctx = createContext<{ result: Result; set: (r: Result) => void } | null>(null);

export function ResultProvider({ children }: { children: ReactNode }) {
  const [result, setResult] = useState<Result>(null);
  const set = useCallback((r: Result) => setResult(r), []);
  return <Ctx.Provider value={{ result, set }}>{children}</Ctx.Provider>;
}

export function useResult() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("ResultProvider 안에서 써야 합니다");
  return ctx.set;
}

// 「막힘」, 「실패」 안내만 result로 보인다. 성공 안내는 표지 없이 따로 보인다(notice).
export function ResultSlot({ slot }: { slot: string }) {
  const ctx = useContext(Ctx);
  if (!ctx?.result || ctx.result.slot !== slot) return null;
  return (
    <p data-testid="result" role="status" className="mt-2 text-red-700">
      {ctx.result.message}
    </p>
  );
}
