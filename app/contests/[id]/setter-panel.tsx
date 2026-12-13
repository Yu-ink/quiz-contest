import { createClient } from "@/lib/supabase/server";
import type { Contest } from "@/lib/contest";
import { formatKst } from "@/lib/time";
import Link from "next/link";
import AttemptList from "./attempt-list";
import { ResultProvider } from "./result-context";
import QuestionCard, { type Question } from "./question-card";
import QuestionForm from "./question-form";
import QuestionRowButton from "./question-row-button";
import SourceForm from "./source-form";

// 대회 화면의 출제자 부분(설계 4절). 이 대회의 출제자에게만 그린다.
// 자료는 RLS(그 대회의 출제자만)로 읽히므로 다른 사람에게는 처음부터 오지 않는다.
export default async function SetterPanel({ contest, before }: { contest: Contest; before: boolean }) {
  const supabase = await createClient();
  const { data: source } = await supabase
    .from("qz_contest_sources")
    .select("source_text, updated_at")
    .eq("contest_id", contest.id)
    .maybeSingle();
  // 문항은 RLS(그 대회의 출제자만)로 읽힌다. 정답이 들어 있으므로 다른 사람에게는 보내지 않는다.
  const { data: rows } = await supabase
    .from("qz_questions")
    .select("id, body, choices, correct_choice, approved, criterion, evidence, evidence_source, origin")
    .eq("contest_id", contest.id)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });
  const questions = (rows ?? []) as Question[];
  const drafts = questions.filter((q) => !q.approved);
  const approved = questions.filter((q) => q.approved);
  // 안내용. 응시 시작 조건(5~20개)은 qz_start_attempt가 다시 검사한다.
  const approvedOk = approved.length >= 5 && approved.length <= 20;

  return (
    <ResultProvider>
      <section className="mt-8 border-t border-zinc-200 pt-6">
        <h2 className="text-lg font-semibold">출제자 메뉴</h2>
        {before ? (
          <p className="mt-2">
            <Link href={`/contests/${contest.id}/edit`} className="underline">
              대회 이름과 시각 고치기
            </Link>
          </p>
        ) : (
          <p className="mt-2 text-zinc-600">대회가 시작되어 이름과 시각, 자료, 문항을 고칠 수 없습니다.</p>
        )}
      </section>

      <section className="mt-8">
        <h3 className="font-semibold">대회의 자료</h3>
        <p className="mt-1 text-sm text-zinc-600">
          {source?.updated_at ? `마지막 저장: ${formatKst(source.updated_at)}` : "아직 저장한 자료가 없습니다."}
          {" "}응시자와 외부인에게는 보이지 않습니다.
        </p>
        <SourceForm contestId={contest.id} initialText={source?.source_text ?? ""} editable={before} />
      </section>

      {before ? (
        <section className="mt-8">
          <h3 className="font-semibold">문항 넣기</h3>
          <p className="mt-1 text-sm text-zinc-600">
            저장한 문항은 초안이 됩니다. 승인한 문항만 대회에 나오며, 응시를 시작하려면 승인 문항이 5~20개여야 합니다.
          </p>
          <QuestionForm contestId={contest.id} />
        </section>
      ) : null}

      <section className="mt-8">
        <h3 className="font-semibold">초안 {drafts.length}개</h3>
        <p className="mt-1 text-sm text-zinc-600">
          승인하려면 근거 문장이 위 자료에 그대로 있고, 근거의 출처가 있고, 선택지 4개가 서로 달라야 합니다.
          최상급 표현(가장, 최초, 최고, 제일, 최대, 최소)이 있으면 판단 기준도 있어야 합니다.
        </p>
        {drafts.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-600">초안이 없습니다.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {drafts.map((q) => (
              <QuestionCard
                key={q.id}
                q={q}
                actions={
                  before ? (
                    <>
                      <QuestionRowButton kind="approve" questionId={q.id} />
                      <QuestionRowButton kind="delete" questionId={q.id} />
                    </>
                  ) : null
                }
              />
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8">
        <h3 className="font-semibold">
          승인 문항 {approved.length}개{" "}
          <span className={approvedOk ? "font-normal text-green-700" : "font-normal text-red-700"}>
            {approvedOk ? "(응시를 시작할 수 있는 개수입니다)" : "(응시를 시작하려면 5~20개여야 합니다)"}
          </span>
        </h3>
        {approved.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-600">승인한 문항이 없습니다.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {approved.map((q) => (
              <QuestionCard
                key={q.id}
                q={q}
                actions={
                  before ? (
                    <>
                      <QuestionRowButton kind="unapprove" questionId={q.id} />
                      <QuestionRowButton kind="delete" questionId={q.id} />
                    </>
                  ) : null
                }
              />
            ))}
          </ul>
        )}
      </section>

      <AttemptList contestId={contest.id} />
    </ResultProvider>
  );
}
