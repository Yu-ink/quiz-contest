"use client";

import { useActionState } from "react";
import { saveSource, type SourceState } from "./actions";
import { ResultSlot, useResult } from "./result-context";

type Props = { contestId: string; initialText: string; editable: boolean };

// 대회의 자료 칸(source-text)과 저장 단추(source-save). 시작 뒤에는 읽기만 한다.
export default function SourceForm({ contestId, initialText, editable }: Props) {
  const setResult = useResult();
  const [state, action, pending] = useActionState<SourceState, FormData>(async (prev, formData) => {
    setResult(null); // 앞선 안내가 새 결과로 읽히지 않게 먼저 지운다
    const next = await saveSource(prev, formData);
    if (next?.message) setResult({ slot: "source", message: next.message });
    return next;
  }, null);
  const text = state?.sourceText ?? initialText;

  return (
    <form action={action} className="mt-3 space-y-2">
      <input type="hidden" name="contest_id" value={contestId} />
      <textarea
        data-testid="source-text"
        name="source_text"
        rows={8}
        defaultValue={text}
        readOnly={!editable}
        placeholder="문항의 근거가 될 글을 붙여 넣으세요. 근거 문장은 이 글에 그대로 있어야 승인할 수 있습니다."
        className="block w-full rounded border border-zinc-300 px-3 py-2 read-only:bg-zinc-50"
      />
      {editable ? (
        <div className="flex flex-wrap items-center gap-3">
          <button
            data-testid="source-save"
            type="submit"
            disabled={pending}
            className="rounded bg-zinc-900 px-4 py-2 text-white disabled:opacity-50"
          >
            자료 저장
          </button>
          {state?.notice && !pending ? <span className="text-sm text-green-700">{state.notice}</span> : null}
        </div>
      ) : null}
      <ResultSlot slot="source" />
    </form>
  );
}
