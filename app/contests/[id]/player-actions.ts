"use server";

import { redirect } from "next/navigation";
import { blockedMessage, createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type StartState = { message: string } | null;

// 새 응시 시작(공고 2.6.6항 start-attempt). 응시자인지, 진행 중인지, 승인 문항 5~20개인지,
// 응시한 적이 없는지는 DB 함수 qz_start_attempt가 now()로 검사하고, 문항·선택지 순서도 DB가 섞는다.
export async function startAttempt(_prev: StartState, formData: FormData): Promise<StartState> {
  const contestId = String(formData.get("contest_id") ?? "");
  if (!UUID.test(contestId)) return { message: "막힘: 대회가 없습니다" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("qz_start_attempt", { p_contest_id: contestId });
  if (error) return { message: blockedMessage(error.message, "막힘: 응시를 시작하지 못했습니다") };
  // redirect는 try 밖에서 부른다(Next.js 문서 redirect.md)
  redirect(`/contests/${contestId}/attempt`);
}

export type SubmitResult = { message: string; submitted: boolean };

// 답안 제출(submit-answers). answers는 「보이는 문항 번호 → 보이는 자리 1~4」이다.
// 원래 선택지 번호로 바꾸기, 채점, 지각 판정(300초)은 모두 DB 함수 qz_submit_attempt가 한다.
// 여기서는 모양만 거르고, 브라우저가 보낸 점수·시각 같은 값은 받지 않는다.
export async function submitAnswers(attemptId: unknown, answers: unknown): Promise<SubmitResult> {
  if (typeof attemptId !== "string" || !UUID.test(attemptId)) {
    return { message: "막힘: 내 응시가 아닙니다", submitted: false };
  }
  if (typeof answers !== "object" || answers === null || Array.isArray(answers)) {
    return { message: "막힘: 답안 형식이 맞지 않습니다", submitted: false };
  }
  const clean: Record<string, number | null> = {};
  for (const [key, value] of Object.entries(answers)) {
    if (!/^[1-9][0-9]{0,2}$/.test(key)) return { message: "막힘: 이 응시에 없는 문항입니다", submitted: false };
    if (value === null) clean[key] = null;
    else if (value === 1 || value === 2 || value === 3 || value === 4) clean[key] = value;
    else return { message: "막힘: 선택지는 1~4 가운데 하나입니다", submitted: false };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("qz_submit_attempt", {
    p_attempt_id: attemptId,
    p_answers: clean,
  });
  if (error) return { message: blockedMessage(error.message, "막힘: 답안을 내지 못했습니다"), submitted: false };

  const r = data as { score: number; is_late: boolean; elapsed_seconds: number };
  if (r.is_late) {
    return {
      message: `지각: 제한 시간(5분)이 지난 뒤에 냈습니다. 답안은 접수했고 지각 제출로 기록되어 0점입니다(풀이 시간 ${r.elapsed_seconds}초).`,
      submitted: true,
    };
  }
  return {
    message: `제출: 답안을 냈습니다. 점수 ${r.score}점, 풀이 시간 ${r.elapsed_seconds}초.`,
    submitted: true,
  };
}

// 화면 이탈 1번 기록(공고 2.2절 8번). DB 함수 qz_record_leave는 내지 않은 내 응시의 횟수를 1만 늘린다.
// 돌려준 횟수로 안내를 고친다. 실패하면 null(안내만 그대로 둠).
export async function recordLeave(attemptId: unknown): Promise<number | null> {
  if (typeof attemptId !== "string" || !UUID.test(attemptId)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("qz_record_leave", { p_attempt_id: attemptId });
  if (error || typeof data !== "number") return null;
  return data;
}
