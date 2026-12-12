"use server";

import { refresh } from "next/cache";
import { blockedMessage, createClient } from "@/lib/supabase/server";

// message: 「막힘」·「실패」 안내(result), notice: 성공 안내(표지 없음)
// sourceText: 저장한 뒤 자료 칸에 다시 채울 값(React가 양식을 비우므로 돌려준다)
export type SourceState = { message?: string; notice?: string; sourceText: string } | null;

// 대회의 자료 저장(공고 2.6.4항 source-save). 그 대회의 출제자인지, 시작 전인지는
// DB 함수 qz_save_source가 검사한다. 자료가 바뀌어 근거 문장이 없어진 승인 문항은 DB가 초안으로 돌린다.
export async function saveSource(_prev: SourceState, formData: FormData): Promise<SourceState> {
  const contestId = String(formData.get("contest_id") ?? "");
  const sourceText = String(formData.get("source_text") ?? "");

  const supabase = await createClient();
  const { error } = await supabase.rpc("qz_save_source", {
    p_contest_id: contestId,
    p_source_text: sourceText,
  });
  if (error) {
    return { message: blockedMessage(error.message, "막힘: 자료를 저장하지 못했습니다"), sourceText };
  }
  refresh();
  return { notice: "자료를 저장했습니다.", sourceText };
}
