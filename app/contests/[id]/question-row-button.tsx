"use client";

import { useActionState } from "react";
import { approveQuestion, deleteQuestion, type RowActionState, unapproveQuestion } from "./actions";
import { useResult } from "./result-context";

const KINDS = {
  approve: {
    action: approveQuestion,
    label: "승인",
    testid: "question-approve",
    className: "rounded bg-green-700 px-3 py-1 text-sm text-white disabled:opacity-50",
    confirm: null,
  },
  unapprove: {
    action: unapproveQuestion,
    label: "승인 취소",
    testid: "question-unapprove",
    className: "rounded border border-zinc-400 px-3 py-1 text-sm disabled:opacity-50",
    confirm: null,
  },
  delete: {
    action: deleteQuestion,
    label: "삭제",
    testid: undefined,
    className: "rounded border border-red-400 px-3 py-1 text-sm text-red-700 disabled:opacity-50",
    confirm: "이 문항을 지울까요? 지우면 되살릴 수 없습니다.",
  },
} as const;

// 문항 카드 안의 단추(승인, 승인 취소, 삭제). 막히면 같은 카드 안의 result 자리(q-문항id)에 「막힘」을 보인다.
export default function QuestionRowButton({ kind, questionId }: { kind: keyof typeof KINDS; questionId: string }) {
  const k = KINDS[kind];
  const setResult = useResult();
  const [, action, pending] = useActionState<RowActionState, FormData>(async (prev, formData) => {
    setResult(null); // 앞선 안내가 새 결과로 읽히지 않게 먼저 지운다
    const next = await k.action(prev, formData);
    if (next?.message) setResult({ slot: `q-${questionId}`, message: next.message });
    return next;
  }, null);

  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (k.confirm && !window.confirm(k.confirm)) e.preventDefault();
      }}
    >
      <input type="hidden" name="question_id" value={questionId} />
      <button data-testid={k.testid} type="submit" disabled={pending} className={k.className}>
        {k.label}
      </button>
    </form>
  );
}
