import { redirect } from "next/navigation";
import { getMe } from "@/lib/supabase/server";
import { createContest } from "../actions";
import ContestForm from "../contest-form";

// 대회 개최(공고 2.6.3항). 출제자가 아니면 양식을 보이지 않는다.
// 화면을 건너뛰어 qz_create_contest를 바로 불러도 DB가 출제자인지 다시 본다.
export default async function NewContestPage() {
  const { userId, profile } = await getMe();
  if (!userId) redirect("/login");
  if (!profile) redirect("/onboarding");

  return (
    <main>
      <h1 className="text-2xl font-bold">대회 개최</h1>
      {profile.role === "setter" ? (
        <ContestForm action={createContest} submitLabel="저장" />
      ) : (
        <p className="mt-4 text-red-700">출제자만 대회를 열 수 있습니다.</p>
      )}
    </main>
  );
}
