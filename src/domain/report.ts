import { computeMetrics, type Metrics } from "./metrics";
import { QUESTION_BY_ID, QUESTIONS, type Question } from "./questions";
import type { Action, AssessmentState, Evidence, Finding, Response } from "./schema";
import { SOURCE_LIST, SOURCES, type Source } from "./sources";
import { deriveStatus, isOverdue, UNRESOLVED, type ItemStatus } from "./status";

const RANK = { high: 0, medium: 1, low: 2 } as const;

export type ReportModel = {
  state: AssessmentState;
  metrics: Metrics;
  sources: { used: Source[]; listed: Source[] };
  evidence: { doc: Evidence; questions: string[] }[];
  findings: { finding: Finding; question: Question }[];
  closedFindings: Finding[];
  plan: { action: Action; finding: Finding | undefined; overdue: boolean }[];
  unresolved: { question: Question; response: Response; status: ItemStatus }[];
};

/** One model feeds both the on-screen preview and the PDF, so they cannot drift apart. */
export function buildReport(state: AssessmentState, today: string): ReportModel {
  const usedIds = new Set(QUESTIONS.flatMap((q) => q.refs.map((r) => r.source)));
  const used = [...usedIds].map((id) => SOURCES[id]).filter((s) => s.verification === "verified");
  return {
    state,
    metrics: computeMetrics(state, today),
    sources: { used, listed: SOURCE_LIST.filter((s) => !used.includes(s)) },
    evidence: state.evidence.map((doc) => ({
      doc,
      questions: state.responses.filter((r) => r.evidenceIds.includes(doc.id)).map((r) => r.questionId),
    })),
    findings: state.findings
      .flatMap((finding) => {
        const question = QUESTION_BY_ID[finding.questionId];
        return finding.status !== "resolved" && question ? [{ finding, question }] : [];
      })
      .sort(
        (a, b) =>
          RANK[a.finding.priority] - RANK[b.finding.priority] ||
          a.finding.id.localeCompare(b.finding.id, "en", { numeric: true }),
      ),
    closedFindings: state.findings.filter((f) => f.status === "resolved"),
    plan: [...state.actions]
      .sort(
        (a, b) =>
          Number(a.status === "done") - Number(b.status === "done") ||
          RANK[a.priority] - RANK[b.priority] ||
          a.dueDate.localeCompare(b.dueDate),
      )
      .map((action) => ({
        action,
        finding: state.findings.find((f) => f.id === action.findingId),
        overdue: isOverdue(action, today),
      })),
    unresolved: state.responses.flatMap((response) => {
      const status = deriveStatus(response);
      const question = QUESTION_BY_ID[response.questionId];
      return question && UNRESOLVED.includes(status) ? [{ response, status, question }] : [];
    }),
  };
}
