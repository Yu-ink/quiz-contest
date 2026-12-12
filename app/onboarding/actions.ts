"use server";

import { redirect } from "next/navigation";
import { blockedMessage, createClient } from "@/lib/supabase/server";

export type OnboardingState = { message: string } | null;

// 표시 이름과 역할을 한 번 정한다. 검사(로그인, 이미 정했는지, 역할 값, 이름 길이)는
// DB 함수 qz_set_profile이 한다(설계 3.4절). 여기서 화면 값만 믿고 넘기지 않는다.
export async function saveProfile(_prev: OnboardingState, formData: FormData): Promise<OnboardingState> {
  const displayName = String(formData.get("display_name") ?? "");
  const role = String(formData.get("role") ?? "");

  const supabase = await createClient();
  const { error } = await supabase.rpc("qz_set_profile", {
    p_display_name: displayName,
    p_role: role,
  });
  if (error) {
    return { message: blockedMessage(error.message, "막힘: 역할을 저장하지 못했습니다. 다시 로그인해 주세요") };
  }
  redirect("/");
}
