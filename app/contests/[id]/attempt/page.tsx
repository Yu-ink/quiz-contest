import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getContest } from "@/lib/contest";
import { blockedMessage, createClient, getMe } from "@/lib/supabase/server";
import AttemptForm, { type AttemptQuestion } from "./attempt-form";

type Attempt = {
  attempt_id: string;
  remaining_seconds: number;
  submitted: boolean;
  leave_count: number;
  questions: AttemptQuestion[];
};

// 응시 화면(설계 4절, 공고 2.6.6항). 내 응시의 문항 전체를 한 화면에 섞인 순서로 보인다.
// 문항과 섞인 선택지 글은 DB 함수 qz_get_attempt가 내 응시에 대해서만 준다(정답과 원래 번호는 주지 않음).
// 새로 고침하거나 다시 들어와도 같은 응시와 같은 순서가 나온다(순서는 qz_attempt_items에 저장됨).
export default async function AttemptPage({ params }: PageProps<"/contests/[id]/attempt">) {
  const { id } = await params;
  const contest = await getContest(id);
  if (!contest) notFound();

  const { userId } = await getMe();
  if (!userId) redirect("/login");

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("qz_get_attempt", { p_contest_id: contest.id });
  if (error) {
    return (
      <main>
        <h1 className="text-2xl font-bold">{contest.title}</h1>
        <p data-testid="result" role="status" className="mt-4 text-red-700">
          {blockedMessage(error.message, "막힘: 응시를 열지 못했습니다")}
        </p>
        <p className="mt-3">
          <Link href={`/contests/${contest.id}`} className="underline">
            대회 화면으로
          </Link>
        </p>
      </main>
    );
  }
  const attempt = data as Attempt;
  // 이미 낸 응시는 고칠 수 없으므로 내 답안 화면으로 보낸다
  if (attempt.submitted) redirect(`/contests/${contest.id}/my`);

  return (
    <main>
      <h1 className="text-2xl font-bold">{contest.title}</h1>
      <p className="mt-1 text-sm text-zinc-600">
        문항 {attempt.questions.length}개. 제한 시간은 응시를 시작한 때부터 5분이며, 서버 시각으로 판단합니다.
      </p>
      <AttemptForm
        contestId={contest.id}
        attemptId={attempt.attempt_id}
        remainingSeconds={attempt.remaining_seconds}
        leaveCount={attempt.leave_count}
        questions={attempt.questions}
      />
    </main>
  );
}
