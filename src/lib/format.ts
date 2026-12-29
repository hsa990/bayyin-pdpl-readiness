import type { LegalRef } from "@/domain/questions";
import { SOURCES } from "@/domain/sources";
import type { Lang } from "@/domain/text";

const LOCALE = { en: "en-GB", ar: "ar-SA-u-nu-latn-ca-gregory" } as const;

/** Accepts a stored day (YYYY-MM-DD) or a full timestamp. */
export function formatDate(value: string, lang: Lang) {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(value);
  return new Intl.DateTimeFormat(LOCALE[lang], {
    day: "numeric",
    month: "long",
    year: "numeric",
    ...(day ? { timeZone: "UTC" } : {}),
  }).format(new Date(value));
}

export const formatDateTime = (value: string, lang: Lang) =>
  new Intl.DateTimeFormat(LOCALE[lang], { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

export const formatSize = (bytes: number, lang: Lang) => {
  const mb = bytes >= 1024 * 1024;
  const n = mb ? bytes / 1024 / 1024 : Math.max(1, bytes / 1024);
  const unit = lang === "ar" ? (mb ? "ميجابايت" : "كيلوبايت") : mb ? "MB" : "KB";
  return `${n.toFixed(mb ? 1 : 0)} ${unit}`;
};

export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

const AR_LETTERS: Record<string, string> = { a: "أ", b: "ب", c: "ج", d: "د", e: "هـ", f: "و", g: "ز", h: "ح" };

export function citation(ref: LegalRef, lang: Lang) {
  const source = SOURCES[ref.source].short[lang];
  if (!ref.article) return source;
  if (lang === "en")
    return `${source}, Article ${ref.article}${ref.paragraphs ? `, para. ${ref.paragraphs}` : ""}`;
  const paragraphs = ref.paragraphs
    ?.replace(/\(([a-h])\)/g, (_, l: string) => `(${AR_LETTERS[l]})`)
    .replace(/, /g, "، ");
  return `${source}، المادة ${ref.article}${paragraphs ? `، الفقرة ${paragraphs}` : ""}`;
}
