import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// 앱 안 경로만 받는다(설계 4.1절 열린 리디렉션, 시험 H23).
// 1) "/"로 시작하지 않거나, 제어 문자(탭·줄바꿈 등)나 "\"가 들어 있으면 "/"로 바꾼다.
//    URL 해석은 탭·줄바꿈을 지우므로 "/\t/evil.com"이 "//evil.com"이 된다(증거 E02).
// 2) 그래도 해석한 주소의 origin이 이 앱과 다르면 "/"로 바꾼다.
function safeNext(value: string | null, origin: string): string {
  if (!value || !value.startsWith("/") || /[\u0000-\u001f\u007f\\]/.test(value)) return "/";
  try {
    const u = new URL(value, origin);
    if (u.origin !== origin) return "/";
    return u.pathname + u.search + u.hash;
  } catch {
    return "/";
  }
}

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
