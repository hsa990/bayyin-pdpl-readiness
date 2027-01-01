import { SUPPORT, type Conclusion, type Response } from "@/domain/schema";
import { allowedConclusions, deriveStatus } from "@/domain/status";
import type { Dictionary } from "@/i18n";

/** "Not applicable" is left out because it needs a written reason. */
export const TRIAL_ANSWERS = ["yes", "partial", "no", "unknown"] as const;
export type TrialAnswer = (typeof TRIAL_ANSWERS)[number];

/** One question for the visitor, two fields in the record: is a document linked, and does it support the answer? */
export const SHOWN = ["none", ...SUPPORT] as const;
export type Shown = (typeof SHOWN)[number];
export const shownOf = (r: Response): Shown => (r.evidenceIds.length ? r.support : "none");

export type Reason = keyof Dictionary["landing"]["tryReasons"];

/** What decided the status, in the order of deriveStatus. Where the document explains the reviewer's gap, the document is named. */
export function reasonOf(r: Response): Reason {
  const shown = shownOf(r);
  if (r.conclusion === "confirmed-gap") return r.answer === "yes" && shown === "does-not-support" ? shown : "gap";
  if (r.conclusion === "needs-clarification") return "clarify";
  const claims = r.answer === "yes" || r.answer === "partial";
  if (claims && shown === "none") return shown;
  if (r.conclusion === "missing-evidence" && r.answer !== "unknown") return "missing";
  if (r.answer !== "yes") return "answer";
  if (shown !== "supports") return shown;
  const status = deriveStatus(r);
  if (status === "supported") return "through";
  return status === "legal-unverified" ? "unverified" : "review";
}

/** A conclusion that the rest of the record no longer allows goes back to "not concluded". */
const settle = (r: Response): Response => (allowedConclusions(r).includes(r.conclusion) ? r : { ...r, conclusion: "pending" });

export const withAnswer = (r: Response, answer: TrialAnswer) => settle({ ...r, answer });

export const withShown = (r: Response, shown: Shown) =>
  settle(
    shown === "none"
      ? { ...r, evidenceIds: [], support: "not-reviewed" }
      : { ...r, evidenceIds: r.evidenceIds.length ? r.evidenceIds : ["trial"], support: shown },
  );

export const withConclusion = (r: Response, conclusion: Conclusion) => settle({ ...r, conclusion });

/**
 * A reviewer concludes on one answer and one document. When the visitor changes either, the conclusion is open again,
 * and with the record's own answer and document the record's own conclusion is back.
 */
export const reopened = (r: Response, record: Response): Response =>
  settle({ ...r, conclusion: r.answer === record.answer && shownOf(r) === shownOf(record) ? record.conclusion : "pending" });

/** Compares what the visitor can choose, so finding the way back by hand counts as unchanged. */
export const differs = (a: Response, b: Response) =>
  a.answer !== b.answer || shownOf(a) !== shownOf(b) || a.conclusion !== b.conclusion;
