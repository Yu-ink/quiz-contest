"use client";

import { useActionState } from "react";
import { deleteQuestion, type RowActionState } from "./actions";
import { ResultSlot, useResult } from "./result-context";

// 초안 카드의 삭제 단추. 막히면 그 카드 안에 result를 보인다.
export default function DeleteQuestionButton({ questionId }: { questionId: string }) {
  const setResult = useResult();
  const slot = `delete-${questionId}`;
  const [, action, pending] = useActionState<RowActionState, FormData>(async (prev, formData) => {
    setResult(null);
    const next = await deleteQuestion(prev, formData);
    if (next?.message) setResult({ slot, message: next.message });
    return next;
  }, null);

  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm("이 문항을 지울까요? 지우면 되살릴 수 없습니다.")) e.preventDefault();
      }}
    >
      <input type="hidden" name="question_id" value={questionId} />
      <button type="submit" disabled={pending} className="rounded border border-zinc-400 px-3 py-1 text-sm disabled:opacity-50">
        삭제
      </button>
      <ResultSlot slot={slot} />
    </form>
  );
}
