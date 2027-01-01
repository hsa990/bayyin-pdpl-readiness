import { QUESTIONS, TOPICS } from "@/domain/questions";
import type { AssessmentState, Answer, Response, Support } from "@/domain/schema";
import { deriveStatus, type ItemStatus } from "@/domain/status";
import type { Lang, Localized, Text } from "@/domain/text";

/** What a stack of paper says about its question. Only gap and open are drawn in amber. */
export type Kind = "gap" | "open" | "full" | "wait" | "na";
export function kindOf(status: ItemStatus): Kind {
  if (status === "gap") return "gap";
  if (status === "supported") return "full";
  if (status === "awaiting-review") return "wait";
  return status === "not-applicable" ? "na" : "open";
}
export const isOpen = (k: Kind) => k === "gap" || k === "open";

export const COUNT = QUESTIONS.length;
/** The question the story follows and the visitor can change. */
export const CASE_ID = "RGT-01";

/** What the three pages of the example show. */
export type RecordFace = {
  answer: Answer | null;
  /** "none" when no document is linked. */
  shown: Support | "none";
  kind: Kind;
  /** The reviewer's conclusion, as the page's own dictionary names it. */
  conclusion: string;
  /** False while the reviewer has not concluded, so there is no stamp. */
  concluded: boolean;
  note: string;
};
export const sameFace = (a: RecordFace, b: RecordFace) =>
  a.answer === b.answer && a.shown === b.shown && a.kind === b.kind && a.conclusion === b.conclusion && a.note === b.note;

export type StormData = {
  lang: Lang;
  /** One status per question, in question order. */
  status: ItemStatus[];
  /** Open questions in the order of the plan, each with what to do next. */
  steps: { question: number; label: string }[];
  face: RecordFace;
  procedure: { id: string; version: string; title: Localized; receive: Section; time: Section };
  evidence: { id: string; title: Localized; version: string; date: string }[];
};
type Section = { heading: Localized; body: Localized };
type Names = { status: Record<ItemStatus, string>; conclusion: Record<Response["conclusion"], string> };

const both = (t: Text): Localized => (typeof t === "string" ? { en: t, ar: t } : t);

export function faceOf(r: Response, names: Names, lang: Lang, note?: string): RecordFace {
  return {
    answer: r.answer,
    shown: r.evidenceIds.length ? r.support : "none",
    kind: kindOf(deriveStatus(r)),
    conclusion: names.conclusion[r.conclusion],
    concluded: r.conclusion !== "pending",
    note: note ?? both(r.reviewNote)[lang],
  };
}

/** Everything the scene shows, taken from the assessment. Plain data, so a server component can prepare it. */
export function stormData(state: AssessmentState, lang: Lang, names: Names): StormData {
  const response = (id: string) => state.responses.find((r) => r.questionId === id)!;
  const status = QUESTIONS.map((q) => deriveStatus(response(q.id)));
  const rank = { high: 0, medium: 1, low: 2 };
  const steps = QUESTIONS.map((q, i) => {
    const found = state.findings
      .filter((f) => f.questionId === q.id && f.status !== "resolved" && f.type !== "not-applicable")
      .sort((a, b) => rank[a.priority] - rank[b.priority])[0];
    const next = found && state.actions.find((a) => a.findingId === found.id && a.status !== "done");
    const topic = TOPICS.find((t) => t.id === q.topic)!.title[lang];
    return {
      question: i,
      kind: kindOf(status[i]!),
      order: found ? rank[found.priority] : 3,
      label: next ? both(next.title)[lang] : found ? both(found.title)[lang] : `${topic}: ${names.status[status[i]!]}`,
    };
  })
    .filter((s) => isOpen(s.kind))
    .sort((a, b) => a.order - b.order || Number(b.kind === "gap") - Number(a.kind === "gap") || a.question - b.question)
    .map(({ question, label }) => ({ question, label }));

  const example = response(CASE_ID);
  const doc = state.evidence.find((e) => example.evidenceIds.includes(e.id))!;
  const section = (i: number): Section => ({ heading: both(doc.sections[i]!.heading), body: both(doc.sections[i]!.body) });
  return {
    lang,
    status,
    steps,
    face: faceOf(example, names, lang),
    procedure: { id: doc.id, version: doc.version, title: both(doc.title), receive: section(0), time: section(1) },
    evidence: state.evidence.map((e) => ({ id: e.id, title: both(e.title), version: e.version, date: e.documentDate })),
  };
}

/** Eight groups on a ring with a gap between them. Individual rights and service providers face the far end. */
export const RING = 21;
export const STACK_ANGLE: number[] = [];
export const TOPIC_ANGLE: number[] = [];
{
  const gap = 0.9, unit = (2 * Math.PI) / (COUNT + TOPICS.length * gap), cuts: number[] = [];
  let a = 0;
  for (const t of TOPICS) {
    const n = QUESTIONS.filter((q) => q.topic === t.id).length, from = a + (gap * unit) / 2;
    for (let i = 0; i < n; i++) STACK_ANGLE.push(from + (i + 0.5) * unit);
    TOPIC_ANGLE.push(from + (n * unit) / 2);
    a += (n + gap) * unit;
    cuts.push(a);
  }
  const shift = -Math.PI / 2 - cuts[4]!;
  for (const list of [STACK_ANGLE, TOPIC_ANGLE]) list.forEach((v, i) => (list[i] = v + shift));
}
