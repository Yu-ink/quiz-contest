"use server";

import { refresh } from "next/cache";
import { makeDrafts } from "@/lib/ai";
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

const AI_FAIL = "실패: AI 초안을 만들지 못했습니다. 아래 「문항 넣기」 칸에 문항을 직접 넣어 주세요.";

// AI 초안(공고 2.5절, 2.6.4항 ai-draft, 설계 5절).
// 1) 자료 칸의 글을 먼저 저장한다. 그 대회의 출제자인지, 시작 전인지는 qz_save_source가 검사한다(어기면 「막힘」).
// 2) OPENROUTER_MODELS의 무료 모델을 차례로 시도한다. 모두 실패하면 「실패」와 손으로 넣는 칸을 안내한다.
// 3) 형식에 맞는 항목만 qz_save_question(origin='ai')로 초안으로 저장한다. 승인은 사람이 하며 같은 승인 조건을 따른다.
export async function aiDraft(_prev: SourceState, formData: FormData): Promise<SourceState> {
  const saved = await saveSource(null, formData);
  if (saved?.message) return saved;
  const contestId = String(formData.get("contest_id") ?? "");
  const sourceText = saved?.sourceText ?? "";
  if (!sourceText.trim()) {
    return { message: "실패: 자료가 비어 있어 AI 초안을 만들 수 없습니다. 자료를 넣거나, 아래 「문항 넣기」 칸에 문항을 직접 넣어 주세요.", sourceText };
  }

  const result = await makeDrafts(sourceText);
  // 서버 기록에는 모델 이름과 실패 까닭만 남긴다(키는 남기지 않음)
  console.info("[ai-draft]", JSON.stringify(result.attempts));
  const tried = result.attempts.map((a) => `${a.model} ${a.reason}`).join(", ");
  if (!result.ok) {
    return { message: `${AI_FAIL} (시도: ${tried})`, sourceText };
  }

  const supabase = await createClient();
  let count = 0;
  for (const item of result.items) {
    const { error } = await supabase.rpc("qz_save_question", {
      p_contest_id: contestId,
      p_question_id: null,
      p_body: item.body,
      p_choices: item.choices,
      p_correct_choice: item.correct,
      p_criterion: item.criterion,
      p_evidence: item.evidence,
      p_evidence_source: item.evidenceSource,
      p_origin: "ai",
    });
    if (error) {
      // 저장 중에 대회가 시작된 경우 등. DB의 「막힘」을 그대로 보인다.
      if (error.message.startsWith("막힘: ") && count === 0) return { message: error.message, sourceText };
      continue;
    }
    count += 1;
  }
  if (count === 0) return { message: `${AI_FAIL} (AI 답을 문항으로 저장하지 못함)`, sourceText };
  refresh();
  return {
    notice: `AI 초안 ${count}개를 저장했습니다(모델: ${result.model}). 아래 초안을 확인하고, 고칠 것은 고쳐 넣은 뒤 승인하세요.`,
    sourceText,
  };
}

export type QuestionValues = {
  body: string;
  choices: [string, string, string, string];
  correct: string;
  criterion: string;
  evidence: string;
  evidenceSource: string;
};
// values: 저장에 실패했을 때만 칸에 다시 채울 값. 성공하면 빈 양식으로 돌아간다.
export type QuestionState = { message?: string; notice?: string; values?: QuestionValues } | null;

// 문항을 손으로 넣어 초안으로 저장(공고 2.6.4항 question-save, 2.2절 2번).
// 출제자·시작 전·본문·선택지 4개·정답 1~4 검사와 「새 문항은 초안」은 qz_save_question이 한다.
export async function saveQuestion(_prev: QuestionState, formData: FormData): Promise<QuestionState> {
  const contestId = String(formData.get("contest_id") ?? "");
  const values: QuestionValues = {
    body: String(formData.get("body") ?? ""),
    choices: [1, 2, 3, 4].map((n) => String(formData.get(`choice_${n}`) ?? "")) as QuestionValues["choices"],
    correct: String(formData.get("correct") ?? "").trim(),
    criterion: String(formData.get("criterion") ?? ""),
    evidence: String(formData.get("evidence") ?? ""),
    evidenceSource: String(formData.get("evidence_source") ?? ""),
  };
  // 숫자가 아니면 null로 넘겨 DB가 「막힘: 정답은 1~4…」로 막게 한다
  const correct = /^\d{1,2}$/.test(values.correct) ? Number(values.correct) : null;

  const supabase = await createClient();
  const { error } = await supabase.rpc("qz_save_question", {
    p_contest_id: contestId,
    p_question_id: null,
    p_body: values.body,
    p_choices: values.choices,
    p_correct_choice: correct,
    p_criterion: values.criterion,
    p_evidence: values.evidence,
    p_evidence_source: values.evidenceSource,
    p_origin: "manual",
  });
  if (error) {
    return { message: blockedMessage(error.message, "막힘: 문항을 저장하지 못했습니다"), values };
  }
  refresh();
  return { notice: "문항을 초안으로 저장했습니다. 아래 초안 목록에서 확인하고 승인하세요." };
}

export type RowActionState = { message?: string } | null;

// 문항 삭제. 그 대회의 출제자인지와 시작 전인지는 qz_delete_question이 검사한다.
export async function deleteQuestion(_prev: RowActionState, formData: FormData): Promise<RowActionState> {
  const questionId = String(formData.get("question_id") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.rpc("qz_delete_question", { p_question_id: questionId });
  if (error) return { message: blockedMessage(error.message, "막힘: 문항을 지우지 못했습니다") };
  refresh();
  return null;
}

// 초안 승인(공고 2.6.5항 question-approve). 승인 조건 4가지(최상급 표현이면 판단 기준, 근거 문장이 자료에 그대로 있음,
// 근거의 출처, 서로 다른 선택지 4개)와 출제자·시작 전은 qz_approve_question이 검사한다(공고 2.5절 3번).
// 화면은 조건을 미리 걸러 단추를 숨기지 않는다. 누르면 DB가 판단하고, 어기면 「막힘」을 result에 보인다(공고 2.4절).
export async function approveQuestion(_prev: RowActionState, formData: FormData): Promise<RowActionState> {
  const questionId = String(formData.get("question_id") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.rpc("qz_approve_question", { p_question_id: questionId });
  if (error) return { message: blockedMessage(error.message, "막힘: 문항을 승인하지 못했습니다") };
  refresh();
  return null;
}

// 승인 취소(question-unapprove). 출제자·시작 전은 qz_unapprove_question이 검사한다.
export async function unapproveQuestion(_prev: RowActionState, formData: FormData): Promise<RowActionState> {
  const questionId = String(formData.get("question_id") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.rpc("qz_unapprove_question", { p_question_id: questionId });
  if (error) return { message: blockedMessage(error.message, "막힘: 승인을 취소하지 못했습니다") };
  refresh();
  return null;
}
