"use client";

import { Download } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { buildReport } from "@/domain/report";
import { PROFILE_FIELDS } from "@/domain/schema";
import type { Source } from "@/domain/sources";
import { useLang } from "@/i18n/provider";
import { cn } from "@/lib/cn";
import { download } from "@/lib/download";
import { citation, formatDate } from "@/lib/format";
import { summaryNumbers } from "../report/summary";
import { Badge, DOC_TONE, PRIORITY_TONE, STATUS_TONE, TYPE_TONE } from "../ui/badge";
import { Button } from "../ui/button";
import { toast } from "../ui/toast";
import { Mark } from "../ui/trace";
import { useAssessment, useToday } from "./hooks";
import { Page, PageHead } from "./shell";

const Section = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section aria-labelledby={id} className="mt-12">
    <h3 id={id} className="heading mb-4 border-b border-line-strong pb-2 text-xl">{title}</h3>
    {children}
  </section>
);

export function ReportView() {
  const { lang, t, tx } = useLang();
  const state = useAssessment();
  const today = useToday();
  const [busy, setBusy] = useState(false);
  const model = useMemo(() => buildReport(state, today), [state, today]);
  const { profile } = state;
  const semi = lang === "ar" ? "؛ " : "; ";

  const onDownload = async () => {
    setBusy(true);
    try {
      const { renderReport } = await import("../report/pdf");
      download(await renderReport(model, lang, today), `bayyin-readiness-report-${lang}-${today}.pdf`);
      toast(t.report.ready);
    } catch (error) {
      console.error(error);
      toast(t.report.failed, "error");
    } finally {
      setBusy(false);
    }
  };

  const source = (s: Source) => (
    <li key={s.id} className="border-t border-line py-3">
      <a href={s.url} target="_blank" rel="noreferrer" className="font-medium underline decoration-line-strong underline-offset-4 hover:decoration-ink">
        {tx(s.title)}
        <span className="sr-only"> ({t.common.newTab})</span>
      </a>
      <p className="text-[0.9375rem]">{tx(s.version)}</p>
      <p className="text-sm text-slate">
        {[
          t.sourceKind[s.kind],
          s.published && `${t.report.published}: ${formatDate(s.published, lang)}`,
          `${t.report.checked}: ${formatDate(s.checked, lang)}`,
        ].filter(Boolean).join(semi)}
      </p>
    </li>
  );

  return (
    <Page>
      <PageHead
        title={t.report.title}
        body={t.report.body}
        action={
          <Button onClick={onDownload} disabled={busy} aria-busy={busy}>
            <Download size={18} aria-hidden />
            {busy ? t.report.preparing : t.report.download}
          </Button>
        }
      />
      <article className="mx-auto max-w-4xl overflow-hidden rounded-lg border border-line bg-white">
        <header className="on-dark bg-ink px-6 py-12 text-paper sm:px-14 sm:py-16">
          <Mark className="w-12 text-mint rtl:-scale-x-100" />
          <h2 className="display mt-16 text-4xl sm:text-5xl">{t.report.docTitle}</h2>
          <p dir="auto" className="mt-3 text-xl text-mint">{tx(profile.name)}</p>
          <dl className="mt-10 flex flex-wrap gap-x-12 gap-y-4 text-[0.9375rem]">
            {[
              [t.report.assessmentDate, formatDate(profile.assessmentDate, lang)],
              [t.report.reviewer, tx(profile.reviewer)],
              [t.report.generated, formatDate(today, lang)],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-sm text-fog">{k}</dt>
                <dd dir="auto">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-10 border-t border-steel pt-4 text-sm text-fog">{t.report.disclosure}</p>
        </header>

        <div className="px-6 pb-14 sm:px-14">
          <Section id="r-summary" title={t.report.s.summary}>
            <p>{t.report.summaryText(summaryNumbers(model))}</p>
            <p className="mt-2 text-sm text-slate">{t.report.summaryNote}</p>
          </Section>

          <Section id="r-scope" title={t.report.s.scope}>
            <p dir="auto">{tx(profile.sector)}</p>
            <p className="text-slate">{t.org.employees}: {profile.employees}</p>
            <dl className="mt-4 grid gap-x-10 gap-y-4 sm:grid-cols-2">
              {PROFILE_FIELDS.map((f) => (
                <div key={f}>
                  <dt className="text-sm text-slate">{t.org.fields[f].label}</dt>
                  <dd dir="auto" className="whitespace-pre-line text-[0.9375rem]">{tx(profile.fields[f]) || t.common.none}</dd>
                </div>
              ))}
            </dl>
          </Section>

          <Section id="r-method" title={t.report.s.methodology}>
            <div className="space-y-3">{t.report.methodologyText.map((x) => <p key={x}>{x}</p>)}</div>
          </Section>

          <Section id="r-findings" title={t.report.s.findings}>
            {model.findings.length === 0 && <p>{t.report.noFindings}</p>}
            {model.findings.map(({ finding: f, question: q }) => (
              <section key={f.id} className="border-t border-line py-5 first:border-0 first:pt-0">
                <h4 className="font-medium"><bdi className="text-slate">{f.id}</bdi> <span dir="auto">{tx(f.title)}</span></h4>
                <p className="mt-1.5 flex flex-wrap gap-2">
                  <Badge tone={TYPE_TONE[f.type]}>{t.findings.types[f.type]}</Badge>
                  <Badge tone={PRIORITY_TONE[f.priority]}>{t.findings.f.priority}: {t.priority[f.priority]}</Badge>
                  <Badge tone="neutral">{t.findingStatus[f.status]}</Badge>
                </p>
                <dl className="mt-3 space-y-3 text-[0.9375rem]">
                  {[
                    [t.report.requirement, `${q.id}: ${q.refs.map((r) => citation(r, lang)).join(semi)}`],
                    [t.findings.f.observation, tx(f.observation)],
                    [t.findings.f.evidenceNote, tx(f.evidenceNote)],
                    [t.findings.f.impact, tx(f.impact)],
                    [t.findings.f.rationale, tx(f.rationale)],
                    [t.report.recommendation, tx(f.recommendation)],
                    [t.findings.f.owner, tx(f.owner)],
                  ].filter(([, v]) => v).map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-sm text-slate">{k}</dt>
                      <dd dir="auto">{v}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
            {model.closedFindings.length > 0 && (
              <div className="border-t border-line pt-4">
                <h4 className="font-medium">{t.report.closed}</h4>
                <ul>{model.closedFindings.map((f) => <li key={f.id}><bdi className="text-slate">{f.id}</bdi> <span dir="auto">{tx(f.title)}</span></li>)}</ul>
              </div>
            )}
          </Section>

          <Section id="r-plan" title={t.report.s.plan}>
            {model.plan.length === 0 && <p>{t.report.noPlan}</p>}
            <ol>
              {model.plan.map(({ action: a, overdue }) => (
                <li key={a.id} className="grid gap-x-6 gap-y-1 border-t border-line py-3 first:border-0 first:pt-0 sm:grid-cols-[minmax(0,1fr)_10rem_9rem]">
                  <div>
                    <p dir="auto" className="font-medium">{tx(a.title)}</p>
                    <p className="text-sm text-slate"><bdi>{a.id}</bdi> <span dir="auto">{tx(a.owner)}</span></p>
                  </div>
                  <p className={cn("text-[0.9375rem]", overdue && "font-medium text-red")}>
                    {formatDate(a.dueDate, lang)}
                    {overdue && <span className="block text-sm">{t.remediation.overdue}</span>}
                  </p>
                  <p className="flex flex-wrap items-start gap-2 sm:flex-col">
                    <Badge tone={PRIORITY_TONE[a.priority]}>{t.priority[a.priority]}</Badge>
                    <Badge tone={a.status === "done" ? "good" : "neutral"}>{t.actionStatus[a.status]}</Badge>
                  </p>
                </li>
              ))}
            </ol>
          </Section>

          <Section id="r-unresolved" title={t.report.s.unresolved}>
            {model.unresolved.length === 0 && <p>{t.report.noUnresolved}</p>}
            <ul>
              {model.unresolved.map(({ question: q, status }) => (
                <li key={q.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1 border-t border-line py-3 first:border-0 first:pt-0">
                  <span className="max-w-xl"><bdi className="text-slate">{q.id}</bdi> {tx(q.question)}</span>
                  <Badge tone={STATUS_TONE[status]}>{t.status[status]}</Badge>
                </li>
              ))}
            </ul>
          </Section>

          <Section id="r-evidence" title={t.report.s.evidence}>
            {model.evidence.length === 0 && <p>{t.report.noEvidence}</p>}
            <ul>
              {model.evidence.map(({ doc, questions }) => (
                <li key={doc.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1 border-t border-line py-3 first:border-0 first:pt-0">
                  <span>
                    <span dir="auto" className="font-medium">{tx(doc.title)}</span>
                    <span className="block text-sm text-slate">
                      {t.evidence.version} {doc.version}{semi}{formatDate(doc.documentDate, lang)}{semi}
                      {questions.length ? questions.join(lang === "ar" ? "، " : ", ") : t.evidence.notLinked}
                    </span>
                  </span>
                  <Badge tone={DOC_TONE[doc.status]}>{t.docStatus[doc.status]}</Badge>
                </li>
              ))}
            </ul>
          </Section>

          <Section id="r-sources" title={t.report.s.sources}>
            <ul className="-mt-4">{model.sources.used.map(source)}</ul>
            <h4 className="mb-2 mt-5 font-medium">{t.report.otherSources}</h4>
            <ul>{model.sources.listed.map(source)}</ul>
          </Section>

          <Section id="r-limits" title={t.report.s.limitations}>
            <ul className="space-y-2">{t.report.limitationsText.map((x) => <li key={x}>{x}</li>)}</ul>
          </Section>
        </div>
      </article>
    </Page>
  );
}
