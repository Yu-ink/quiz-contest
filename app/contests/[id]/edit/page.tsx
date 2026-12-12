import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getContest } from "@/lib/contest";
import { getMe } from "@/lib/supabase/server";
import { contestPhase, toKstInputValue } from "@/lib/time";
import { updateContest } from "../../actions";
import ContestForm from "../../contest-form";

// 시작 전 대회 수정(공고 2.2절 3번). 그 대회의 출제자에게만 양식을 보인다.
// 시작 뒤에는 양식을 숨기고, 화면을 건너뛰어 불러도 qz_update_contest가 막는다.
export default async function EditContestPage({ params }: PageProps<"/contests/[id]/edit">) {
  const { id } = await params;
  const contest = await getContest(id);
  if (!contest) notFound();

  const { userId } = await getMe();
  if (!userId) redirect("/login");
  const isOwner = userId === contest.setter_id;
  const before = contestPhase(contest.starts_at, contest.ends_at) === "before";

  return (
    <main>
      <h1 className="text-2xl font-bold">대회 고치기</h1>
      {!isOwner ? (
        <p className="mt-4 text-red-700">이 대회의 출제자만 고칠 수 있습니다.</p>
      ) : !before ? (
        <p className="mt-4 text-red-700">대회가 시작되어 고칠 수 없습니다.</p>
      ) : (
        <ContestForm
          action={updateContest}
          contestId={contest.id}
          initial={{
            title: contest.title,
            startsAt: toKstInputValue(contest.starts_at),
            endsAt: toKstInputValue(contest.ends_at),
          }}
          submitLabel="고친 내용 저장"
        />
      )}
      <p className="mt-6">
        <Link href={`/contests/${contest.id}`} className="underline">
          대회 화면으로
        </Link>
      </p>
    </main>
  );
}
