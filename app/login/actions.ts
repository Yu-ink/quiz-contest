"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// email: 실패한 뒤 이메일 칸에 다시 채울 값(비밀번호는 돌려주지 않는다)
export type LoginState = { message: string; email?: string } | null;

// 로그인한 사용자가 프로필(역할)을 아직 정하지 않았으면 역할 선택 화면으로 보낸다.
async function afterLogin(): Promise<never> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login?error=session");
  const { data: profile } = await supabase
    .from("qz_profiles")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  redirect(profile ? "/" : "/onboarding");
}

// 채점용 이메일·비밀번호 로그인(공고 2.6.2항, 4.2절 1번)
export async function loginWithPassword(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) {
    return { message: "막힘: 이메일과 비밀번호를 넣어 주세요", email };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    // 오류 원문(계정이 있는지 등)은 보이지 않는다
    return { message: "막힘: 이메일이나 비밀번호가 맞지 않습니다", email };
  }
  return afterLogin();
}

// 이 요청이 들어온 앱 주소. 깃허브 인증 뒤 같은 주소로 돌아오게 한다(공고 2.6.2항).
// Supabase는 Redirect URLs 허용 목록에 없는 주소로는 돌려보내지 않는다(설계 7절).
async function appOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

// 깃허브 로그인: Supabase가 만든 깃허브 인증 주소로 보낸다
export async function loginWithGithub(): Promise<void> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "github",
    options: { redirectTo: `${await appOrigin()}/auth/callback` },
  });
  if (error || !data.url) redirect("/login?error=github");
  redirect(data.url);
}

// 로그아웃(공고 2.6.2항 logout)
export async function logout(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
