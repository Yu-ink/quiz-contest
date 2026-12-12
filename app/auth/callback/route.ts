import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// 앱 안 경로만 받는다. "//다른도메인", "/\다른도메인" 같은 값은 "/"로 바꾼다(설계 4.1절 열린 리디렉션, 시험 H23).
function safeNext(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/";
  return value;
}

// 깃허브 인증 뒤 Supabase가 돌려보내는 곳. 받은 코드를 로그인 세션(쿠키)으로 바꾼다.
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"));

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
