"use client";

import { FileUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { DOC_STATUSES, type DocStatus } from "@/domain/schema";
import { ACCEPT } from "@/domain/files";
import { useLang } from "@/i18n/provider";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { useStore } from "@/store/assessment";
import { Choice } from "../ui/field";
import { toast } from "../ui/toast";
import { DocBadge, EvidenceSheet } from "./evidence-sheet";
import { useAssessment } from "./hooks";
import { Page, PageHead } from "./shell";

function Upload({ onAdded }: { onAdded: (id: string) => void }) {
  const { t } = useLang();
  const addFile = useStore((s) => s.addFile);
  const [over, setOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const add = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    const result = await addFile(file);
    if (!result.ok) return setError(t.evidence.errors[result.error]);
    toast(t.evidence.uploaded(file.name));
    onAdded(result.id);
  };
  return (
    <div className="mb-10">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void add(e.dataTransfer.files[0]);
        }}
        className={cn(
          "flex cursor-pointer items-start gap-4 rounded-lg border border-dashed p-5 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-emerald sm:p-6",
          over ? "border-emerald bg-emerald-soft" : "border-line-strong hover:border-ink",
        )}
      >
        <FileUp size={22} aria-hidden className="mt-0.5 shrink-0 text-emerald" />
        <span>
          <span className="block font-medium">{t.evidence.drop}</span>
          <span className="mt-0.5 block max-w-3xl text-sm text-slate">{t.evidence.uploadBody}</span>
        </span>
        <input
          type="file"
          accept={ACCEPT}
          aria-label={t.evidence.upload}
          className="sr-only"
          onChange={(e) => {
            void add(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      <div role="alert">{error && <p className="mt-3 rounded-md bg-red-soft px-4 py-3 text-sm text-red">{error}</p>}</div>
    </div>
  );
}

export function EvidenceLibrary() {
  const { lang, t, tx } = useLang();
  const { evidence, responses } = useAssessment();
  const [filter, setFilter] = useState<DocStatus | "all">("all");
  const [open, setOpen] = useState<string | null>(null);
  const shown = evidence.filter((e) => filter === "all" || e.status === filter);
  return (
    <Page>
      <PageHead title={t.evidence.title} body={t.evidence.body} />
      <Upload onAdded={setOpen} />
      <Choice
        legend={t.evidence.filter}
        hideLegend
        name="doc-filter"
        value={filter}
        options={[{ value: "all" as const, label: t.common.all }, ...DOC_STATUSES.map((s) => ({ value: s, label: t.docStatus[s] }))]}
        onChange={setFilter}
      />
      {shown.length === 0 ? (
        <p className="mt-8 text-slate">{t.evidence.empty}</p>
      ) : (
        <table className="mt-6 block w-full text-start md:table">
          <thead className="sr-only md:not-sr-only md:table-header-group">
            <tr className="text-sm text-slate">
              {[t.evidence.document, t.evidence.owner, t.evidence.date, t.evidence.linkedTo, t.evidence.status].map((h) => (
                <th key={h} scope="col" className="border-b border-line-strong py-2 pe-6 text-start font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="block md:table-row-group">
            {shown.map((e) => {
              const linked = responses.filter((r) => r.evidenceIds.includes(e.id)).map((r) => r.questionId);
              return (
                <tr key={e.id} className="block border-b border-line py-4 align-top md:table-row [&>*]:md:py-4 [&>*]:md:pe-6">
                  <th scope="row" className="block text-start font-normal md:table-cell md:w-[36%]">
                    <button type="button" onClick={() => setOpen(e.id)} className="min-h-8 break-words text-start font-medium underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                      <span dir="auto">{tx(e.title)}</span>
                    </button>
                    <span dir="auto" className="block text-sm text-slate">{tx(e.description)}</span>
                  </th>
                  <td dir="auto" className="block text-[0.9375rem] md:table-cell">{tx(e.owner)}</td>
                  <td className="block text-[0.9375rem] md:table-cell">
                    {formatDate(e.documentDate, lang)}
                    <span className="block text-sm text-slate">{t.evidence.version} {e.version}</span>
                  </td>
                  <td className="block text-[0.9375rem] md:table-cell">
                    {linked.length === 0 ? (
                      <span className="text-slate">{t.evidence.notLinked}</span>
                    ) : (
                      <span className="flex flex-wrap gap-x-3">
                        {linked.map((q) => (
                          <Link key={q} href={`/${lang}/demo/assessment?q=${q}`} className="whitespace-nowrap underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                            <bdi>{q}</bdi>
                          </Link>
                        ))}
                      </span>
                    )}
                  </td>
                  <td className="mt-2 block md:table-cell"><DocBadge status={e.status} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {open && <EvidenceSheet key={open} id={open} onClose={() => setOpen(null)} />}
    </Page>
  );
}
