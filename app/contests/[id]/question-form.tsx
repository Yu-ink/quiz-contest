"use client";

import { useActionState } from "react";
import { saveQuestion, type QuestionState } from "./actions";
import { ResultSlot, useResult } from "./result-context";

const input = "mt-1 block w-full rounded border border-zinc-300 px-3 py-2";

// 손으로 문항 넣기(공고 2.6.4~2.6.5항 표지). 저장하면 초안이 된다.
// 정답 칸은 숫자 칸이다(결정: 공고의 「넣거나 고름」 가운데 넣는 방식, 설계 4절).
export default function QuestionForm({ contestId }: { contestId: string }) {
  const setResult = useResult();
  const [state, action, pending] = useActionState<QuestionState, FormData>(async (prev, formData) => {
    setResult(null);
    const next = await saveQuestion(prev, formData);
    if (next?.message) setResult({ slot: "question", message: next.message });
    return next;
  }, null);
  const v = state?.values;

  return (
    <form action={action} className="mt-3 space-y-3">
      <input type="hidden" name="contest_id" value={contestId} />
      <label className="block">
        <span className="text-sm text-zinc-700">본문</span>
        <textarea data-testid="question-body" name="body" rows={3} defaultValue={v?.body ?? ""} className={input} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        {([1, 2, 3, 4] as const).map((n) => (
          <label key={n} className="block">
            <span className="text-sm text-zinc-700">선택지 {n}</span>
            <input
              data-testid={`question-choice-${n}`}
              name={`choice_${n}`}
              defaultValue={v?.choices[n - 1] ?? ""}
              className={input}
            />
          </label>
        ))}
      </div>
      <label className="block">
        <span className="text-sm text-zinc-700">정답(선택지 번호 1~4)</span>
        <input
          data-testid="question-correct"
          name="correct"
          type="number"
          min={1}
          max={4}
          step={1}
          inputMode="numeric"
          defaultValue={v?.correct ?? ""}
          className="mt-1 block w-24 rounded border border-zinc-300 px-3 py-2"
        />
      </label>
      <label className="block">
        <span className="text-sm text-zinc-700">
          판단 기준(「가장」, 「최초」, 「최고」, 「제일」, 「최대」, 「최소」가 있으면 필수: 무엇으로 잰 것인지, 언제 기준인지)
        </span>
        <input data-testid="question-criterion" name="criterion" defaultValue={v?.criterion ?? ""} className={input} />
      </label>
      <label className="block">
        <span className="text-sm text-zinc-700">근거 문장(위 자료에서 그대로 따온 문장)</span>
        <textarea
          data-testid="question-evidence"
          name="evidence"
          rows={2}
          defaultValue={v?.evidence ?? ""}
          className={input}
        />
      </label>
      <label className="block">
        <span className="text-sm text-zinc-700">근거의 출처(자료를 어디서 가져왔는지)</span>
        <input
          data-testid="question-evidence-source"
          name="evidence_source"
          defaultValue={v?.evidenceSource ?? ""}
          className={input}
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button
          data-testid="question-save"
          type="submit"
          disabled={pending}
          className="rounded bg-zinc-900 px-4 py-2 text-white disabled:opacity-50"
        >
          문항 저장(초안)
        </button>
        {state?.notice && !pending ? <span className="text-sm text-green-700">{state.notice}</span> : null}
      </div>
      <ResultSlot slot="question" />
    </form>
  );
}
