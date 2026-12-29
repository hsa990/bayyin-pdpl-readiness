import { QUESTION_BY_ID } from "./questions";
import type { Action, Conclusion, FindingType, Response } from "./schema";
import type { Text } from "./text";

/**
 * Assessment status is derived, never stored, and never produced by a model.
 * The order of the rules below is the method: read it top to bottom.
 */
export const ITEM_STATUSES = [
  "unanswered",
  "na-unexplained",
  "gap",
  "needs-clarification",
  "unknown",
  "unsupported",
  "awaiting-review",
  "legal-unverified",
  "not-applicable",
  "supported",
] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const isBlank = (value: Text) =>
  typeof value === "string" ? value.trim() === "" : value.en.trim() === "" && value.ar.trim() === "";

export function deriveStatus(r: Response): ItemStatus {
  if (r.answer === null) return "unanswered";
  if (r.answer === "na") {
    if (isBlank(r.naReason)) return "na-unexplained";
    return r.conclusion === "not-applicable" ? "not-applicable" : "awaiting-review";
  }
  if (r.conclusion === "confirmed-gap") return "gap";
  if (r.conclusion === "needs-clarification") return "needs-clarification";
  if (r.answer === "unknown") return "unknown";

  // "Yes" and "Partially" are claims. Without a linked document they stay unsupported,
  // whatever the reviewer selected.
  const claims = r.answer === "yes" || r.answer === "partial";
  if (claims && r.evidenceIds.length === 0) return "unsupported";
  if (r.conclusion === "missing-evidence") return "unsupported";

  const supported = r.answer === "yes" && r.support === "supports" && r.conclusion === "no-gap";
  if (!supported) return "awaiting-review";

  // Nothing resting on an unverified legal mapping may be presented as supported.
  return QUESTION_BY_ID[r.questionId]?.verification === "verified" ? "supported" : "legal-unverified";
}

/** Conclusions a reviewer may record for the current answer. Keeps impossible pairs out of the data. */
export function allowedConclusions(r: Response): Conclusion[] {
  if (r.answer === null) return ["pending"];
  if (r.answer === "na") return ["pending", "needs-clarification", "not-applicable"];
  const base: Conclusion[] = ["pending", "confirmed-gap", "missing-evidence", "needs-clarification"];
  const canClear = r.answer === "yes" && r.evidenceIds.length > 0 && r.support === "supports";
  return canClear ? ["pending", "no-gap", "confirmed-gap", "missing-evidence", "needs-clarification"] : base;
}

/** Statuses that must stay visible as unresolved in the dashboard and the report. */
export const UNRESOLVED: ItemStatus[] = [
  "unanswered",
  "na-unexplained",
  "unknown",
  "unsupported",
  "needs-clarification",
  "legal-unverified",
];

/** Which finding type the current record would justify. Null means there is nothing to raise. */
export function suggestFindingType(r: Response): FindingType | null {
  switch (deriveStatus(r)) {
    case "gap":
      return "confirmed-gap";
    case "unsupported":
      return "missing-evidence";
    case "unknown":
    case "needs-clarification":
    case "na-unexplained":
    case "legal-unverified":
      return "needs-clarification";
    case "not-applicable":
      return "not-applicable";
    default:
      return null;
  }
}

export const toDay = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export const isOverdue = (a: Action, today: string) => a.status !== "done" && a.dueDate < today;

/** An action closes only with something to show for it and a reviewer's confirmation. */
export const canConfirm = (a: Action) => !isBlank(a.closureNote) || a.closureEvidenceIds.length > 0;
