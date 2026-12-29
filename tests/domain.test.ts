import { describe, expect, it } from "vitest";
import { checkFile, MAX_FILE_BYTES, safeFilename } from "@/domain/files";
import { parseImport, serialize, validateState } from "@/domain/io";
import { computeMetrics } from "@/domain/metrics";
import { QUESTIONS } from "@/domain/questions";
import { buildReport } from "@/domain/report";
import type { AssessmentState, Response } from "@/domain/schema";
import { createSeed } from "@/domain/seed";
import { SOURCES } from "@/domain/sources";
import {
  allowedConclusions,
  canConfirm,
  deriveStatus,
  isOverdue,
  suggestFindingType,
  toDay,
} from "@/domain/status";

const NOW = new Date(2026, 11, 29, 12);
const TODAY = toDay(NOW);
const seed = () => createSeed(NOW);
const response = (over: Partial<Response> = {}): Response => ({
  questionId: "TRN-01",
  answer: "yes",
  naReason: "",
  notes: "",
  evidenceIds: ["EV-01"],
  support: "supports",
  conclusion: "no-gap",
  reviewNote: "",
  history: [],
  ...over,
});

describe("assessment status", () => {
  it("supports an item only with a yes, supporting evidence and a clear review", () => {
    expect(deriveStatus(response())).toBe("supported");
  });
  it("never treats a bare yes as supported, whatever the reviewer selected", () => {
    expect(deriveStatus(response({ evidenceIds: [] }))).toBe("unsupported");
    expect(
      deriveStatus(response({ evidenceIds: [], support: "not-reviewed", conclusion: "pending" })),
    ).toBe("unsupported");
  });
  it("waits for review when evidence is linked but not assessed", () => {
    expect(deriveStatus(response({ support: "not-reviewed", conclusion: "pending" }))).toBe("awaiting-review");
    expect(deriveStatus(response({ support: "partial" }))).toBe("awaiting-review");
    expect(deriveStatus(response({ answer: "partial" }))).toBe("awaiting-review");
  });
  it("requires an explanation for not applicable", () => {
    const na = response({ answer: "na", evidenceIds: [], conclusion: "not-applicable" });
    expect(deriveStatus(na)).toBe("na-unexplained");
    expect(deriveStatus({ ...na, naReason: "   " })).toBe("na-unexplained");
    expect(deriveStatus({ ...na, naReason: "No health data" })).toBe("not-applicable");
    expect(deriveStatus({ ...na, naReason: "No health data", conclusion: "pending" })).toBe("awaiting-review");
  });
  it("keeps unknown visible even when a document is attached", () => {
    expect(deriveStatus(response({ answer: "unknown", conclusion: "pending" }))).toBe("unknown");
  });
  it("does not turn missing evidence into a confirmed gap", () => {
    const r = response({ evidenceIds: [], support: "not-reviewed", conclusion: "missing-evidence" });
    expect(deriveStatus(r)).toBe("unsupported");
    expect(suggestFindingType(r)).toBe("missing-evidence");
  });
  it("caps items that rest on an unverified legal mapping", () => {
    expect(deriveStatus(response({ questionId: "GOV-03" }))).toBe("legal-unverified");
  });
  it("offers a clear conclusion only when evidence supports a yes", () => {
    expect(allowedConclusions(response())).toContain("no-gap");
    expect(allowedConclusions(response({ evidenceIds: [] }))).not.toContain("no-gap");
    expect(allowedConclusions(response({ answer: "no" }))).not.toContain("no-gap");
    expect(allowedConclusions(response({ answer: null }))).toEqual(["pending"]);
  });
});

describe("actions", () => {
  const action = () => structuredClone(seed().actions[0]!);
  it("is overdue only after the due date and only while unfinished", () => {
    expect(isOverdue({ ...action(), dueDate: TODAY }, TODAY)).toBe(false);
    expect(isOverdue({ ...action(), dueDate: "2026-12-28" }, TODAY)).toBe(true);
    expect(isOverdue({ ...action(), dueDate: "2026-12-28", status: "done" }, TODAY)).toBe(false);
  });
  it("needs a note or a document before a reviewer can confirm closure", () => {
    expect(canConfirm(action())).toBe(false);
    expect(canConfirm({ ...action(), closureNote: "Done" })).toBe(true);
    expect(canConfirm({ ...action(), closureEvidenceIds: ["EV-01"] })).toBe(true);
  });
});

describe("metrics", () => {
  it("matches the seeded assessment", () => {
    const m = computeMetrics(seed(), TODAY);
    expect(m.answered).toEqual({ value: 19, of: 20 });
    expect(m.unknown).toBe(3);
    expect(m.evidenceLinked).toEqual({ value: 10, of: 13 });
    expect(m.openFindings).toEqual({ high: 4, medium: 3, low: 1 });
    expect(m.overdue).toBe(2);
    expect(m.remediation).toEqual({ value: 1, of: 8 });
    expect(m.statuses.supported).toBe(4);
  });
  it("counts each question once across statuses", () => {
    const m = computeMetrics(seed(), TODAY);
    expect(Object.values(m.statuses).reduce((a, b) => a + b, 0)).toBe(QUESTIONS.length);
    expect(m.byTopic.flatMap((t) => t.items)).toHaveLength(QUESTIONS.length);
  });
  it("uses only yes and partial answers as the evidence denominator", () => {
    const s = seed();
    s.responses = s.responses.map((r) => ({ ...r, answer: "no" as const }));
    expect(computeMetrics(s, TODAY).evidenceLinked).toEqual({ value: 0, of: 0 });
  });
  it("excludes resolved findings from the open count", () => {
    const s = seed();
    s.findings = s.findings.map((f) => ({ ...f, status: "resolved" as const }));
    expect(computeMetrics(s, TODAY).openFindingsTotal).toBe(0);
  });
});

describe("import and export", () => {
  const tampered = (change: (s: AssessmentState) => void) => {
    const s = seed();
    change(s);
    return validateState(s);
  };
  it("round-trips the full state", () => {
    const s = seed();
    expect(parseImport(serialize(s))).toEqual({ ok: true, state: s });
  });
  it.each([
    ["not json", "{", "not-json"],
    ["another format", JSON.stringify({ format: "other", state: {} }), "wrong-format"],
    ["null", "null", "wrong-format"],
    ["an array", "[]", "wrong-format"],
  ])("rejects %s", (_name, raw, error) => {
    expect(parseImport(raw)).toMatchObject({ ok: false, error });
  });
  it("rejects files over the size limit", () => {
    expect(parseImport(" ".repeat(2 * 1024 * 1024 + 1))).toMatchObject({ error: "too-large" });
  });
  it("rejects a newer schema instead of guessing", () => {
    expect(validateState({ ...seed(), schemaVersion: 99 })).toMatchObject({ error: "newer-version" });
  });
  it("rejects unknown answers, extra keys and bad dates", () => {
    expect(
      tampered((s) => {
        (s.responses[0] as unknown as { answer: string }).answer = "compliant";
      }),
    ).toMatchObject({ error: "invalid" });
    expect(tampered((s) => void Object.assign(s, { extra: 1 }))).toMatchObject({ error: "invalid" });
    expect(tampered((s) => void (s.actions[0]!.dueDate = "2026-13-40"))).toMatchObject({ error: "invalid" });
  });
  it("rejects dangling references, duplicates and missing questions", () => {
    const broken = { error: "broken-links" };
    expect(tampered((s) => void (s.responses[0]!.evidenceIds = ["EV-99"]))).toMatchObject(broken);
    expect(tampered((s) => void (s.actions[0]!.findingId = "F-99"))).toMatchObject(broken);
    expect(tampered((s) => void s.evidence.push(s.evidence[0]!))).toMatchObject(broken);
    expect(tampered((s) => void s.responses.pop())).toMatchObject(broken);
  });
  it("rejects a done action without a reviewer confirmation", () => {
    expect(tampered((s) => void (s.actions[0]!.status = "done"))).toMatchObject({ error: "broken-links" });
  });
});

describe("uploads", () => {
  const file = (name: string, body: BlobPart) => new File([body], name);
  it("strips paths, bidi overrides and markup from names", () => {
    expect(safeFilename("../../etc/passwd.txt")).toBe("passwd.txt");
    expect(safeFilename("C:\\x\\report.PDF")).toBe("report.pdf");
    expect(safeFilename("inv\u202Efdp.txt")).toBe("invfdp.txt");
    expect(safeFilename("<img src=x>.png")).toBe("img srcx.png");
    expect(safeFilename("سياسة الاحتفاظ.pdf")).toBe("سياسة الاحتفاظ.pdf");
  });
  it("checks extension, size and signature", async () => {
    expect(await checkFile(file("a.html", "<b>"))).toMatchObject({ error: "type" });
    expect(await checkFile(file("a.svg", "<svg/>"))).toMatchObject({ error: "type" });
    expect(await checkFile(file("a.txt", ""))).toMatchObject({ error: "empty" });
    expect(await checkFile(file("a.txt", new Uint8Array(MAX_FILE_BYTES + 1)))).toMatchObject({ error: "size" });
    expect(await checkFile(file("a.pdf", "<script>"))).toMatchObject({ error: "content" });
    expect(await checkFile(file("a.pdf", "%PDF-1.7"))).toEqual({
      ok: true,
      name: "a.pdf",
      type: "application/pdf",
    });
  });
});

describe("content integrity", () => {
  it("has 20 questions, each mapped to a listed source", () => {
    expect(QUESTIONS).toHaveLength(20);
    for (const q of QUESTIONS) {
      expect(q.refs.length).toBeGreaterThan(0);
      for (const r of q.refs) expect(SOURCES[r.source]).toBeDefined();
    }
  });
  it("maps verified questions only to verified, binding sources", () => {
    for (const q of QUESTIONS.filter((x) => x.verification === "verified"))
      for (const r of q.refs) {
        expect(SOURCES[r.source].verification).toBe("verified");
        expect(["law", "regulation"]).toContain(SOURCES[r.source].kind);
        expect(r.article).toBeGreaterThan(0);
      }
  });
  it("stays within the article range of each instrument", () => {
    const max: Record<string, number> = { pdpl: 43, ir: 38, transfer: 9 };
    for (const r of QUESTIONS.flatMap((q) => q.refs))
      if (r.article) expect(r.article).toBeLessThanOrEqual(max[r.source]!);
  });
  it("produces a valid seed whose report reflects edits", () => {
    const s = seed();
    expect(validateState(s).ok).toBe(true);
    s.findings[0]!.title = "Edited title";
    s.responses[0]!.answer = null;
    const report = buildReport(s, TODAY);
    expect(report.findings.some((f) => f.finding.title === "Edited title")).toBe(true);
    expect(report.unresolved.map((u) => u.question.id)).toContain("GOV-01");
    expect(report.sources.used.map((x) => x.id).sort()).toEqual(["ir", "pdpl", "transfer"]);
  });
});
