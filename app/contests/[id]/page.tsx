import Link from "next/link";
import { notFound } from "next/navigation";
import { getContest } from "@/lib/contest";
import { getMe } from "@/lib/supabase/server";
import { contestPhase, formatKst, PHASE_NAME } from "@/lib/time";
import PlayerPanel from "./player-panel";
import SetterPanel from "./setter-panel";

// 이 화면의 Server Action(AI 초안 포함)의 실행 시간 제한(초). AI 호출 전체 제한 50초에 DB 저장 여유를 더함(설계 5절).
// Next.js 문서: route-segment-config/maxDuration.md 「Server Actions」
export const maxDuration = 60;

// 대회 화면(설계 4절). 이름, 시작·종료 시각(KST), 순위표 링크는 누구나 본다.
// 그 대회의 출제자에게는 출제자 부분(setter-panel)을, 그 밖의 사람에게는 응시 부분(player-panel)을 더 그린다.
export default async function ContestPage({ params }: PageProps<"/contests/[id]">) {
  const { id } = await params;
  const contest = await getContest(id);
  if (!contest) notFound();

  const { userId, profile } = await getMe();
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
        <SetterPanel contest={contest} before={phase === "before"} />
      ) : (
        <PlayerPanel contest={contest} userId={userId} profile={profile} />
      )}
    </main>
  );
}
