import { QUESTION_BY_ID, QUESTIONS } from "./questions";
import { SCHEMA_VERSION, stateSchema, type AssessmentState } from "./schema";

export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
const FORMAT = "bayyin-assessment";

export type ImportError =
  | "too-large"
  | "not-json"
  | "wrong-format"
  | "newer-version"
  | "unsupported-version"
  | "invalid"
  | "broken-links";

export type ImportResult =
  | { ok: true; state: AssessmentState }
  | { ok: false; error: ImportError; detail?: string };

/** Upgrades one version at a time: migrations[1] turns a v1 state into v2, and so on. */
const migrations: Record<number, (state: unknown) => unknown> = {};

export const serialize = (state: AssessmentState) =>
  JSON.stringify(
    { format: FORMAT, schemaVersion: SCHEMA_VERSION, synthetic: true, exportedAt: new Date().toISOString(), state },
    null,
    2,
  );

/** First broken reference or duplicate, or null when every link resolves. */
export function findBrokenLink(s: AssessmentState): string | null {
  const unique = (ids: string[]) => new Set(ids).size === ids.length;
  if (!unique(s.responses.map((r) => r.questionId))) return "responses";
  if (!unique(s.evidence.map((e) => e.id))) return "evidence";
  if (!unique(s.findings.map((f) => f.id))) return "findings";
  if (!unique(s.actions.map((a) => a.id))) return "actions";

  const evidence = new Set(s.evidence.map((e) => e.id));
  const findings = new Set(s.findings.map((f) => f.id));
  const missing = (ids: string[]) => ids.find((x) => !evidence.has(x));
  for (const r of s.responses) {
    if (!QUESTION_BY_ID[r.questionId]) return r.questionId;
    const m = missing(r.evidenceIds);
    if (m) return `${r.questionId} → ${m}`;
  }
  if (s.responses.length !== QUESTIONS.length) return "responses";
  for (const f of s.findings) {
    if (!QUESTION_BY_ID[f.questionId]) return `${f.id} → ${f.questionId}`;
    const m = missing(f.evidenceIds);
    if (m) return `${f.id} → ${m}`;
  }
  for (const a of s.actions) {
    if (!findings.has(a.findingId)) return `${a.id} → ${a.findingId}`;
    const m = missing(a.closureEvidenceIds);
    if (m) return `${a.id} → ${m}`;
    // "Done" is meaningful only with a recorded confirmation, so a file cannot claim one without the other.
    if ((a.status === "done") !== (a.confirmedAt !== null)) return a.id;
  }
  return null;
}

export function validateState(input: unknown): ImportResult {
  const version = (input as { schemaVersion?: unknown } | null)?.schemaVersion;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1)
    return { ok: false, error: "wrong-format" };
  if (version > SCHEMA_VERSION) return { ok: false, error: "newer-version" };
  let candidate = input;
  for (let v = version; v < SCHEMA_VERSION; v++) {
    const migrate = migrations[v];
    if (!migrate) return { ok: false, error: "unsupported-version" };
    candidate = migrate(candidate);
  }
  const parsed = stateSchema.safeParse(candidate);
  if (!parsed.success)
    return { ok: false, error: "invalid", detail: parsed.error.issues[0]?.path.join(".") };
  const broken = findBrokenLink(parsed.data);
  if (broken) return { ok: false, error: "broken-links", detail: broken };
  return { ok: true, state: parsed.data };
}

export function parseImport(raw: string): ImportResult {
  if (new Blob([raw]).size > MAX_IMPORT_BYTES) return { ok: false, error: "too-large" };
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, error: "not-json" };
  }
  const envelope = json as { format?: unknown; state?: unknown } | null;
  if (!envelope || typeof envelope !== "object" || envelope.format !== FORMAT)
    return { ok: false, error: "wrong-format" };
  return validateState(envelope.state);
}
