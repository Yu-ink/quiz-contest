"use client";

import { useActionState } from "react";
import { saveProfile, type OnboardingState } from "./actions";

export default function OnboardingForm() {
  const [state, action, pending] = useActionState<OnboardingState, FormData>(saveProfile, null);

  return (
    <form action={action} className="mt-6 space-y-4">
      <label className="block">
        <span className="text-sm text-zinc-700">표시 이름(순위표에 보입니다, 1~40자)</span>
        <input
          name="display_name"
          required
          maxLength={40}
          className="mt-1 block w-full rounded border border-zinc-300 px-3 py-2"
        />
      </label>

      <fieldset>
        <legend className="text-sm text-zinc-700">역할</legend>
        <label className="mr-6 inline-flex items-center gap-2">
          <input type="radio" name="role" value="setter" required /> 출제자(대회를 열고 문항을 냄)
        </label>
        <label className="inline-flex items-center gap-2">
          <input type="radio" name="role" value="player" /> 응시자(대회에 응시함)
        </label>
      </fieldset>

      <p className="font-semibold text-red-700">역할은 한 번 정하면 바꿀 수 없습니다.</p>

      <button type="submit" disabled={pending} className="rounded bg-zinc-900 px-4 py-2 text-white disabled:opacity-50">
        정하기
      </button>

      {state?.message ? (
        <p data-testid="result" role="status" className="text-red-700">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
