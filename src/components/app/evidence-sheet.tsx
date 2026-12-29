"use client";

import { Download, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { QUESTIONS } from "@/domain/questions";
import { DOC_STATUSES, type DocStatus, type Evidence } from "@/domain/schema";
import { useLang } from "@/i18n/provider";
import { download } from "@/lib/download";
import { formatDate, formatSize } from "@/lib/format";
import { files, useStore } from "@/store/assessment";
import { Badge, DOC_TONE } from "../ui/badge";
import { Button } from "../ui/button";
import { ConfirmDialog, Dialog } from "../ui/dialog";
import { Field } from "../ui/field";
import { toast } from "../ui/toast";
import { useAssessment } from "./hooks";

const TEXT_LIMIT = 20_000;

type Loaded = { blob: Blob; url?: string; text?: string; truncated?: boolean } | "missing" | null;

/** Visitor files are untrusted. Images go through <img>, text through a text node, and PDFs are download only. */
function FilePreview({ doc }: { doc: Evidence }) {
  const { lang, t } = useLang();
  const [loaded, setLoaded] = useState<Loaded>(null);
  const type = doc.file!.type;

  useEffect(() => {
    let url: string | undefined;
    let live = true;
    void (async () => {
      const blob = await files.get(doc.id).catch(() => null);
      if (!live) return;
      if (!blob) return setLoaded("missing");
      if (type.startsWith("image/")) {
        url = URL.createObjectURL(blob);
        return setLoaded({ blob, url });
      }
      if (type.startsWith("text/")) {
        const text = await blob.slice(0, TEXT_LIMIT).text();
        if (live) setLoaded({ blob, text, truncated: blob.size > TEXT_LIMIT });
        return;
      }
      setLoaded({ blob });
    })();
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [doc.id, type]);

  if (loaded === null) return null;
  if (loaded === "missing") return <p className="rounded-md bg-amber-soft px-4 py-3 text-sm">{t.evidence.fileMissing}</p>;
  return (
    <div className="space-y-4">
      {/* eslint-disable-next-line @next/next/no-img-element -- a local blob cannot go through the image optimizer */}
      {loaded.url && <img src={loaded.url} alt={doc.file!.name} className="max-h-[28rem] rounded-md border border-line" />}
      {loaded.text !== undefined && (
        <>
          <pre dir="auto" className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-md border border-line bg-white p-4 font-sans text-sm">
            {loaded.text}
          </pre>
          {loaded.truncated && <p className="text-sm text-slate">{t.evidence.truncated}</p>}
        </>
      )}
      {type === "application/pdf" && <p className="text-slate">{t.evidence.pdfNote}</p>}
      <Button variant="secondary" onClick={() => download(loaded.blob, doc.file!.name)}>
        <Download size={17} aria-hidden />
        {t.evidence.download} ({formatSize(doc.file!.size, lang)})
      </Button>
    </div>
  );
}

export function EvidenceSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { lang, t, tx } = useLang();
  const { evidence, responses } = useAssessment();
  const { setDocStatus, linkEvidence, removeFile, updateEvidence } = useStore();
  const [removing, setRemoving] = useState(false);
  const doc = evidence.find((e) => e.id === id);
  const [title, setTitle] = useState(doc ? tx(doc.title) : "");
  if (!doc) return null;
  const linked = responses.filter((r) => r.evidenceIds.includes(id)).map((r) => r.questionId);
  const upload = doc.origin === "upload";

  return (
    <>
      <Dialog
        open
        side
        onClose={onClose}
        title={<span dir="auto" className="break-words">{tx(doc.title)}</span>}
        description={upload ? t.evidence.yourFile : t.evidence.syntheticDoc}
        footer={
          upload && (
            <Button variant="secondary" className="me-auto text-red" onClick={() => setRemoving(true)}>
              <Trash2 size={17} aria-hidden />
              {t.common.remove}
            </Button>
          )
        }
      >
        <div className="space-y-8">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-[0.9375rem] sm:grid-cols-3">
            {[
              [t.evidence.owner, tx(doc.owner) || t.common.none],
              [t.evidence.version, doc.version],
              [t.evidence.date, formatDate(doc.documentDate, lang)],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-sm text-slate">{k}</dt>
                <dd dir="auto" className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>

          {upload ? (
            <>
              <div className="space-y-4">
                <Field label={t.evidence.titleField}>
                  {(p) => <input {...p} dir="auto" maxLength={300} className="field" value={title} onChange={(e) => {
                    setTitle(e.target.value);
                    updateEvidence(id, { title: e.target.value.trim() || doc.file!.name });
                  }} />}
                </Field>
                <Field label={t.evidence.descField}>
                  {(p) => <textarea {...p} dir="auto" maxLength={4000} className="field" value={tx(doc.description)} onChange={(e) => updateEvidence(id, { description: e.target.value })} />}
                </Field>
              </div>
              <FilePreview doc={doc} />
            </>
          ) : (
            <article className="border-y border-line bg-white px-6 py-7 sm:px-9">
              <p className="mb-6 text-slate">{tx(doc.description)}</p>
              {doc.sections.map((s, i) => (
                <section key={i} className="mb-5 last:mb-0">
                  <h3 className="font-medium">{tx(s.heading)}</h3>
                  <p className="mt-1">{tx(s.body)}</p>
                </section>
              ))}
            </article>
          )}

          <Field label={t.evidence.status}>
            {(p) => (
              <select {...p} className="field sm:max-w-xs" value={doc.status} onChange={(e) => setDocStatus(id, e.target.value as DocStatus)}>
                {DOC_STATUSES.map((s) => <option key={s} value={s}>{t.docStatus[s]}</option>)}
              </select>
            )}
          </Field>

          <section>
            <h3 className="font-medium">{t.evidence.linkedTo}</h3>
            {linked.length === 0 ? (
              <p className="mt-1 text-slate">{t.evidence.notLinked}</p>
            ) : (
              <ul className="mt-1">
                {linked.map((q) => (
                  <li key={q} className="border-t border-line py-2">
                    <Link href={`/${lang}/demo/assessment?q=${q}`} onClick={onClose} className="underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                      <bdi>{q}</bdi> {tx(QUESTIONS.find((x) => x.id === q)!.question)}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Field label={t.evidence.linkQuestion} className="mt-4">
              {(p) => (
                <select {...p} className="field" value="" onChange={(e) => e.target.value && linkEvidence(e.target.value, id)}>
                  <option value="">{t.evidence.choose}</option>
                  {QUESTIONS.filter((q) => !linked.includes(q.id)).map((q) => (
                    <option key={q.id} value={q.id}>{`${q.id} ${tx(q.question)}`}</option>
                  ))}
                </select>
              )}
            </Field>
          </section>
        </div>
      </Dialog>
      <ConfirmDialog
        open={removing}
        onClose={() => setRemoving(false)}
        title={t.evidence.removeTitle(tx(doc.title))}
        body={t.evidence.removeBody}
        confirm={t.common.remove}
        onConfirm={async () => {
          await removeFile(id);
          onClose();
          toast(t.evidence.removed);
        }}
      />
    </>
  );
}

export const DocBadge = ({ status }: { status: DocStatus }) => {
  const { t } = useLang();
  return <Badge tone={DOC_TONE[status]}>{t.docStatus[status]}</Badge>;
};
