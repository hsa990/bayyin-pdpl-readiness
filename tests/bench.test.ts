import { describe, expect, it } from "vitest";
import { differs, PLATES, reachOf, SHOWN, shownOf, stopOf, TRIAL_ANSWERS, withAnswer, withConclusion, withShown } from "@/components/marketing/bench";
import type { Response } from "@/domain/schema";
import { createSeed } from "@/domain/seed";
import { allowedConclusions, deriveStatus } from "@/domain/status";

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

describe("the bench", () => {
  it.each(SAMPLES)("%s: light passes only when the record is supported, and no choice is illegal", (id) => {
    const states = reachable(record(id));
    // 4 answers x 5 evidence choices x 4 conclusions, plus "no gap" for a supported yes.
    expect(states).toHaveLength(81);
    for (const r of states) {
      expect(reachOf(r) === 1).toBe(deriveStatus(r) === "supported");
      expect(allowedConclusions(r)).toContain(r.conclusion);
    }
  });

  it("shows where each record stops", () => {
    expect(SAMPLES.map((id) => stopOf(record(id)))).toEqual([1, 0, 1, null, 0]);
  });

  it("GOV-03 still stops at the last plate with the best value on all three", () => {
    const best = withConclusion(withShown(withAnswer(record("GOV-03"), "yes"), "supports"), "no-gap");
    expect(best.conclusion).toBe("no-gap");
    expect(deriveStatus(best)).toBe("legal-unverified");
    expect(reachOf(best)).toBe(PLATES[2]);
  });

  it("pulls back when the answer or the document goes", () => {
    const r = record("TRN-01");
    expect(reachOf(withAnswer(r, "unknown"))).toBe(PLATES[0]);
    expect(reachOf(withShown(r, "none"))).toBe(PLATES[1]);
    expect(withShown(r, "none").conclusion).toBe("pending");
  });

  it("knows a trial from the record, and the way back", () => {
    const r = record("RGT-01");
    const trial = withShown(r, "none");
    expect(differs(trial, r)).toBe(true);
    expect(differs(withShown(trial, "does-not-support"), r)).toBe(false);
    expect(r.evidenceIds).toEqual(["EV-04"]);
  });
});
