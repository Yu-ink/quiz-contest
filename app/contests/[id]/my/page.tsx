import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getContest } from "@/lib/contest";
import { blockedMessage, createClient, getMe } from "@/lib/supabase/server";
import { formatKst } from "@/lib/time";

type Row = { position: number; body: string; my_choice: string | null; correct_choice?: string; is_correct?: boolean };
type MyAnswers = {
  score: number;
  is_late: boolean;
  elapsed_seconds: number;
  revealed: boolean;
  reveal_at: string;
  rows: Row[];
};

// 내 답안 화면(설계 4절, 공고 2.6.7항). DB 함수 qz_get_my_answers가 제출한 내 응시만 준다.
// 정답과 맞고 틀림은 정답 공개 시각(종료 + 5분)이 지난 뒤에만 DB가 넣어 준다.
// 공개 전에는 my-answer-row 안에 정답이나 맞고 틀림에 관한 글을 두지 않는다.
export default async function MyAnswersPage({ params }: PageProps<"/contests/[id]/my">) {
  const { id } = await params;
  const contest = await getContest(id);
  if (!contest) notFound();

  const { userId } = await getMe();
  if (!userId) redirect("/login");

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("qz_get_my_answers", { p_contest_id: contest.id });

  return (
    <main>
      <h1 className="text-2xl font-bold">{contest.title}: 내 답안</h1>
      <p className="mt-1">
        <Link href={`/contests/${contest.id}`} className="text-sm underline">
          대회 화면으로
        </Link>
      </p>
      {error ? (
        <p role="status" className="mt-4 text-red-700">
          {blockedMessage(error.message, "막힘: 내 답안을 열지 못했습니다")}
        </p>
      ) : (
        <MyAnswersView answers={data as MyAnswers} />
      )}
    </main>
  );
}

function MyAnswersView({ answers }: { answers: MyAnswers }) {
  return (
    <section data-testid="my-answers" className="mt-4 space-y-4">
      <p className="text-lg">
        내 점수: <strong data-testid="my-score">{answers.score}</strong>점
        {answers.is_late ? " (제한 시간이 지난 뒤에 낸 지각 제출이라 0점)" : ""}
      </p>
      <p className="text-sm text-zinc-600">풀이 시간: {answers.elapsed_seconds}초</p>
      {answers.revealed ? null : (
        <p className="text-sm text-zinc-600">문항별 결과는 {formatKst(answers.reveal_at)}부터 이 화면에서 볼 수 있습니다.</p>
      )}
      <ol className="space-y-3">
        {answers.rows.map((r) => (
          <li key={r.position} data-testid="my-answer-row" className="rounded border border-zinc-200 p-3">
            <p className="font-medium">
              {r.position}. {r.body}
            </p>
            <p className="mt-1 text-sm">
              내 선택: <span data-testid="my-choice">{r.my_choice ?? "고르지 않음"}</span>
            </p>
            {answers.revealed ? (
              <p className="mt-1 text-sm">
                정답: <span data-testid="correct-choice">{r.correct_choice}</span>{" "}
                <span className={r.is_correct ? "text-green-700" : "text-red-700"}>
                  ({r.is_correct ? "맞음" : "틀림"})
                </span>
              </p>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
