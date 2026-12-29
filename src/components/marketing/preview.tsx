"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { Question } from "@/domain/questions";
import type { Evidence, Finding, Response } from "@/domain/schema";
import { deriveStatus } from "@/domain/status";
import { traceOf, type NodeState } from "@/domain/trace";
import { useLang } from "@/i18n/provider";
import { cn } from "@/lib/cn";
import { citation } from "@/lib/format";
import { Badge, STATUS_TONE, TYPE_TONE } from "../ui/badge";
import { buttonClass } from "../ui/button";
import { TraceNode } from "../ui/trace";

export type Sample = { question: Question; response: Response; docs: Evidence[]; findings: Finding[] };

/** The line of light from the hall: it runs on while the record holds, and gives out where it does not. */
function Part({ title, state, lit, last, children }: { title: string; state: NodeState; lit?: boolean; last?: boolean; children: ReactNode }) {
  return (
    <section className="relative pb-8 ps-9 last:pb-0 lg:pb-0 lg:ps-0 lg:pt-10">
      {!last && (
        <span
          aria-hidden
          className={cn(
            "absolute bottom-0 top-4 lg:bottom-auto lg:end-0 lg:start-3 lg:border-s-0",
            lit
              ? "start-[0.625rem] border-s-[3px] border-emerald lg:top-[0.625rem] lg:border-t-[3px]"
              : "start-[0.6875rem] border-s border-dashed border-line-strong lg:top-[0.6875rem] lg:border-t",
          )}
        />
      )}
      <svg viewBox="0 0 24 24" aria-hidden className="absolute start-0 top-0 size-6 rtl:-scale-x-100">
        <circle cx="12" cy="12" r="12" fill="var(--color-sheet)" />
        <TraceNode x={12} y={12} r={8} state={state} />
      </svg>
      <h3 className="text-slate">{title}</h3>
      <div className="mt-1.5 lg:pe-8">{children}</div>
    </section>
  );
}

/** Not a mock-up: the same records, rules and components as the demo. */
export function Preview({ samples }: { samples: Sample[] }) {
  const { lang, t, tx } = useLang();
  const [index, setIndex] = useState(0);
  const [docId, setDocId] = useState<string | null>(null);
  const { question: q, response: r, docs, findings } = samples[index]!;
  const trace = traceOf(r);
  const status = deriveStatus(r);
  const doc = docs.find((d) => d.id === docId);

  return (
    <div className="mt-12 overflow-hidden rounded-lg border border-line bg-sheet lg:grid lg:grid-cols-[19rem_minmax(0,1fr)]">
      <fieldset className="border-b border-line bg-wash p-4 lg:border-b-0 lg:border-e lg:p-5">
        <legend className="sr-only">{t.landing.demoPick}</legend>
        <p aria-hidden className="mb-3 px-1 font-medium">{t.landing.demoPick}</p>
        <div className="space-y-1.5">
          {samples.map((s, i) => (
            <label
              key={s.question.id}
              className={cn(
                "relative block cursor-pointer rounded-md border px-4 py-3 text-[0.9375rem] transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-emerald",
                i === index ? "border-ink bg-white forced-colors:border-4 forced-colors:border-[Highlight]" : "border-transparent hover:bg-paper",
              )}
            >
              <input
                type="radio"
                name="sample"
                className="absolute inset-0 cursor-pointer opacity-0"
                checked={i === index}
                onChange={() => {
                  setIndex(i);
                  setDocId(null);
                }}
              />
              {tx(s.question.question)}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="min-w-0 p-5 sm:p-8 lg:min-h-[35rem]" aria-live="polite">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <bdi className="text-slate">{q.id}</bdi>
          <span className="text-emerald-deep">{q.refs.map((x) => citation(x, lang)).join(lang === "ar" ? "؛ " : "; ")}</span>
          <Badge tone={STATUS_TONE[status]}>{t.status[status]}</Badge>
        </div>
        <p className="mt-4 max-w-2xl text-lg">{tx(q.paraphrase)}</p>

        <div className="mt-9 lg:grid lg:grid-cols-3">
          <Part title={t.landing.demoSaid} state={trace.answer} lit={trace.answer === "full"}>
            <p className="heading text-2xl">{r.answer ? t.answer[r.answer] : t.status.unanswered}</p>
            <p className="mt-2 text-[0.9375rem]">{tx(r.notes)}</p>
          </Part>
          <Part title={t.landing.demoShown} state={trace.evidence} lit={trace.answer === "full" && trace.evidence === "full"}>
            {docs.length === 0 ? (
              <p className="mt-1">{t.landing.demoNoEvidence}</p>
            ) : (
              <>
                <p className="heading text-2xl">{t.support[r.support]}</p>
                <ul className="mt-2 space-y-1">
                  {docs.map((d) => (
                    <li key={d.id}>
                      <button
                        type="button"
                        aria-expanded={d.id === docId}
                        onClick={() => setDocId(d.id === docId ? null : d.id)}
                        className="min-h-9 text-start text-[0.9375rem] underline decoration-line-strong underline-offset-4 hover:decoration-ink"
                      >
                        <span className="sr-only">{t.landing.demoReadDoc}: </span>
                        {tx(d.title)}
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Part>
          <Part title={t.landing.demoFound} state={trace.review} last>
            <p className="heading text-2xl">{t.conclusion[r.conclusion]}</p>
            {findings.length === 0 && <p className="mt-2 text-[0.9375rem]">{t.landing.demoNoFinding}</p>}
            {findings.map((f) => (
              <div key={f.id} className="mt-2 text-[0.9375rem]">
                <p>{tx(f.title)}</p>
                {t.findings.types[f.type] !== t.conclusion[r.conclusion] && <p className="mt-1.5"><Badge tone={TYPE_TONE[f.type]}>{t.findings.types[f.type]}</Badge></p>}
              </div>
            ))}
          </Part>
        </div>

        {doc && (
          <article className="rise mt-8 border-y border-line bg-white px-5 py-6 sm:px-8">
            <h3 className="heading text-lg">{tx(doc.title)}</h3>
            <p className="text-sm text-slate">{t.evidence.syntheticDoc}</p>
            <div className="mt-4 grid gap-x-10 gap-y-4 text-[0.9375rem] sm:grid-cols-2">
              {doc.sections.map((s, i) => (
                <section key={i}>
                  <h4 className="font-medium">{tx(s.heading)}</h4>
                  <p>{tx(s.body)}</p>
                </section>
              ))}
            </div>
          </article>
        )}

        <Link href={`/${lang}/demo/assessment?q=${q.id}`} className={cn(buttonClass("secondary"), "mt-9")}>
          {t.landing.demoOpen}
        </Link>
      </div>
    </div>
  );
}
