import { blockedMessage, createClient } from "@/lib/supabase/server";
import { formatKstSeconds } from "@/lib/time";

type Row = {
  display_name: string;
  started_at: string;
  submitted_at: string | null;
  is_late: boolean | null;
  score: number | null;
  leave_count: number;
};

// 출제자의 응시 목록(계획 6.2, 공고 2.2절 8번, 2.6.6항 leave-count).
// qz_profiles는 본인 행만 읽히므로 응시자 이름은 DB 함수 qz_get_attempt_list가 준다.
// 그 함수는 이 대회의 출제자인지 auth.uid()로 확인하고, 이메일·user_id·역할은 돌려주지 않는다.
export default async function AttemptList({ contestId }: { contestId: string }) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("qz_get_attempt_list", { p_contest_id: contestId });

  return (
    <section className="mt-8">
      <h3 className="font-semibold">응시 목록</h3>
      <p className="mt-1 text-sm text-zinc-600">
        시작한 순서입니다. 「화면 이탈」은 응시 중 다른 탭이나 창으로 옮겨 간 횟수이며 점수에는 영향이 없습니다.
      </p>
      {error ? (
        <p className="mt-2 text-sm text-red-700">{blockedMessage(error.message, "응시 목록을 읽지 못했습니다")}</p>
      ) : (data as Row[]).length === 0 ? (
        <p className="mt-2 text-sm text-zinc-600">아직 응시가 없습니다.</p>
      ) : (
        <table className="mt-3 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-zinc-300 text-left">
              <th className="py-1 pr-3">이름</th>
              <th className="py-1 pr-3">시작(KST)</th>
              <th className="py-1 pr-3">제출(KST)</th>
              <th className="py-1 pr-3">상태</th>
              <th className="py-1 pr-3">점수</th>
              <th className="py-1 pr-3">화면 이탈</th>
            </tr>
          </thead>
          <tbody>
            {(data as Row[]).map((r) => (
              <tr key={`${r.started_at}-${r.display_name}`} className="border-b border-zinc-200">
                <td className="py-1 pr-3">{r.display_name}</td>
                <td className="py-1 pr-3">{formatKstSeconds(r.started_at)}</td>
                <td className="py-1 pr-3">{r.submitted_at ? formatKstSeconds(r.submitted_at) : "-"}</td>
                <td className="py-1 pr-3">{r.submitted_at === null ? "응시 중·미제출" : r.is_late ? "지각" : "제출"}</td>
                <td className="py-1 pr-3">{r.score ?? "-"}</td>
                <td className="py-1 pr-3" data-testid="leave-count">
                  {r.leave_count}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
