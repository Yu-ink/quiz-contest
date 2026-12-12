"use client";

import { useActionState } from "react";
import type { ContestFormState, ContestValues } from "./actions";

type Props = {
  action: (prev: ContestFormState, formData: FormData) => Promise<ContestFormState>;
  contestId?: string;
  initial?: ContestValues;
  submitLabel: string;
};

// 대회 개최와 시작 전 수정에 함께 쓰는 양식(공고 2.6.3항 표지).
// 시각 칸은 datetime-local이고, 서버가 한국 시각(+09:00)으로 읽는다.
export default function ContestForm({ action, contestId, initial, submitLabel }: Props) {
  const [state, formAction, pending] = useActionState<ContestFormState, FormData>(action, null);
  // 저장에 실패하면 넣었던 값을 다시 채운다(처음에는 수정할 대회의 값)
  const v = state?.values ?? initial;

  return (
    <form action={formAction} className="mt-6 space-y-4">
      {contestId ? <input type="hidden" name="contest_id" value={contestId} /> : null}
      <label className="block">
        <span className="text-sm text-zinc-700">대회 이름(1~100자)</span>
        <input
          data-testid="contest-title"
          name="title"
          required
          maxLength={100}
          defaultValue={v?.title ?? ""}
          className="mt-1 block w-full rounded border border-zinc-300 px-3 py-2"
        />
      </label>
      <label className="block">
        <span className="text-sm text-zinc-700">시작 시각(한국 시각, 지금 이후)</span>
        <input
          data-testid="contest-starts"
          name="starts_at"
          type="datetime-local"
          required
          defaultValue={v?.startsAt ?? ""}
          className="mt-1 block rounded border border-zinc-300 px-3 py-2"
        />
      </label>
      <label className="block">
        <span className="text-sm text-zinc-700">종료 시각(한국 시각, 시작부터 6분 이상 24시간 이하)</span>
        <input
          data-testid="contest-ends"
          name="ends_at"
          type="datetime-local"
          required
          defaultValue={v?.endsAt ?? ""}
          className="mt-1 block rounded border border-zinc-300 px-3 py-2"
        />
      </label>
      <button
        data-testid="contest-save"
        type="submit"
        disabled={pending}
        className="rounded bg-zinc-900 px-4 py-2 text-white disabled:opacity-50"
      >
        {submitLabel}
      </button>
      {state?.message ? (
        <p data-testid="result" role="status" className="text-red-700">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
