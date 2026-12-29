import type { ReportModel } from "@/domain/report";

export const summaryNumbers = ({ metrics: m }: ReportModel) => ({
  answered: m.answered.value,
  total: m.answered.of,
  unknown: m.unknown,
  claims: m.evidenceLinked.of,
  linked: m.evidenceLinked.value,
  supported: m.statuses.supported,
  open: m.openFindingsTotal,
  high: m.openFindings.high,
  overdue: m.overdue,
  unresolved: m.unresolved,
});
