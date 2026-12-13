import Link from "next/link";
import { notFound } from "next/navigation";
import { getContest } from "@/lib/contest";
import { createClient } from "@/lib/supabase/server";

type Row = { rank: number; display_name: string; score: number; elapsed: number };

// 순위표(계획 6.1, 공고 2.3절 4번, 2.6.8항). 외부인도 본다.
// DB 함수 qz_get_leaderboard가 제한 시간 안에 낸 응시만(지각·미제출 제외) 골라
// 점수 높은 순, 같으면 풀이 시간(초, 소수점 버림) 짧은 순으로 rank()를 매긴다(같으면 같은 순위, 1·1·3).
// 돌려주는 열은 순위, 이름(display_name), 점수, 풀이 시간뿐이며 이메일은 없다.
export default async function LeaderboardPage({ params }: PageProps<"/contests/[id]/leaderboard">) {
  const { id } = await params;
  const contest = await getContest(id);
  if (!contest) notFound();

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("qz_get_leaderboard", { p_contest_id: contest.id });
  const rows = (data ?? []) as Row[];

  return (
    <main>
      <h1 className="text-2xl font-bold">{contest.title}: 순위표</h1>
      <p className="mt-1">
        <Link href={`/contests/${contest.id}`} className="text-sm underline">
          대회 화면으로
        </Link>
      </p>
      <p className="mt-2 text-sm text-zinc-600">
        제한 시간(5분) 안에 낸 응시만 나옵니다. 점수가 높은 순이며, 점수가 같으면 풀이 시간이 짧은 순입니다.
      </p>
      {error ? (
        <p className="mt-4 text-red-700">순위표를 읽지 못했습니다.</p>
      ) : rows.length === 0 ? (
        <p className="mt-4 text-zinc-600">아직 순위표에 오른 응시가 없습니다.</p>
      ) : (
        <table className="mt-4 w-full border-collapse">
          <thead>
            <tr className="border-b border-zinc-300 text-left text-sm">
              <th className="py-1 pr-4">순위</th>
              <th className="py-1 pr-4">이름</th>
              <th className="py-1 pr-4">점수</th>
              <th className="py-1 pr-4">풀이 시간(초)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} data-testid="leaderboard-row" className="border-b border-zinc-200">
                <td data-testid="rank" className="py-1 pr-4">
                  {r.rank}
                </td>
                <td data-testid="name" className="py-1 pr-4">
                  {r.display_name}
                </td>
                <td data-testid="score" className="py-1 pr-4">
                  {r.score}
                </td>
                <td data-testid="elapsed" className="py-1 pr-4">
                  {r.elapsed}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
