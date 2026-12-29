"use client";

import { ChevronLeft, ChevronRight, FilePlus2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { QUESTION_BY_ID, QUESTIONS, TOPICS, questionsOf } from "@/domain/questions";
import { ANSWERS, SUPPORT, type Response } from "@/domain/schema";
import { allowedConclusions, deriveStatus, suggestFindingType } from "@/domain/status";
import type { Text } from "@/domain/text";
import { traceOf, type NodeState } from "@/domain/trace";
import { useLang } from "@/i18n/provider";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import { useStore } from "@/store/assessment";
import { Badge, DOC_TONE, STATUS_TONE, TYPE_TONE } from "../ui/badge";
import { Button, buttonClass } from "../ui/button";
import { Dialog } from "../ui/dialog";
import { Choice, Field } from "../ui/field";
import { TraceNode } from "../ui/trace";
import { EvidenceSheet } from "./evidence-sheet";
import { FindingForm, type FindingDraft } from "./finding-form";
import { useAssessment } from "./hooks";
import { LegalContext } from "./legal";

/** One step on the trace. The node and the line beside it carry the state of this part of the record. */
function Step({ title, state, joined, last, children }: { title: string; state: NodeState; joined?: boolean; last?: boolean; children: ReactNode }) {
  return (
    <section className="relative ps-9 pb-10 last:pb-0 sm:ps-11">
      {!last && (
        <span
          aria-hidden
          className={cn(
            "absolute bottom-0 start-[0.6875rem] top-3.5 translate-y-0",
            joined ? "w-0.5 bg-emerald" : "border-s border-dashed border-line-strong",
          )}
        />
      )}
      <svg viewBox="0 0 24 24" aria-hidden className="absolute start-0 top-0.5 size-6 rtl:-scale-x-100">
        <circle cx="12" cy="12" r="11" fill="var(--color-paper)" />
        <TraceNode x={12} y={12} r={8} state={state} />
      </svg>
      <h2 className="heading text-xl">{title}</h2>
      <div className="mt-4 space-y-5">{children}</div>
    </section>
  );
}

function LinkEvidenceDialog({ response, onClose }: { response: Response; onClose: () => void }) {
  const { t, tx } = useLang();
  const { evidence } = useAssessment();
  const link = useStore((s) => s.linkEvidence);
  const free = evidence.filter((e) => !response.evidenceIds.includes(e.id));
  return (
    <Dialog open onClose={onClose} title={t.assess.linkTitle} description={t.assess.linkBody}>
      {free.length === 0 && <p>{t.assess.linkEmpty}</p>}
      <ul>
        {free.map((e) => (
          <li key={e.id} className="flex items-center justify-between gap-4 border-b border-line py-3">
            <div className="min-w-0">
              <p dir="auto" className="break-words font-medium">{tx(e.title)}</p>
              <p dir="auto" className="text-sm text-slate">{tx(e.description)}</p>
            </div>
            <Button
              variant="secondary"
              small
              aria-label={`${t.assess.link} ${tx(e.title)}`}
              onClick={() => {
                link(response.questionId, e.id);
                onClose();
              }}
            >
              {t.assess.link}
            </Button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

function History({ response }: { response: Response }) {
  const { lang, t, tx } = useLang();
  const { evidence } = useAssessment();
  const name = (type: string, value: string): string => {
    if (type === "answer") return t.answer[value as keyof typeof t.answer] ?? value;
    if (type === "support") return t.support[value as keyof typeof t.support] ?? value;
    if (type === "conclusion") return t.conclusion[value as keyof typeof t.conclusion] ?? value;
    const doc = evidence.find((e) => e.id === value);
    return doc ? tx(doc.title) : value;
  };
  return (
    <details className="border-t border-line pt-4">
      <summary className="min-h-11 content-center font-medium">{t.assess.history}</summary>
      <p className="text-sm text-slate">{t.assess.historyNote}</p>
      {response.history.length === 0 ? (
        <p className="mt-3 text-sm">{t.assess.historyEmpty}</p>
      ) : (
        <ol className="mt-3 space-y-2 text-sm">
          {[...response.history].reverse().map((h, i) => (
            <li key={i} className="grid gap-x-4 sm:grid-cols-[11rem_1fr]">
              <time dateTime={h.at} className="text-slate">{formatDateTime(h.at, lang)}</time>
              <span dir="auto">
                {t.assess.historyTypes[h.type]}
                {h.type !== "review-reset" && (h.from || h.to) && ": "}
                {h.type !== "review-reset" &&
                  (h.from && h.to
                    ? t.assess.fromTo(name(h.type, h.from), name(h.type, h.to))
                    : (h.to ?? h.from) && name(h.type, (h.to ?? h.from)!))}
              </span>
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}

function Workspace({ response }: { response: Response }) {
  const { lang, t, tx } = useLang();
  const state = useAssessment();
  const store = useStore();
  const [linking, setLinking] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const [draft, setDraft] = useState<FindingDraft | null>(null);

  const q = QUESTION_BY_ID[response.questionId]!;
  const status = deriveStatus(response);
  const trace = traceOf(response);
  const linked = response.evidenceIds.flatMap((id) => state.evidence.find((e) => e.id === id) ?? []);
  const findings = state.findings.filter((f) => f.questionId === q.id);
  const claims = response.answer === "yes" || response.answer === "partial";
  const suggested = suggestFindingType(response);

  const text = (field: "notes" | "naReason" | "reviewNote", label: string, opts: { hint?: string; error?: string } = {}) => (
    <Field label={label} hint={opts.hint} error={opts.error}>
      {(p) => (
        <textarea
          {...p}
          dir="auto"
          className="field"
          maxLength={4000}
          value={tx(response[field] as Text)}
          onChange={(e) => store.setText(q.id, field, e.target.value)}
        />
      )}
    </Field>
  );

  return (
    <>
      <div className="mb-9">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate">
          <bdi>{q.id}</bdi>
          {tx(TOPICS.find((x) => x.id === q.topic)!.title)}
          <Badge tone={STATUS_TONE[status]}>{t.status[status]}</Badge>
        </p>
        <h1 className="heading mt-3 text-2xl sm:text-[1.75rem]">{tx(q.question)}</h1>
        <p className="mt-3 max-w-prose text-slate">
          <span className="font-medium text-ink">{t.assess.why}: </span>
          {tx(q.why)}
        </p>
      </div>

      <Step title={t.assess.step1} state={trace.answer} joined={trace.answer === "full" && trace.evidence === "full"}>
        <Choice
          legend={t.assess.answerLabel}
          hideLegend
          name={`answer-${q.id}`}
          value={response.answer}
          options={ANSWERS.map((a) => ({ value: a, label: t.answer[a] }))}
          onChange={(a) => store.setAnswer(q.id, a)}
        />
        {response.answer === "na" &&
          text("naReason", t.assess.naReason, {
            error: status === "na-unexplained" ? t.assess.naReasonHelp : undefined,
          })}
        {text("notes", t.assess.notes)}
      </Step>

      <Step title={t.assess.step2} state={trace.evidence} joined={trace.evidence === "full" && trace.review === "full"}>
        {linked.length === 0 ? (
          <p className={cn("text-[0.9375rem]", claims ? "rounded-md bg-amber-soft px-4 py-3" : "text-slate")}>
            {claims ? t.assess.noEvidence : t.assess.noEvidenceNeutral}
          </p>
        ) : (
          <ul className="rounded-md border border-line bg-white">
            {linked.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line px-4 py-2.5 last:border-0">
                <button
                  type="button"
                  onClick={() => setViewing(e.id)}
                  className="min-h-9 min-w-0 flex-1 break-words text-start font-medium underline decoration-line-strong underline-offset-4 hover:decoration-ink"
                >
                  <span dir="auto">{tx(e.title)}</span>
                </button>
                <Badge tone={DOC_TONE[e.status]}>{t.docStatus[e.status]}</Badge>
                <Button variant="quiet" small aria-label={`${t.assess.unlink} ${tx(e.title)}`} onClick={() => store.unlinkEvidence(q.id, e.id)}>
                  {t.assess.unlink}
                </Button>
              </li>
            ))}
          </ul>
        )}
        <Button variant="secondary" onClick={() => setLinking(true)}>
          <FilePlus2 size={17} aria-hidden />
          {t.assess.linkEvidence}
        </Button>
        <Field label={t.assess.supportLabel} hint={linked.length === 0 ? t.assess.supportDisabled : undefined}>
          {(p) => (
            <select
              {...p}
              className="field sm:max-w-xs"
              disabled={linked.length === 0}
              value={response.support}
              onChange={(e) => store.setSupport(q.id, e.target.value as Response["support"])}
            >
              {SUPPORT.map((s) => <option key={s} value={s}>{t.support[s]}</option>)}
            </select>
          )}
        </Field>
      </Step>

      <Step title={t.assess.step3} state={trace.review} last>
        <Field label={t.assess.conclusionLabel} hint={response.answer === "na" ? undefined : t.assess.conclusionHelp}>
          {(p) => (
            <select
              {...p}
              className="field sm:max-w-xs"
              disabled={response.answer === null}
              value={response.conclusion}
              onChange={(e) => store.setConclusion(q.id, e.target.value as Response["conclusion"])}
            >
              {allowedConclusions(response).map((c) => <option key={c} value={c}>{t.conclusion[c]}</option>)}
            </select>
          )}
        </Field>
        {text("reviewNote", t.assess.reviewNote)}
        {findings.length > 0 && (
          <div>
            <h3 className="font-medium">{t.assess.relatedFindings}</h3>
            <ul className="mt-1.5 rounded-md border border-line bg-white">
              {findings.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-2.5 last:border-0">
                  <Link href={`/${lang}/demo/findings?f=${f.id}`} className="font-medium underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                    <span dir="auto">{tx(f.title)}</span>
                  </Link>
                  <Badge tone={TYPE_TONE[f.type]}>{t.findings.types[f.type]}</Badge>
                </li>
              ))}
            </ul>
          </div>
        )}
        {suggested && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Button
              variant="secondary"
              onClick={() =>
                setDraft({
                  questionId: q.id,
                  type: suggested,
                  observation: t.findings.draft[suggested],
                  evidenceIds: response.evidenceIds,
                  recommendation: tx(q.practice),
                })
              }
            >
              {t.assess.raise}
            </Button>
            <p className="text-sm text-slate">{t.assess.raiseHint}</p>
          </div>
        )}
        <History response={response} />
      </Step>

      {linking && <LinkEvidenceDialog response={response} onClose={() => setLinking(false)} />}
      {viewing && <EvidenceSheet id={viewing} onClose={() => setViewing(null)} />}
      {draft && <FindingForm initial={draft} onClose={() => setDraft(null)} />}
    </>
  );
}

export function Assessment() {
  const { lang, t, tx } = useLang();
  const state = useAssessment();
  const router = useRouter();
  const params = useSearchParams();
  const requested = params.get("q");
  const current = QUESTION_BY_ID[requested ?? ""] ?? QUESTIONS[0]!;
  const index = QUESTIONS.indexOf(current);
  const response = state.responses.find((r) => r.questionId === current.id)!;
  const url = (id: string) => `/${lang}/demo/assessment?q=${id}`;
  const prev = QUESTIONS[index - 1];
  const next = QUESTIONS[index + 1];
  const statusOf = new Map(state.responses.map((r) => [r.questionId, deriveStatus(r)]));

  // Keep the active question in view inside the long topic list.
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const box = nav.current;
    const item = box?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!box || !item) return;
    const delta = item.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (delta < 0 || delta > box.clientHeight - 60) box.scrollTop += delta - box.clientHeight / 3;
  }, [current.id]);

  return (
    <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)_21rem]">
      <nav
        ref={nav}
        aria-label={t.assess.topics}
        className="sticky top-16 hidden h-[calc(100dvh-4rem)] overflow-y-auto border-e border-line px-3 py-6 lg:row-span-2 lg:block xl:row-span-1"
      >
        {TOPICS.map((topic) => (
          <section key={topic.id} className="mb-5">
            <h2 className="px-3 pb-1 text-sm font-medium text-slate">{tx(topic.title)}</h2>
            <ul>
              {questionsOf(topic.id).map((q) => {
                const active = q.id === current.id;
                const r = state.responses.find((x) => x.questionId === q.id)!;
                const s = statusOf.get(q.id)!;
                const tr = traceOf(r);
                const dot: NodeState = s === "supported" || s === "not-applicable" ? "full" : s === "gap" ? "issue" : tr.answer === "none" ? "none" : "part";
                return (
                  <li key={q.id}>
                    <Link
                      href={url(q.id)}
                      aria-current={active ? "true" : undefined}
                      className={cn("flex min-h-10 items-center gap-2.5 rounded-md px-3 py-1.5 text-sm", active ? "bg-white font-medium shadow-[inset_0_0_0_1px_var(--color-ink)]" : "hover:bg-wash")}
                    >
                      <svg viewBox="0 0 16 16" aria-hidden className="size-3.5 shrink-0 rtl:-scale-x-100"><TraceNode x={8} y={8} state={dot} /></svg>
                      <bdi className="shrink-0">{q.id}</bdi>
                      <span className="truncate text-slate">{t.status[s]}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </nav>

      <div className="min-w-0 px-5 py-7 sm:px-9 sm:py-9">
        <div className="mb-7 lg:hidden">
          <Field label={t.assess.chooseQuestion}>
            {(p) => (
              <select {...p} className="field" value={current.id} onChange={(e) => router.push(url(e.target.value))}>
                {TOPICS.map((topic) => (
                  <optgroup key={topic.id} label={tx(topic.title)}>
                    {questionsOf(topic.id).map((q) => (
                      <option key={q.id} value={q.id}>{`${q.id} (${t.status[statusOf.get(q.id)!]})`}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            )}
          </Field>
        </div>
        <div className="mx-auto max-w-3xl">
          <Workspace key={current.id} response={response} />
          <div className="mt-12 flex flex-wrap justify-between gap-3 border-t border-line pt-6">
            {prev ? (
              <Link href={url(prev.id)} className={buttonClass("secondary")}>
                <ChevronLeft size={17} aria-hidden className="rtl:rotate-180" />
                {t.assess.prev}
              </Link>
            ) : <span />}
            {next && (
              <Link href={url(next.id)} className={buttonClass("primary")}>
                {t.assess.next}
                <ChevronRight size={17} aria-hidden className="rtl:rotate-180" />
              </Link>
            )}
          </div>
        </div>
      </div>

      <aside
        aria-label={t.assess.context}
        className="border-t border-line bg-sheet px-5 py-8 sm:px-9 xl:sticky xl:top-16 xl:h-[calc(100dvh-4rem)] xl:overflow-y-auto xl:border-s xl:border-t-0 xl:px-6"
      >
        <div className="mx-auto max-w-3xl">
          <LegalContext question={current} />
        </div>
      </aside>
    </div>
  );
}
