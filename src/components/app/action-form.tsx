"use client";

import { useState } from "react";
import { PRIORITIES, type Action, type Priority } from "@/domain/schema";
import type { Text } from "@/domain/text";
import { useLang } from "@/i18n/provider";
import { useStore } from "@/store/assessment";
import { Button } from "../ui/button";
import { Dialog } from "../ui/dialog";
import { Field } from "../ui/field";
import { toast } from "../ui/toast";
import { DocPicker } from "./doc-picker";
import { keep, useAssessment } from "./hooks";

/** A recommendation can be long, a title cannot. */
const clip = (v: Text = ""): Text =>
  typeof v === "string" ? v.slice(0, 300) : { en: v.en.slice(0, 300), ar: v.ar.slice(0, 300) };

export function ActionForm({
  initial: given,
  confirming = false,
  onClose,
}: {
  initial: Partial<Action>;
  /** Opened from "Confirm as reviewer" while there is nothing yet to show for the work. */
  confirming?: boolean;
  onClose: () => void;
}) {
  const { lang, t, tx } = useLang();
  const initial = { ...given, title: clip(given.title) };
  const { findings } = useAssessment();
  const save = useStore((s) => s.saveAction);
  const confirm = useStore((s) => s.confirmAction);
  const [tried, setTried] = useState(confirming);
  const [v, setV] = useState({
    title: tx(initial.title),
    findingId: initial.findingId ?? "",
    owner: tx(initial.owner ?? ""),
    dueDate: initial.dueDate ?? "",
    priority: (initial.priority ?? "medium") as Priority,
    closureNote: tx(initial.closureNote ?? ""),
    closureEvidenceIds: initial.closureEvidenceIds ?? [],
  });
  type Key = keyof typeof v;
  const set = <K extends Key>(key: K, value: (typeof v)[K]) => setV((x) => ({ ...x, [key]: value }));
  const errors: Partial<Record<Key, string>> = {
    ...(v.title.trim() ? {} : { title: t.remediation.titleError }),
    ...(v.findingId ? {} : { findingId: t.remediation.findingError }),
    ...(v.owner.trim() ? {} : { owner: t.remediation.ownerError }),
    ...(/^\d{4}-\d{2}-\d{2}$/.test(v.dueDate) ? {} : { dueDate: t.remediation.dueError }),
    ...(confirming && !v.closureNote.trim() && v.closureEvidenceIds.length === 0
      ? { closureNote: t.remediation.confirmNeeds }
      : {}),
  };

  const submit = () => {
    setTried(true);
    const first = Object.keys(errors)[0];
    if (first) return document.querySelector<HTMLElement>(`#action-form [name="${first}"]`)?.focus();
    const id = save({
      ...(initial.id ? { id: initial.id } : {}),
      findingId: v.findingId,
      dueDate: v.dueDate,
      priority: v.priority,
      closureEvidenceIds: v.closureEvidenceIds,
      title: keep(initial.title, v.title, lang),
      owner: keep(initial.owner, v.owner, lang),
      closureNote: keep(initial.closureNote, v.closureNote, lang),
    });
    if (confirming && confirm(id)) toast(t.remediation.confirmToast);
    else toast(t.remediation.savedToast);
    onClose();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={initial.id ? t.remediation.editTitle : t.remediation.newTitle}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t.common.cancel}</Button>
          <Button type="submit" form="action-form">{confirming ? t.remediation.confirm : t.common.save}</Button>
        </>
      }
    >
      <form
        id="action-form"
        noValidate
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field label={t.remediation.f.title} error={tried && errors.title}>
          {(p) => <input {...p} name="title" dir="auto" maxLength={300} className="field" value={v.title} onChange={(e) => set("title", e.target.value)} />}
        </Field>
        <Field label={t.remediation.f.finding} error={tried && errors.findingId}>
          {(p) => (
            <select {...p} name="findingId" className="field" value={v.findingId} onChange={(e) => set("findingId", e.target.value)}>
              <option value="">{t.remediation.findingError}</option>
              {findings.map((f) => <option key={f.id} value={f.id}>{`${f.id} ${tx(f.title)}`}</option>)}
            </select>
          )}
        </Field>
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label={t.remediation.f.owner} error={tried && errors.owner}>
            {(p) => <input {...p} name="owner" dir="auto" maxLength={300} className="field" value={v.owner} onChange={(e) => set("owner", e.target.value)} />}
          </Field>
          <Field label={t.remediation.f.due} error={tried && errors.dueDate}>
            {(p) => <input {...p} name="dueDate" type="date" className="field" value={v.dueDate} onChange={(e) => set("dueDate", e.target.value)} />}
          </Field>
          <Field label={t.remediation.f.priority}>
            {(p) => (
              <select {...p} className="field" value={v.priority} onChange={(e) => set("priority", e.target.value as Priority)}>
                {PRIORITIES.map((x) => <option key={x} value={x}>{t.priority[x]}</option>)}
              </select>
            )}
          </Field>
        </div>
        <section className="space-y-4 border-t border-line pt-5">
          <h3 className="heading text-lg">{t.remediation.f.closure}</h3>
          <Field label={t.remediation.f.closureNote} error={tried && errors.closureNote}>
            {(p) => (
              <textarea {...p} name="closureNote" dir="auto" maxLength={4000} className="field" value={v.closureNote} onChange={(e) => set("closureNote", e.target.value)} />
            )}
          </Field>
          <DocPicker legend={t.remediation.f.closureDocs} value={v.closureEvidenceIds} onChange={(ids) => set("closureEvidenceIds", ids)} />
        </section>
      </form>
    </Dialog>
  );
}
