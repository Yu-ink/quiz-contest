import type { ReactNode } from "react";
import { ResultSlot } from "./result-context";

export type Question = {
  id: string;
  body: string;
  choices: string[];
  correct_choice: number;
  approved: boolean;
  criterion: string;
  evidence: string;
  evidence_source: string;
  origin: "manual" | "ai";
};

// 문항 카드 1개. 본문을 글자로 보이고(입력 칸의 값이 아님), 이 카드 안에는 이 문항의 내용만 둔다(공고 2.6.10항).
// 단추(승인, 삭제 등)는 actions로 받아 같은 카드 안에 두고, 그 단추의 「막힘」 안내도 이 카드 안에 보인다.
export default function QuestionCard({ q, actions }: { q: Question; actions?: ReactNode }) {
  return (
    <li className="rounded border border-zinc-300 p-4">
      <p className="text-xs text-zinc-500">{q.origin === "ai" ? "AI 초안" : "손으로 넣음"}</p>
      <p className="mt-1 whitespace-pre-wrap font-semibold">{q.body}</p>
      <ol className="mt-2 list-decimal space-y-0.5 pl-6 text-sm">
        {q.choices.map((c, i) => (
          <li key={i} className={i + 1 === q.correct_choice ? "font-semibold text-green-800" : undefined}>
            {c || <span className="text-zinc-400">(비어 있음)</span>}
            {i + 1 === q.correct_choice ? " ← 정답" : null}
          </li>
        ))}
      </ol>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm">
        <dt className="text-zinc-600">판단 기준</dt>
        <dd className="whitespace-pre-wrap">{q.criterion || <span className="text-zinc-400">(없음)</span>}</dd>
        <dt className="text-zinc-600">근거 문장</dt>
        <dd className="whitespace-pre-wrap">{q.evidence || <span className="text-zinc-400">(없음)</span>}</dd>
        <dt className="text-zinc-600">근거의 출처</dt>
        <dd className="whitespace-pre-wrap">{q.evidence_source || <span className="text-zinc-400">(없음)</span>}</dd>
      </dl>
      {actions ? <div className="mt-3 flex flex-wrap items-start gap-2">{actions}</div> : null}
      <ResultSlot slot={`q-${q.id}`} />
    </li>
  );
}
