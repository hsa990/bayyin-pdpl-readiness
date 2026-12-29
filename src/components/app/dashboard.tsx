"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { computeMetrics, type Ratio } from "@/domain/metrics";
import { QUESTION_BY_ID, TOPICS } from "@/domain/questions";
import { PRIORITIES } from "@/domain/schema";
import { isOverdue, UNRESOLVED } from "@/domain/status";
import { traceOf } from "@/domain/trace";
import { useLang } from "@/i18n/provider";
import { cn } from "@/lib/cn";
import { daysBetween } from "@/lib/format";
import { Badge, STATUS_TONE } from "../ui/badge";
import { buttonClass } from "../ui/button";
import { TraceLine, TraceNode } from "../ui/trace";
import { useAssessment, useToday } from "./hooks";
import { Page } from "./shell";

function Meter({ label, ratio, note }: { label: string; ratio: Ratio; note: string }) {
  const { t } = useLang();
  return (
    <div className="border-t border-line-strong pt-4">
      <h3 className="font-medium">{label}</h3>
      <p className="heading mt-1 text-3xl">
        {ratio.value} <span className="text-lg text-slate">{t.common.of} {ratio.of}</span>
      </p>
      <div aria-hidden className="mt-3 flex h-2 gap-[3px]">
        {Array.from({ length: ratio.of }, (_, i) => (
          <span key={i} className={cn("max-w-6 flex-1 rounded-[1px]", i < ratio.value ? "bg-emerald" : "bg-line")} />
        ))}
      </div>
      <p className="mt-3 text-sm text-slate">{note}</p>
    </div>
  );
}

const Heading = ({ children }: { children: ReactNode }) => <h2 className="heading text-xl">{children}</h2>;

export function Dashboard() {
  const { lang, t, tx } = useLang();
  const state = useAssessment();
  const today = useToday();
  const m = computeMetrics(state, today);
  const base = `/${lang}/demo`;
  const responses = new Map(state.responses.map((r) => [r.questionId, r]));

  const overdue = state.actions.filter((a) => isOverdue(a, today)).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const high = state.findings.filter(
    (f) =>
      f.priority === "high" &&
      f.status !== "resolved" &&
      f.type !== "not-applicable" &&
      !overdue.some((a) => a.findingId === f.id),
  );
  const unresolved = m.byTopic.flatMap((g) => g.items.filter((i) => UNRESOLVED.includes(i.status)));

  return (
    <Page>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
        <div className="max-w-2xl">
          <h1 className="text-slate">{t.dashboard.title}</h1>
          <p className="display mt-1 text-4xl sm:text-5xl">{t.dashboard.summary(m.openFindingsTotal, m.overdue)}</p>
          <p className="mt-4 max-w-xl text-slate">{t.dashboard.summaryBody}</p>
        </div>
        <Link href={`${base}/assessment`} className={buttonClass()}>
          {t.dashboard.continue}
        </Link>
      </div>

      <div className="mt-10 grid gap-10 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <section className="rounded-lg border border-line bg-sheet p-5 sm:p-7">
          <Heading>{t.dashboard.traceTitle}</Heading>
          <p className="mt-1 max-w-xl text-sm text-slate">{t.dashboard.traceBody}</p>
          <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate">
            {(["full", "part", "issue", "none"] as const).map((s) => (
              <li key={s} className="flex items-center gap-2">
                <svg viewBox="0 0 16 16" className="size-4 rtl:-scale-x-100" aria-hidden>
                  <TraceNode x={8} y={8} state={s} />
                </svg>
                {t.dashboard.legend[s]}
              </li>
            ))}
          </ul>
          <div className="mt-6 gap-x-10 lg:columns-2">
            {m.byTopic.map((group) => (
              <section key={group.topic} className="mb-6 break-inside-avoid">
                <h3 className="mb-1 font-medium">{tx(TOPICS.find((x) => x.id === group.topic)!.title)}</h3>
                <ul>
                  {group.items.map(({ questionId, status }) => {
                    const r = responses.get(questionId);
                    return (
                      <li key={questionId} className="border-t border-line">
                        <Link
                          href={`${base}/assessment?q=${questionId}`}
                          title={tx(QUESTION_BY_ID[questionId]!.question)}
                          className="-mx-2 flex min-h-11 items-center gap-3 rounded-sm px-2 text-sm hover:bg-wash"
                        >
                          <bdi className="w-14 shrink-0 text-slate">{questionId}</bdi>
                          {r && <TraceLine trace={traceOf(r)} />}
                          <span className="ms-auto text-end">{t.status[status]}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </section>

        <div className="space-y-10">
          <section>
            <Heading>{t.dashboard.attention}</Heading>
            {overdue.length + high.length === 0 ? (
              <p className="mt-3 text-slate">{t.dashboard.attentionEmpty}</p>
            ) : (
              <ul className="mt-3">
                {overdue.map((a) => (
                  <li key={a.id} className="border-t border-line py-3">
                    <Link href={`${base}/remediation?a=${a.id}`} className="font-medium underline-offset-4 hover:underline">
                      <span dir="auto">{tx(a.title)}</span>
                    </Link>
                    <p className="mt-0.5 text-sm font-medium text-red">{t.dashboard.overdueBy(daysBetween(a.dueDate, today))}</p>
                  </li>
                ))}
                {high.map((f) => (
                  <li key={f.id} className="border-t border-line py-3">
                    <Link href={`${base}/findings?f=${f.id}`} className="font-medium underline-offset-4 hover:underline">
                      <span dir="auto">{tx(f.title)}</span>
                    </Link>
                    <p className="mt-0.5 text-sm text-slate">{t.dashboard.highFinding}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section>
            <Heading>{t.dashboard.findings}</Heading>
            <dl className="mt-3 space-y-2.5">
              {PRIORITIES.map((p) => (
                <div key={p} className="grid grid-cols-[5.5rem_1fr_1.5rem] items-center gap-3">
                  <dt>{t.priority[p]}</dt>
                  <div aria-hidden className="h-3">
                    <div
                      className={cn("h-full rounded-e-[3px]", p === "high" ? "bg-red" : p === "medium" ? "bg-amber-line" : "bg-line-strong")}
                      style={{ width: `${(m.openFindings[p] / Math.max(1, m.openFindingsTotal)) * 100}%` }}
                    />
                  </div>
                  <dd className="text-end font-medium">{m.openFindings[p]}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-sm text-slate">{t.dashboard.findingsNote}</p>
          </section>
        </div>
      </div>

      <div className="mt-12 grid gap-8 md:grid-cols-3">
        <Meter label={t.dashboard.answered} ratio={m.answered} note={t.dashboard.answeredNote(m.unknown)} />
        <Meter label={t.dashboard.evidence} ratio={m.evidenceLinked} note={t.dashboard.evidenceNote(m.evidenceSupporting.value)} />
        <Meter label={t.dashboard.progress} ratio={m.remediation} note={t.dashboard.progressNote} />
      </div>
      <dl className="mt-8 grid gap-8 md:grid-cols-3">
        {[
          [t.dashboard.review, m.awaitingReview, t.dashboard.reviewNote],
          [t.dashboard.overdue, m.overdue, t.dashboard.overdueNote],
          [t.dashboard.unresolvedTitle, m.unresolved, t.dashboard.unresolvedBody],
        ].map(([label, value, note]) => (
          <div key={label} className="border-t border-line-strong pt-4">
            <dt className="font-medium">{label}</dt>
            <dd className="heading mt-1 text-3xl">{value}</dd>
            <dd className="mt-1 text-sm text-slate">{note}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-14">
        <Heading>{t.dashboard.unresolvedTitle}</Heading>
        {unresolved.length === 0 && <p className="mt-1 text-slate">{t.report.noUnresolved}</p>}
        <ul className="mt-4">
          {unresolved.map(({ questionId, status }) => (
            <li key={questionId} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 border-t border-line py-3">
              <Link href={`${base}/assessment?q=${questionId}`} className="max-w-3xl underline-offset-4 hover:underline">
                {tx(QUESTION_BY_ID[questionId]!.question)}
              </Link>
              <Badge tone={STATUS_TONE[status]}>{t.status[status]}</Badge>
            </li>
          ))}
        </ul>
      </section>
    </Page>
  );
}
