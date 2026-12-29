"use client";

import { ChevronDown, Plus } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { QUESTION_BY_ID, QUESTIONS } from "@/domain/questions";
import { FINDING_STATUSES, FINDING_TYPES, type Finding, type FindingStatus, type FindingType } from "@/domain/schema";
import { useLang } from "@/i18n/provider";
import { citation } from "@/lib/format";
import { useStore } from "@/store/assessment";
import { Badge, PRIORITY_TONE, TYPE_TONE } from "../ui/badge";
import { Button } from "../ui/button";
import { ConfirmDialog } from "../ui/dialog";
import { Field } from "../ui/field";
import { toast } from "../ui/toast";
import { ActionForm } from "./action-form";
import { EvidenceSheet } from "./evidence-sheet";
import { FindingForm, type FindingDraft } from "./finding-form";
import { useAssessment } from "./hooks";
import { Page, PageHead } from "./shell";

const RANK = { high: 0, medium: 1, low: 2 };

export function Findings() {
  const { lang, t, tx } = useLang();
  const state = useAssessment();
  const requested = useSearchParams().get("f");
  const remove = useStore((s) => s.deleteFinding);
  const [type, setType] = useState<FindingType | "all">("all");
  const [status, setStatus] = useState<FindingStatus | "all">("all");
  const [editing, setEditing] = useState<FindingDraft | null>(null);
  const [adding, setAdding] = useState<Finding | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [doc, setDoc] = useState<string | null>(null);

  useEffect(() => {
    if (requested) document.getElementById(requested)?.scrollIntoView({ block: "start" });
  }, [requested]);

  const shown = state.findings
    .filter((f) => (type === "all" || f.type === type) && (status === "all" || f.status === status))
    .sort((a, b) => Number(a.status === "resolved") - Number(b.status === "resolved") || RANK[a.priority] - RANK[b.priority]);

  return (
    <Page>
      <PageHead
        title={t.findings.title}
        body={t.findings.body}
        action={
          <Button onClick={() => setEditing({ questionId: QUESTIONS[0]!.id })}>
            <Plus size={18} aria-hidden />
            {t.findings.new}
          </Button>
        }
      />
      <div className="mb-6 grid max-w-xl grid-cols-2 gap-4">
        <Field label={t.findings.filterType}>
          {(p) => (
            <select {...p} className="field" value={type} onChange={(e) => setType(e.target.value as typeof type)}>
              <option value="all">{t.common.all}</option>
              {FINDING_TYPES.map((x) => <option key={x} value={x}>{t.findings.types[x]}</option>)}
            </select>
          )}
        </Field>
        <Field label={t.findings.filterStatus}>
          {(p) => (
            <select {...p} className="field" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
              <option value="all">{t.common.all}</option>
              {FINDING_STATUSES.map((x) => <option key={x} value={x}>{t.findingStatus[x]}</option>)}
            </select>
          )}
        </Field>
      </div>

      {shown.length === 0 && (
        <div>
          <p className="text-slate">{t.findings.empty}</p>
          <Button variant="quiet" onClick={() => { setType("all"); setStatus("all"); }}>{t.findings.clear}</Button>
        </div>
      )}

      <div className="border-b border-line">
        {shown.map((f) => {
          const q = QUESTION_BY_ID[f.questionId]!;
          const actions = state.actions.filter((a) => a.findingId === f.id);
          const docs = f.evidenceIds.flatMap((id) => state.evidence.find((e) => e.id === id) ?? []);
          return (
            <details key={f.id} id={f.id} open={f.id === requested || undefined} className="group scroll-mt-20 border-t border-line open:bg-sheet">
              <summary className="grid list-none grid-cols-[3rem_minmax(0,1fr)] items-baseline gap-x-3 gap-y-2 px-2 py-4 hover:bg-wash sm:px-4 lg:grid-cols-[3rem_minmax(0,1fr)_auto_1.25rem] [&::-webkit-details-marker]:hidden">
                <bdi className="text-sm text-slate">{f.id}</bdi>
                <h2 dir="auto" className="col-start-2 row-start-1 pe-7 font-medium lg:pe-0">{tx(f.title)}</h2>
                <span className="col-start-2 flex flex-wrap items-center gap-2 lg:col-start-3">
                  <Badge tone={TYPE_TONE[f.type]}>{t.findings.types[f.type]}</Badge>
                  <Badge tone={PRIORITY_TONE[f.priority]}>{t.findings.f.priority}: {t.priority[f.priority]}</Badge>
                  <Badge tone={f.status === "resolved" ? "good" : "neutral"}>{t.findingStatus[f.status]}</Badge>
                </span>
                <ChevronDown size={18} aria-hidden className="col-start-2 row-start-1 self-center justify-self-end text-slate transition-transform group-open:rotate-180 lg:col-start-4" />
              </summary>
              <div className="grid gap-x-12 gap-y-7 px-2 pb-8 pt-2 sm:px-4 lg:grid-cols-[minmax(0,1fr)_19rem] lg:ps-[4.75rem]">
                <div className="space-y-5">
                  {(["observation", "evidenceNote", "impact", "recommendation"] as const).map((k) =>
                    tx(f[k]) ? (
                      <section key={k}>
                        <h3 className="text-sm text-slate">{t.findings.f[k]}</h3>
                        <p dir="auto" className="mt-0.5 max-w-prose">{tx(f[k])}</p>
                      </section>
                    ) : null,
                  )}
                  <section>
                    <h3 className="text-sm text-slate">{t.findings.actions}</h3>
                    {actions.length === 0 && <p className="mt-0.5">{t.findings.noActions}</p>}
                    <ul className="mt-1">
                      {actions.map((a) => (
                        <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-2">
                          <Link href={`/${lang}/demo/remediation?a=${a.id}`} className="underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                            <span dir="auto">{tx(a.title)}</span>
                          </Link>
                          <Badge tone={a.status === "done" ? "good" : "neutral"}>{t.actionStatus[a.status]}</Badge>
                        </li>
                      ))}
                    </ul>
                    {f.status === "resolved" && actions.some((a) => a.status !== "done") && (
                      <p className="mt-2 rounded-md bg-amber-soft px-3 py-2 text-sm">{t.findings.openActionsWarn}</p>
                    )}
                    <Button variant="secondary" small className="mt-3" onClick={() => setAdding(f)}>
                      <Plus size={16} aria-hidden />
                      {t.findings.addAction}
                    </Button>
                  </section>
                </div>
                <dl className="space-y-4 text-[0.9375rem]">
                  <div>
                    <dt className="text-sm text-slate">{t.findings.f.question}</dt>
                    <dd>
                      <Link href={`/${lang}/demo/assessment?q=${q.id}`} className="underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                        <bdi>{q.id}</bdi> {tx(q.question)}
                      </Link>
                      <span className="mt-1 block text-sm text-slate">{q.refs.map((r) => citation(r, lang)).join(lang === "ar" ? "؛ " : "; ")}</span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-slate">{t.findings.f.rationale}</dt>
                    <dd dir="auto">{tx(f.rationale)}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-slate">{t.findings.f.owner}</dt>
                    <dd dir="auto">{tx(f.owner) || t.common.none}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-slate">{t.findings.f.evidence}</dt>
                    {docs.length === 0 && <dd>{t.common.none}</dd>}
                    {docs.map((d) => (
                      <dd key={d.id}>
                        <button type="button" onClick={() => setDoc(d.id)} className="min-h-8 text-start underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                          <span dir="auto">{tx(d.title)}</span>
                        </button>
                      </dd>
                    ))}
                  </div>
                  <div className="flex gap-3 pt-1">
                    <Button variant="secondary" small aria-label={`${t.common.edit} ${f.id}`} onClick={() => setEditing(f)}>{t.common.edit}</Button>
                    <Button variant="quiet" small aria-label={`${t.common.delete} ${f.id}`} className="text-red" onClick={() => setDeleting(f.id)}>{t.common.delete}</Button>
                  </div>
                </dl>
              </div>
            </details>
          );
        })}
      </div>

      {editing && <FindingForm initial={editing} onClose={() => setEditing(null)} />}
      {adding && (
        <ActionForm
          initial={{ findingId: adding.id, title: adding.recommendation, owner: adding.owner, priority: adding.priority }}
          onClose={() => setAdding(null)}
        />
      )}
      {doc && <EvidenceSheet id={doc} onClose={() => setDoc(null)} />}
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={t.findings.deleteTitle(deleting ?? "")}
        body={t.findings.deleteBody}
        confirm={t.common.delete}
        onConfirm={() => {
          if (deleting) remove(deleting);
          toast(t.findings.deleted);
        }}
      />
    </Page>
  );
}
