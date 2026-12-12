import Link from "next/link";
import { getMe } from "@/lib/supabase/server";
import { logout } from "./login/actions";

const ROLE_NAME = { setter: "출제자", player: "응시자" } as const;

// 모든 화면 위: 로그인 상태면 이름·역할과 로그아웃 단추(logout), 아니면 로그인 링크
export default async function SiteHeader() {
  const { userId, profile } = await getMe();

  return (
    <header className="border-b border-zinc-200">
      <div className="mx-auto flex w-full max-w-3xl items-center justify-between px-4 py-3">
        <Link href="/" className="font-bold">
          공정한 퀴즈 대회
        </Link>
        {userId ? (
          <div className="flex items-center gap-3 text-sm">
            {profile ? (
              <span>
                {profile.display_name} ({ROLE_NAME[profile.role]})
              </span>
            ) : (
              <Link href="/onboarding" className="underline">
                역할 정하기
              </Link>
            )}
            <form action={logout}>
              <button data-testid="logout" type="submit" className="rounded border border-zinc-400 px-3 py-1">
                로그아웃
              </button>
            </form>
          </div>
        ) : (
          <Link href="/login" className="text-sm underline">
            로그인
          </Link>
        )}
      </div>
    </header>
  );
}
