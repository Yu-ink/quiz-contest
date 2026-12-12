"use client";

import { useActionState } from "react";
import { loginWithGithub, loginWithPassword, type LoginState } from "./actions";

export default function LoginForm({ initialMessage }: { initialMessage: string | null }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(
    loginWithPassword,
    initialMessage ? { message: initialMessage } : null,
  );

  return (
    <div className="mt-6 space-y-8">
      <form action={action} className="space-y-3">
        <h2 className="text-lg font-semibold">이메일로 로그인</h2>
        <label className="block">
          <span className="text-sm text-zinc-700">이메일</span>
          <input
            data-testid="login-email"
            name="email"
            type="email"
            autoComplete="username"
            defaultValue={state?.email ?? ""}
            required
            className="mt-1 block w-full rounded border border-zinc-300 px-3 py-2"
          />
        </label>
        <label className="block">
          <span className="text-sm text-zinc-700">비밀번호</span>
          <input
            data-testid="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="mt-1 block w-full rounded border border-zinc-300 px-3 py-2"
          />
        </label>
        <button
          data-testid="login-submit"
          type="submit"
          disabled={pending}
          className="rounded bg-zinc-900 px-4 py-2 text-white disabled:opacity-50"
        >
          로그인
        </button>
      </form>

      <form action={loginWithGithub}>
        <h2 className="text-lg font-semibold">깃허브로 로그인</h2>
        <button
          data-testid="login-github"
          type="submit"
          className="mt-3 rounded border border-zinc-900 px-4 py-2"
        >
          깃허브로 로그인
        </button>
      </form>

      {state?.message ? (
        <p data-testid="result" role="status" className="text-red-700">
          {state.message}
        </p>
      ) : null}
    </div>
  );
}
