"use client";

import { useActionState, useEffect, useState } from "react";
import { startAttempt, type StartState } from "./player-actions";

type Phase = "before" | "running" | "ended";
type Props = { contestId: string; phase: Phase; opensInMs: number; closesInMs: number };

// setTimeout이 받을 수 있는 가장 긴 시간(약 24.8일). 이보다 멀면 타이머를 걸지 않는다.
const MAX_TIMEOUT = 2 ** 31 - 1;

// 새 응시 시작 단추(start-attempt). 시작 전이나 끝난 뒤에는 누를 수 없게 하고 까닭을 보인다(공고 2.4절).
// 화면을 연 채로 시작 시각이 되면 단추가 켜지고, 종료 시각이 되면 꺼진다.
// 승인 문항 수(5~20개)는 응시자가 문항을 읽을 수 없어 화면에서 알 수 없으므로, 누르면 DB가 「막힘」으로 알린다.
export default function StartAttemptForm({ contestId, phase: initial, opensInMs, closesInMs }: Props) {
  const [phase, setPhase] = useState<Phase>(initial);
  const [state, action, pending] = useActionState<StartState, FormData>(startAttempt, null);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    // 0.5초 늦게 켜서 DB의 now()가 시작 시각을 넘긴 뒤에 누르게 한다
    if (opensInMs > 0 && opensInMs + 500 < MAX_TIMEOUT) {
      timers.push(setTimeout(() => setPhase("running"), opensInMs + 500));
    }
    if (closesInMs > 0 && closesInMs < MAX_TIMEOUT) {
      timers.push(setTimeout(() => setPhase("ended"), closesInMs));
    }
    return () => timers.forEach(clearTimeout);
  }, [opensInMs, closesInMs]);

  const reason =
    phase === "before"
      ? "대회가 아직 시작되지 않았습니다. 시작 시각이 되면 단추가 켜집니다."
      : phase === "ended"
        ? "대회가 끝나 새로 응시할 수 없습니다."
        : null;

  return (
    <form action={action} className="mt-3 space-y-2">
      <input type="hidden" name="contest_id" value={contestId} />
      <p className="text-sm text-zinc-600">
        응시는 한 번만 할 수 있습니다. 시작하면 5분 안에 내야 하며, 문항과 선택지의 순서는 사람마다 다릅니다.
      </p>
      <button
        data-testid="start-attempt"
        type="submit"
        disabled={phase !== "running" || pending}
        className="rounded bg-zinc-900 px-4 py-2 text-white disabled:opacity-50"
      >
        응시 시작
      </button>
      {reason ? <p className="text-sm text-zinc-600">{reason}</p> : null}
      {state?.message ? (
        <p data-testid="result" role="status" className="text-red-700">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
