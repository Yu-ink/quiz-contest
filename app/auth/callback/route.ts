import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-next";

// 깃허브 인증 뒤 Supabase가 돌려보내는 곳. 받은 코드를 로그인 세션(쿠키)으로 바꾼다.
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"), url.origin);

  if (!code) return NextResponse.redirect(new URL("/login?error=github", url.origin));

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return NextResponse.redirect(new URL("/login?error=github", url.origin));

  // 프로필(역할)이 없으면 역할을 고르는 화면으로(PRD 2절 「첫 로그인 뒤 화면에서 선택하기」)
  const { data: profile } = await supabase
    .from("qz_profiles")
    .select("user_id")
    .eq("user_id", data.user.id)
    .maybeSingle();

  return NextResponse.redirect(new URL(profile ? next : "/onboarding", url.origin));
}
