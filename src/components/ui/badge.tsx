import type { ReactNode } from "react";
import type { Conclusion, DocStatus, FindingType, Priority } from "@/domain/schema";
import type { ItemStatus } from "@/domain/status";
import { cn } from "@/lib/cn";

export type Tone = "good" | "review" | "strong" | "urgent" | "neutral" | "dark";

const TONES: Record<Tone, string> = {
  good: "bg-emerald-soft text-emerald-deep",
  review: "bg-amber-soft text-amber",
  strong: "bg-amber text-white print:text-ink",
  urgent: "bg-red-soft text-red",
  neutral: "bg-wash text-slate",
  dark: "bg-steel text-paper",
};

export const Badge = ({ tone, children }: { tone: Tone; children: ReactNode }) => (
  <span className={cn("inline-flex items-center rounded-sm px-2 py-0.5 text-xs font-medium", TONES[tone])}>
    {children}
  </span>
);

export const STATUS_TONE: Record<ItemStatus, Tone> = {
  unanswered: "neutral",
  "na-unexplained": "review",
  gap: "strong",
  "needs-clarification": "review",
  unknown: "review",
  unsupported: "review",
  "awaiting-review": "neutral",
  "legal-unverified": "review",
  "not-applicable": "neutral",
  supported: "good",
};
export const TYPE_TONE: Record<FindingType, Tone> = {
  "confirmed-gap": "strong",
  "missing-evidence": "review",
  "needs-clarification": "review",
  "not-applicable": "neutral",
};
export const CONCLUSION_TONE: Record<Conclusion, Tone> = {
  ...TYPE_TONE,
  pending: "neutral",
  "no-gap": "good",
};
export const PRIORITY_TONE: Record<Priority, Tone> = { high: "urgent", medium: "review", low: "neutral" };
export const DOC_TONE: Record<DocStatus, Tone> = {
  "not-reviewed": "neutral",
  accepted: "good",
  "needs-update": "review",
};
