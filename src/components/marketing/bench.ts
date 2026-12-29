import { SUPPORT, type Conclusion, type Response } from "@/domain/schema";
import { allowedConclusions, deriveStatus } from "@/domain/status";
import { traceOf } from "@/domain/trace";

/** The centres of the three plates, as fractions of the beam's path. The grid in bench.css uses the same numbers. */
export const PLATES = [0.18, 0.5, 0.82] as const;

/** "Not applicable" is left out because it needs a written reason. */
export const TRIAL_ANSWERS = ["yes", "partial", "no", "unknown"] as const;
export type TrialAnswer = (typeof TRIAL_ANSWERS)[number];

/** One question for the visitor, two fields in the record: is a document linked, and does it support the answer? */
export const SHOWN = ["none", ...SUPPORT] as const;
export type Shown = (typeof SHOWN)[number];
export const shownOf = (r: Response): Shown => (r.evidenceIds.length ? r.support : "none");

/** The plate that stops the light, or null when it passes all three. */
export function stopOf(r: Response): 0 | 1 | 2 | null {
  const trace = traceOf(r);
  if (trace.answer !== "full") return 0;
  if (trace.evidence !== "full") return 1;
  return deriveStatus(r) === "supported" ? null : 2;
}

export function reachOf(r: Response) {
  const stop = stopOf(r);
  return stop === null ? 1 : PLATES[stop];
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

/** Compares what the visitor can choose, so finding the way back by hand counts as unchanged. */
export const differs = (a: Response, b: Response) =>
  a.answer !== b.answer || shownOf(a) !== shownOf(b) || a.conclusion !== b.conclusion;
