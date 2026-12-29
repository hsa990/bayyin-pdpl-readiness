import type { Response } from "./schema";
import { isBlank } from "./status";

/**
 * The trace is the product's central picture: answer, evidence, review.
 * It is drawn from the same record as the status and never stored.
 */
export type NodeState = "full" | "part" | "issue" | "none";
export type Trace = { answer: NodeState; evidence: NodeState; review: NodeState };

export function traceOf(r: Response): Trace {
  const answer: NodeState =
    r.answer === null
      ? "none"
      : r.answer === "yes"
        ? "full"
        : r.answer === "no"
          ? "issue"
          : r.answer === "na"
            ? isBlank(r.naReason) ? "issue" : "full"
            : "part";
  const evidence: NodeState =
    r.evidenceIds.length === 0
      ? "none"
      : r.support === "supports"
        ? "full"
        : r.support === "does-not-support"
          ? "issue"
          : "part";
  const review: NodeState =
    r.conclusion === "pending"
      ? "none"
      : r.conclusion === "no-gap" || r.conclusion === "not-applicable"
        ? "full"
        : r.conclusion === "confirmed-gap"
          ? "issue"
          : "part";
  return { answer, evidence, review };
}
