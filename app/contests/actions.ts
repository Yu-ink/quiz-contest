"use server";

import { redirect } from "next/navigation";
import { blockedMessage, createClient } from "@/lib/supabase/server";
import { parseKstInput } from "@/lib/time";

// values: 실패한 뒤 칸에 다시 채울 값(React가 양식을 비우므로 돌려준다)
export type ContestValues = { title: string; startsAt: string; endsAt: string };
export type ContestFormState = { message: string; values?: ContestValues } | null;

type ContestInput =
  | { title: string; startsAt: string; endsAt: string; values: ContestValues }
  | { message: string; values: ContestValues };

// 칸의 값을 읽고 시각을 한국 시각으로 해석한다(설계 4절).
// 출제자인지, 시작 시각이 지금 이후인지, 길이가 6분~24시간인지는 DB 함수가 now()로 검사한다.
function readContestForm(formData: FormData): ContestInput {
  const values: ContestValues = {
    title: String(formData.get("title") ?? ""),
    startsAt: String(formData.get("starts_at") ?? ""),
    endsAt: String(formData.get("ends_at") ?? ""),
  };
  const startsAt = parseKstInput(values.startsAt);
  const endsAt = parseKstInput(values.endsAt);
  if (!startsAt || !endsAt) {
    return { message: "막힘: 시작 시각과 종료 시각을 2026-12-15T09:00 형식으로 넣어 주세요", values };
  }
  return { title: values.title, startsAt, endsAt, values };
}

// 대회 개최(공고 2.6.3항). 저장하면 그 대회 화면으로 간다.
export async function createContest(_prev: ContestFormState, formData: FormData): Promise<ContestFormState> {
  const input = readContestForm(formData);
  if ("message" in input) return { message: input.message, values: input.values };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("qz_create_contest", {
    p_title: input.title,
    p_starts_at: input.startsAt,
    p_ends_at: input.endsAt,
  });
  if (error || typeof data !== "string") {
    return { message: blockedMessage(error?.message, "막힘: 대회를 저장하지 못했습니다"), values: input.values };
  }
  redirect(`/contests/${data}`);
}

// 시작 전 수정(설계 3.4절 qz_update_contest). 그 대회의 출제자인지와 시작 전인지는 DB가 본다.
export async function updateContest(_prev: ContestFormState, formData: FormData): Promise<ContestFormState> {
  const contestId = String(formData.get("contest_id") ?? "");
  const input = readContestForm(formData);
  if ("message" in input) return { message: input.message, values: input.values };

  const supabase = await createClient();
  const { error } = await supabase.rpc("qz_update_contest", {
    p_contest_id: contestId,
    p_title: input.title,
    p_starts_at: input.startsAt,
    p_ends_at: input.endsAt,
  });
  if (error) {
    return { message: blockedMessage(error.message, "막힘: 대회를 고치지 못했습니다"), values: input.values };
  }
  redirect(`/contests/${contestId}`);
}
