import { QUESTIONS, TOPICS, type TopicId } from "./questions";
import type { AssessmentState, Priority } from "./schema";
import { deriveStatus, isOverdue, UNRESOLVED, type ItemStatus } from "./status";

export type Ratio = { value: number; of: number };

export type Metrics = {
  answered: Ratio;
  unknown: number;
  evidenceLinked: Ratio;
  evidenceSupporting: Ratio;
  awaitingReview: number;
  unresolved: number;
  openFindings: Record<Priority, number>;
  openFindingsTotal: number;
  overdue: number;
  remediation: Ratio;
  statuses: Record<ItemStatus, number>;
  byTopic: { topic: TopicId; items: { questionId: string; status: ItemStatus }[] }[];
};

export function computeMetrics(state: AssessmentState, today: string): Metrics {
  const byId = new Map(state.responses.map((r) => [r.questionId, r]));
  const responses = QUESTIONS.flatMap((q) => byId.get(q.id) ?? []);
  const statuses = {
    unanswered: 0,
    "na-unexplained": 0,
    gap: 0,
    "needs-clarification": 0,
    unknown: 0,
    unsupported: 0,
    "awaiting-review": 0,
    "legal-unverified": 0,
    "not-applicable": 0,
    supported: 0,
  } satisfies Record<ItemStatus, number>;
  for (const r of responses) statuses[deriveStatus(r)]++;

  // Evidence can only support a claim, so the denominator is Yes and Partially answers.
  const claims = responses.filter((r) => r.answer === "yes" || r.answer === "partial");
  const open = state.findings.filter((f) => f.status !== "resolved" && f.type !== "not-applicable");

  return {
    answered: { value: responses.filter((r) => r.answer !== null).length, of: QUESTIONS.length },
    unknown: responses.filter((r) => r.answer === "unknown").length,
    evidenceLinked: { value: claims.filter((r) => r.evidenceIds.length > 0).length, of: claims.length },
    evidenceSupporting: {
      value: claims.filter((r) => r.evidenceIds.length > 0 && r.support === "supports").length,
      of: claims.length,
    },
    awaitingReview: responses.filter((r) => r.answer !== null && r.conclusion === "pending").length,
    unresolved: responses.filter((r) => UNRESOLVED.includes(deriveStatus(r))).length,
    openFindings: {
      high: open.filter((f) => f.priority === "high").length,
      medium: open.filter((f) => f.priority === "medium").length,
      low: open.filter((f) => f.priority === "low").length,
    },
    openFindingsTotal: open.length,
    overdue: state.actions.filter((a) => isOverdue(a, today)).length,
    remediation: {
      value: state.actions.filter((a) => a.status === "done").length,
      of: state.actions.length,
    },
    statuses,
    byTopic: TOPICS.map((t) => ({
      topic: t.id,
      items: QUESTIONS.filter((q) => q.topic === t.id).map((q) => {
        const r = byId.get(q.id);
        return { questionId: q.id, status: r ? deriveStatus(r) : "unanswered" };
      }),
    })),
  };
}
