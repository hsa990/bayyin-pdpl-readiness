import { z } from "zod";

/**
 * The shape of everything the demo stores. Imported files pass through this schema,
 * so it is also the trust boundary for data the app did not create itself.
 */
export const SCHEMA_VERSION = 1;

const short = z.string().max(300);
const long = z.string().max(4000);
const localized = (inner: z.ZodString) => z.object({ en: inner, ar: inner }).strict();
const text = z.union([short, localized(short)]);
const longText = z.union([long, localized(long)]);
const id = z.string().regex(/^[A-Za-z0-9-]{1,40}$/);
const iso = z.iso.datetime();
const day = z.iso.date();

export const ANSWERS = ["yes", "partial", "no", "unknown", "na"] as const;
export const SUPPORT = ["not-reviewed", "supports", "partial", "does-not-support"] as const;
export const CONCLUSIONS = [
  "pending",
  "no-gap",
  "confirmed-gap",
  "missing-evidence",
  "needs-clarification",
  "not-applicable",
] as const;
export const FINDING_TYPES = [
  "confirmed-gap",
  "missing-evidence",
  "needs-clarification",
  "not-applicable",
] as const;
export const PRIORITIES = ["high", "medium", "low"] as const;
export const FINDING_STATUSES = ["open", "in-progress", "resolved"] as const;
export const ACTION_STATUSES = ["todo", "doing", "review", "done"] as const;
export const DOC_STATUSES = ["not-reviewed", "accepted", "needs-update"] as const;
export const HISTORY_TYPES = [
  "answer",
  "evidence-linked",
  "evidence-unlinked",
  "support",
  "conclusion",
  "review-reset",
] as const;

export const historySchema = z
  .object({ at: iso, type: z.enum(HISTORY_TYPES), from: short.optional(), to: short.optional() })
  .strict();

export const responseSchema = z
  .object({
    questionId: id,
    /** 1. What the organization says. */
    answer: z.enum(ANSWERS).nullable(),
    naReason: longText,
    notes: longText,
    /** 2. Whether the linked evidence backs that up. */
    evidenceIds: z.array(id).max(30),
    support: z.enum(SUPPORT),
    /** 3. What the reviewer concludes. */
    conclusion: z.enum(CONCLUSIONS),
    reviewNote: longText,
    history: z.array(historySchema).max(300),
  })
  .strict();

export const evidenceSchema = z
  .object({
    id,
    title: text,
    description: longText,
    owner: text,
    version: short,
    documentDate: day,
    status: z.enum(DOC_STATUSES),
    origin: z.enum(["seed", "upload"]),
    sections: z.array(z.object({ heading: text, body: longText }).strict()).max(20),
    file: z
      .object({ name: z.string().max(120), type: z.string().max(100), size: z.number().int().nonnegative() })
      .strict()
      .nullable(),
  })
  .strict();

export const findingSchema = z
  .object({
    id,
    title: text,
    questionId: id,
    observation: longText,
    evidenceNote: longText,
    evidenceIds: z.array(id).max(30),
    type: z.enum(FINDING_TYPES),
    impact: longText,
    priority: z.enum(PRIORITIES),
    rationale: longText,
    owner: text,
    recommendation: longText,
    status: z.enum(FINDING_STATUSES),
    createdAt: iso,
  })
  .strict();

export const actionSchema = z
  .object({
    id,
    title: text,
    findingId: id,
    owner: text,
    dueDate: day,
    priority: z.enum(PRIORITIES),
    status: z.enum(ACTION_STATUSES),
    closureNote: longText,
    closureEvidenceIds: z.array(id).max(30),
    confirmedAt: iso.nullable(),
  })
  .strict();

export const PROFILE_FIELDS = [
  "activities",
  "dataCategories",
  "individuals",
  "purposes",
  "systems",
  "storage",
  "responsibilities",
  "scope",
  "exclusions",
] as const;

export const profileSchema = z
  .object({
    name: text,
    sector: text,
    employees: z.number().int().min(1).max(1_000_000),
    assessmentDate: day,
    reviewer: text,
    fields: z
      .object({
        activities: longText,
        dataCategories: longText,
        individuals: longText,
        purposes: longText,
        systems: longText,
        storage: longText,
        responsibilities: longText,
        scope: longText,
        exclusions: longText,
      })
      .strict(),
  })
  .strict();

export const stateSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    profile: profileSchema,
    responses: z.array(responseSchema).max(100),
    evidence: z.array(evidenceSchema).max(200),
    findings: z.array(findingSchema).max(300),
    actions: z.array(actionSchema).max(500),
    updatedAt: iso,
  })
  .strict();

export type AssessmentState = z.infer<typeof stateSchema>;
export type Response = z.infer<typeof responseSchema>;
export type Evidence = z.infer<typeof evidenceSchema>;
export type Finding = z.infer<typeof findingSchema>;
export type Action = z.infer<typeof actionSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type ProfileField = (typeof PROFILE_FIELDS)[number];
export type Answer = (typeof ANSWERS)[number];
export type Support = (typeof SUPPORT)[number];
export type Conclusion = (typeof CONCLUSIONS)[number];
export type FindingType = (typeof FINDING_TYPES)[number];
export type FindingStatus = (typeof FINDING_STATUSES)[number];
export type Priority = (typeof PRIORITIES)[number];
export type ActionStatus = (typeof ACTION_STATUSES)[number];
export type DocStatus = (typeof DOC_STATUSES)[number];
export type HistoryType = (typeof HISTORY_TYPES)[number];
