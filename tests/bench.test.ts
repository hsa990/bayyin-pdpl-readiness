import { describe, expect, it } from "vitest";
import { differs, reasonOf, reopened, SHOWN, shownOf, TRIAL_ANSWERS, withAnswer, withConclusion, withShown, type Reason } from "@/components/marketing/bench";
import { isOpen, kindOf, stormData } from "@/components/marketing/film/storm-data";
import { BEATS, LENGTH, PARTS, STAYS, WORDS } from "@/components/marketing/film/storm-path";
import { QUESTIONS } from "@/domain/questions";
import type { Response } from "@/domain/schema";
import { createSeed } from "@/domain/seed";
import { allowedConclusions, deriveStatus, type ItemStatus } from "@/domain/status";
import { getDictionary } from "@/i18n";
import { LANGS } from "@/lib/site";

const seed = createSeed(new Date(2026, 11, 29, 12));
const record = (id: string) => seed.responses.find((r) => r.questionId === id)!;
const SAMPLES = ["RGT-01", "VEN-01", "DAT-02", "TRN-01", "GOV-03"];

/** Every state the three controls can lead to, found by pressing everything from everywhere. */
function reachable(start: Response) {
  const seen = new Map<string, Response>();
  const queue = [start];
  while (queue.length) {
    const r = queue.pop()!;
    const key = [r.answer, shownOf(r), r.conclusion].join("|");
    if (seen.has(key)) continue;
    seen.set(key, r);
    queue.push(
      ...TRIAL_ANSWERS.map((a) => withAnswer(r, a)),
      ...SHOWN.map((s) => withShown(r, s)),
      ...allowedConclusions(r).map((c) => withConclusion(r, c)),
    );
  }
  return [...seen.values()];
}

/** What each sentence claims, written out from the record rather than from reasonOf, and the statuses it can explain. */
const documented = (r: Response) => r.answer === "yes" && r.evidenceIds.length > 0;
const HOLDS: Record<Reason, { true: (r: Response) => boolean; explains: ItemStatus[] }> = {
  gap: { true: (r) => r.conclusion === "confirmed-gap", explains: ["gap"] },
  clarify: { true: (r) => r.conclusion === "needs-clarification", explains: ["needs-clarification"] },
  missing: { true: (r) => r.conclusion === "missing-evidence", explains: ["unsupported"] },
  answer: { true: (r) => r.answer !== "yes", explains: ["unanswered", "unknown", "awaiting-review"] },
  none: { true: (r) => r.evidenceIds.length === 0, explains: ["unsupported"] },
  "not-reviewed": { true: (r) => documented(r) && r.support === "not-reviewed", explains: ["awaiting-review"] },
  partial: { true: (r) => documented(r) && r.support === "partial", explains: ["awaiting-review"] },
  "does-not-support": { true: (r) => documented(r) && r.support === "does-not-support", explains: ["awaiting-review", "gap"] },
  review: { true: (r) => documented(r) && r.support === "supports" && r.conclusion === "pending", explains: ["awaiting-review"] },
  unverified: { true: (r) => documented(r) && r.conclusion === "no-gap", explains: ["legal-unverified"] },
  through: { true: (r) => documented(r) && r.conclusion === "no-gap", explains: ["supported"] },
};

describe("the question panel's rules", () => {
  it.each(SAMPLES)("%s: every reachable state is legal and its reason is true and explains its status", (id) => {
    const states = reachable(record(id));
    // 4 answers x 5 evidence choices x 4 conclusions, plus "no gap" for a supported yes.
    expect(states).toHaveLength(81);
    for (const r of states) {
      expect(allowedConclusions(r)).toContain(r.conclusion);
      const state = [r.answer, shownOf(r), r.conclusion].join(", ");
      const reason = HOLDS[reasonOf(r)];
      expect(reason.true(r), `${state}: ${reasonOf(r)}`).toBe(true);
      expect(reason.explains, `${state}: ${reasonOf(r)}`).toContain(deriveStatus(r));
    }
  });

  it("RGT-01: one state only is supported, and every kind of result can be reached", () => {
    const states = reachable(record("RGT-01"));
    expect(states.filter((r) => kindOf(deriveStatus(r)) === "full")).toHaveLength(1);
    expect(new Set(states.map((r) => kindOf(deriveStatus(r))))).toEqual(new Set(["full", "wait", "gap", "open"]));
    expect(new Set(states.map(reasonOf))).toEqual(
      new Set(["gap", "missing", "clarify", "answer", "none", "not-reviewed", "partial", "does-not-support", "review", "through"]),
    );
  });

  it("names the reason in each record as it stands", () => {
    expect(SAMPLES.map((id) => reasonOf(record(id)))).toEqual(["does-not-support", "gap", "none", "through", "answer"]);
  });

  it("GOV-03 never shows as supported, even with the best value on all three", () => {
    const best = withConclusion(withShown(withAnswer(record("GOV-03"), "yes"), "supports"), "no-gap");
    expect(best.conclusion).toBe("no-gap");
    expect(deriveStatus(best)).toBe("legal-unverified");
    expect(reasonOf(best)).toBe("unverified");
  });

  it("takes the conclusion back when the answer or the document goes", () => {
    const r = record("TRN-01");
    expect(withAnswer(r, "unknown").conclusion).toBe("pending");
    expect(withShown(r, "none").conclusion).toBe("pending");
  });

  it("opens the conclusion again when what it was drawn from changes, and gives it back with the old values", () => {
    const r = record("RGT-01");
    for (const a of ["partial", "no", "unknown"] as const) expect(reopened(withAnswer(r, a), r).conclusion, a).toBe("pending");
    const supported = reopened(withShown(r, "supports"), r);
    expect(deriveStatus(supported)).not.toBe(deriveStatus(r));
    expect(reopened(withShown(supported, "does-not-support"), r).conclusion).toBe("confirmed-gap");
  });

  it("knows a trial from the record, and the way back", () => {
    const r = record("RGT-01");
    const trial = withShown(r, "none");
    expect(differs(trial, r)).toBe(true);
    expect(differs(withShown(trial, "does-not-support"), r)).toBe(false);
    expect(r.evidenceIds).toEqual(["EV-04"]);
  });
});

describe.each(LANGS)("landing copy, %s", (lang) => {
  const l = getDictionary(lang).landing;

  it("keeps its fixed numbers in step with the records", () => {
    expect(QUESTIONS).toHaveLength(20);
    expect(seed.profile.employees).toBe(50);
    expect(l.closingBody).toContain("50");
    expect(l.workflow[1]!.body).toContain("20");
    const limit = record("RGT-01").evidenceIds.flatMap((id) => seed.evidence.find((e) => e.id === id)!.sections);
    expect(limit.some((s) => (s.body as { en: string }).en.includes("45 days"))).toBe(true);
    expect(l.claimBody).toContain("30");
    expect(l.gapTitle).toContain("45");
    expect(l.gapNote).toContain("30");
  });

  it("counts the open questions it is given", () => {
    expect(l.stepsBody(11)).toContain("11");
    expect(l.withinTitle(11)).toContain("11");
  });

  it("describes every part of the story", () => {
    expect(Object.keys(l.scenes)).toEqual(PARTS);
  });

  it("puts every open question into the plan once, the most urgent findings first", () => {
    const { status, conclusion } = getDictionary(lang);
    const data = stormData(seed, lang, { status, conclusion });
    const open = QUESTIONS.flatMap((_, i) => (isOpen(kindOf(data.status[i]!)) ? [i] : []));
    expect(data.steps.map((s) => s.question).sort((a, b) => a - b)).toEqual(open);
    expect(data.steps.every((s) => s.label.length > 3)).toBe(true);
    const rank = { high: 0, medium: 1, low: 2 };
    const urgency = data.steps.map(({ question }) =>
      Math.min(3, ...seed.findings.filter((f) => f.questionId === QUESTIONS[question]!.id && f.status !== "resolved" && f.type !== "not-applicable").map((f) => rank[f.priority])));
    expect(urgency).toEqual([...urgency].sort((a, b) => a - b));
  });
});

describe("the way through the story", () => {
  it("gives each part the screen to itself, and rests each picture while its words are whole", () => {
    PARTS.forEach((part, i) => {
      const [from, there, leave, gone] = WORDS[part];
      const [start, end] = STAYS[part];
      expect(BEATS[part]).toBeGreaterThanOrEqual(Math.max(0, there));
      expect(BEATS[part]).toBeLessThanOrEqual(leave);
      if (i) expect(from).toBeGreaterThanOrEqual(start);
      if (i) expect(STAYS[PARTS[i - 1]!][1]).toBe(start);
      if (i < PARTS.length - 1) expect(gone).toBeLessThanOrEqual(end);
    });
    expect(STAYS.end[1]).toBe(LENGTH);
  });
});
