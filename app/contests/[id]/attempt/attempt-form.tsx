"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { recordLeave, submitAnswers } from "../player-actions";

export type AttemptQuestion = { position: number; body: string; choices: string[] };

type Props = {
  contestId: string;
  attemptId: string;
  remainingSeconds: number;
  leaveCount: number;
  questions: AttemptQuestion[];
};

function clock(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}분 ${String(s).padStart(2, "0")}초`;
}

// 응시 화면의 문항과 제출(설계 4절).
// - 문항마다 attempt-question, 그 안에 answer-choice(라디오) 4개(공고 2.6.6항).
// - 남은 시간은 서버가 준 값에서 세어 내려가는 안내일 뿐이고, 지각 판정은 DB가 now()로 한다.
// - 제한 시간이 지나도 선택지와 제출 단추를 끄지 않는다(지각 제출은 접수, 공고 2.2절 5번).
// - 화면 이탈(다른 탭·창으로 옮김)을 세어 DB에 1씩 기록한다. 막지는 않는다(공고 2.2절 8번).
export default function AttemptForm({ contestId, attemptId, remainingSeconds, leaveCount, questions }: Props) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [left, setLeft] = useState(remainingSeconds);
  const [leaves, setLeaves] = useState(leaveCount);
  const [result, setResult] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [pending, startTransition] = useTransition();
  const away = useRef(false);

  // 남은 시간 안내(1초마다)
  useEffect(() => {
    const t0 = Date.now();
    const timer = setInterval(() => {
      setLeft(Math.max(0, remainingSeconds - Math.floor((Date.now() - t0) / 1000)));
    }, 500);
    return () => clearInterval(timer);
  }, [remainingSeconds]);

  // 화면 이탈 기록. 한 번 벗어날 때 blur와 visibilitychange(hidden)가 함께 와도 1번만 센다.
  // 화면이 다시 보이고 창에 초점이 돌아오면 다음 이탈을 셀 준비를 한다.
  useEffect(() => {
    if (submitted) return;
    const leave = () => {
      if (away.current) return;
      away.current = true;
      recordLeave(attemptId).then((n) => {
        if (typeof n === "number") setLeaves(n);
      });
    };
    const back = () => {
      if (document.visibilityState === "visible" && document.hasFocus()) away.current = false;
    };
    const onVisibility = () => (document.visibilityState === "hidden" ? leave() : back());
    window.addEventListener("blur", leave);
    window.addEventListener("focus", back);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", leave);
      window.removeEventListener("focus", back);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [attemptId, submitted]);

  const submit = () => {
    startTransition(async () => {
      const r = await submitAnswers(attemptId, answers);
      setResult(r.message);
      if (r.submitted) setSubmitted(true);
    });
  };

  return (
    <div className="mt-4 space-y-6">
      <div className="sticky top-0 z-10 space-y-1 border-b border-zinc-200 bg-white py-2 text-sm">
        {left > 0 ? (
          <p>
            남은 시간: <strong>{clock(left)}</strong>
          </p>
        ) : (
          <p className="font-semibold text-red-700">
            제한 시간이 지났습니다. 지금 내면 지각(0점)으로 기록됩니다.
          </p>
        )}
        <p className="text-zinc-600">
          응시 화면을 {leaves}번 벗어났습니다. 이 횟수는 출제자에게 보입니다.
        </p>
      </div>

      <ol className="space-y-6">
        {questions.map((q) => (
          <li key={q.position} data-testid="attempt-question" className="rounded border border-zinc-200 p-4">
            <p className="font-medium">
              {q.position}. {q.body}
            </p>
            <div className="mt-2 space-y-1">
              {q.choices.map((choice, i) => {
                const slot = i + 1;
                // 표지는 라디오와 선택지 글을 함께 감싼 label에 둔다(증거 E07).
                // 그래야 표지 요소에 선택지 글이 들어 있어 글로 찾을 수 있고, label을 누르면 안의 라디오가 골라진다.
                // 자리 번호 「1)」은 label 밖에 두어, 표지 요소의 글이 선택지 글과 똑같게 한다(증거 E11).
                return (
                  <div key={slot} className="flex items-center gap-2">
                    <span aria-hidden="true" className="w-5 text-zinc-500">
                      {slot})
                    </span>
                    <label data-testid="answer-choice" className="flex cursor-pointer items-center gap-2">
                      <input
                        type="radio"
                        name={`q-${q.position}`}
                        value={slot}
                        checked={answers[q.position] === slot}
                        onChange={() => setAnswers((a) => ({ ...a, [q.position]: slot }))}
                        disabled={submitted}
                      />
                      <span>{choice}</span>
                    </label>
                  </div>
                );
              })}
            </div>
          </li>
        ))}
      </ol>

      <div className="space-y-2">
        <button
          data-testid="submit-answers"
          type="button"
          onClick={submit}
          disabled={pending || submitted}
          className="rounded bg-zinc-900 px-4 py-2 text-white disabled:opacity-50"
        >
          답안 내기
        </button>
        {pending ? <p className="text-sm text-zinc-600">내는 중…</p> : null}
        {result ? (
          <p data-testid="result" role="status" className={submitted ? "text-green-800" : "text-red-700"}>
            {result}
          </p>
        ) : null}
        {submitted ? (
          <p>
            <Link href={`/contests/${contestId}/my`} className="underline">
              내 답안 보기
            </Link>
          </p>
        ) : null}
      </div>
    </div>
  );
}
