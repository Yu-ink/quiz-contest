import { redirect } from "next/navigation";
import { getMe } from "@/lib/supabase/server";
import OnboardingForm from "./onboarding-form";

// 첫 로그인 뒤 역할 선택(PRD 2절 결정). 프로필이 이미 있으면 이 화면을 보이지 않는다.
// 화면을 건너뛰어 qz_set_profile을 다시 불러도 DB가 막는다(시험 R01).
export default async function OnboardingPage() {
  const { userId, profile } = await getMe();
  if (!userId) redirect("/login");
  if (profile) redirect("/");

  return (
    <main>
      <h1 className="text-2xl font-bold">역할 정하기</h1>
      <p className="mt-2 text-zinc-600">처음 로그인했습니다. 표시 이름과 역할을 정해 주세요.</p>
      <OnboardingForm />
    </main>
  );
}
