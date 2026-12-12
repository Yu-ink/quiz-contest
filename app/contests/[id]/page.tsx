import Link from "next/link";
import { notFound } from "next/navigation";
import { getContest } from "@/lib/contest";
import { getMe } from "@/lib/supabase/server";
import { contestPhase, formatKst, PHASE_NAME } from "@/lib/time";

// 대회 화면(설계 4절). 이름, 시작·종료 시각(KST), 순위표 링크는 누구나 본다.
// 출제자 부분(자료, 문항, 승인, 응시 목록)과 응시자 부분은 다음 기능에서 채운다.
export default async function ContestPage({ params }: PageProps<"/contests/[id]">) {
  const { id } = await params;
  const contest = await getContest(id);
  if (!contest) notFound();

  const { userId } = await getMe();
  const isOwner = userId !== null && userId === contest.setter_id;
  const phase = contestPhase(contest.starts_at, contest.ends_at);

  return (
    <main>
      <h1 className="text-2xl font-bold">{contest.title}</h1>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-zinc-600">상태</dt>
        <dd>{PHASE_NAME[phase]}</dd>
        <dt className="text-zinc-600">시작</dt>
        <dd>{formatKst(contest.starts_at)}</dd>
        <dt className="text-zinc-600">종료</dt>
        <dd>{formatKst(contest.ends_at)}</dd>
      </dl>
      <p className="mt-3">
        <Link data-testid="leaderboard-link" href={`/contests/${contest.id}/leaderboard`} className="underline">
          순위표
        </Link>
      </p>

      {isOwner ? (
        <section className="mt-8 border-t border-zinc-200 pt-6">
          <h2 className="text-lg font-semibold">출제자 메뉴</h2>
          {phase === "before" ? (
            <p className="mt-2">
              <Link href={`/contests/${contest.id}/edit`} className="underline">
                대회 이름과 시각 고치기
              </Link>
            </p>
          ) : (
            <p className="mt-2 text-zinc-600">대회가 시작되어 이름과 시각, 문항을 고칠 수 없습니다.</p>
          )}
        </section>
      ) : null}
    </main>
  );
}
