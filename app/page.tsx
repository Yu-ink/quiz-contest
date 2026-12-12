import Link from "next/link";
import { createClient, getMe } from "@/lib/supabase/server";
import { contestPhase, formatKst, PHASE_NAME } from "@/lib/time";

type ContestRow = { id: string; title: string; starts_at: string; ends_at: string };

// Supabase API는 한 번에 최대 1000행(Max rows)만 돌려주므로, 1000행씩 끝까지 이어 읽는다.
async function loadAllContests(): Promise<{ contests: ContestRow[]; error: boolean }> {
  const supabase = await createClient();
  const PAGE = 1000;
  const contests: ContestRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("qz_contests")
      .select("id, title, starts_at, ends_at")
      .order("starts_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) return { contests, error: true };
    contests.push(...((data ?? []) as ContestRow[]));
    if (!data || data.length < PAGE) return { contests, error: false };
  }
}

// 첫 화면: 대회 목록 전체(시작 전·진행 중·끝남, 쪽 나누기·개수 제한 없음, 공고 2.6.1항).
// qz_contests는 외부인(anon)도 읽을 수 있다(설계 3.3절). 출제자에게만 contest-new를 보인다.
export default async function Home() {
  const { profile } = await getMe();
  const { contests, error } = await loadAllContests();

  return (
    <main>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">대회 목록</h1>
        {profile?.role === "setter" ? (
          <Link
            data-testid="contest-new"
            href="/contests/new"
            className="rounded bg-zinc-900 px-4 py-2 text-sm text-white"
          >
            대회 개최
          </Link>
        ) : null}
      </div>

      {error ? (
        <p className="mt-4 text-red-700">대회 목록을 불러오지 못했습니다. 잠시 뒤 새로 고침해 주세요.</p>
      ) : contests.length === 0 ? (
        <p className="mt-4 text-zinc-600">아직 열린 대회가 없습니다.</p>
      ) : (
        <ul className="mt-4 divide-y divide-zinc-200 border-y border-zinc-200">
          {contests.map((c) => {
            const phase = contestPhase(c.starts_at, c.ends_at);
            return (
              <li key={c.id} className="py-3">
                <Link data-testid="contest-link" href={`/contests/${c.id}`} className="font-semibold underline">
                  {c.title}
                </Link>
                <p className="mt-1 text-sm text-zinc-600">
                  <span className="mr-2 rounded bg-zinc-100 px-2 py-0.5">{PHASE_NAME[phase]}</span>
                  {formatKst(c.starts_at)} ~ {formatKst(c.ends_at)}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
