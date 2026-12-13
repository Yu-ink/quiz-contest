import Link from "next/link";
import type { Contest } from "@/lib/contest";
import { createClient, type Profile } from "@/lib/supabase/server";
import { contestPhase, msUntil } from "@/lib/time";
import StartAttemptForm from "./start-attempt-form";

type Props = { contest: Contest; userId: string | null; profile: Profile | null };

// 대회 화면의 응시 부분(설계 4절). 그 대회의 출제자가 아닌 사람에게 그린다.
// 응시 전이면 start-attempt, 응시 중이면 「이어 풀기」 링크(start-attempt 아님), 제출했으면 my-answers-link.
export default async function PlayerPanel({ contest, userId, profile }: Props) {
  const box = (children: React.ReactNode) => (
    <section className="mt-8 border-t border-zinc-200 pt-6">
      <h2 className="text-lg font-semibold">응시</h2>
      {children}
    </section>
  );

  if (!userId) {
    return box(
      <p className="mt-2 text-sm">
        응시하려면{" "}
        <Link href="/login" className="underline">
          로그인
        </Link>
        하세요.
      </p>,
    );
  }
  if (!profile) {
    return box(
      <p className="mt-2 text-sm">
        응시하려면 먼저{" "}
        <Link href="/onboarding" className="underline">
          역할을 정하세요
        </Link>
        .
      </p>,
    );
  }
  if (profile.role !== "player") {
    return box(<p className="mt-2 text-sm text-zinc-600">출제자는 대회에 응시할 수 없습니다. 응시는 응시자만 합니다.</p>);
  }

  // 내 응시. RLS(qz_attempts_select_player_or_setter)로 내 행만 읽힌다.
  const supabase = await createClient();
  const { data: attempt } = await supabase
    .from("qz_attempts")
    .select("id, submitted_at, score, is_late")
    .eq("contest_id", contest.id)
    .eq("player_id", userId)
    .maybeSingle();

  if (!attempt) {
    return box(
      <StartAttemptForm
        contestId={contest.id}
        phase={contestPhase(contest.starts_at, contest.ends_at)}
        opensInMs={msUntil(contest.starts_at)}
        closesInMs={msUntil(contest.ends_at)}
      />,
    );
  }

  if (attempt.submitted_at === null) {
    return box(
      <div className="mt-2 space-y-2">
        <p className="text-sm">응시 중입니다. 제한 시간(5분)이 지나도 낼 수 있지만, 그때는 지각(0점)으로 기록됩니다.</p>
        <Link href={`/contests/${contest.id}/attempt`} className="inline-block rounded bg-zinc-900 px-4 py-2 text-white">
          이어 풀기
        </Link>
      </div>,
    );
  }

  return box(
    <div className="mt-2 space-y-2">
      <p className="text-sm">
        답안을 냈습니다. 점수 {attempt.score}점{attempt.is_late ? "(지각 제출)" : ""}.
      </p>
      <Link data-testid="my-answers-link" href={`/contests/${contest.id}/my`} className="underline">
        내 답안 보기
      </Link>
    </div>,
  );
}
