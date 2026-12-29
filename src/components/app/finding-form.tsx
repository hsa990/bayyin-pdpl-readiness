"use client";

import { useState } from "react";
import { QUESTIONS } from "@/domain/questions";
import {
  FINDING_STATUSES, FINDING_TYPES, PRIORITIES, type Finding, type FindingStatus, type FindingType, type Priority,
} from "@/domain/schema";
import { useLang } from "@/i18n/provider";
import { useStore } from "@/store/assessment";
import { Button } from "../ui/button";
import { Dialog } from "../ui/dialog";
import { Field } from "../ui/field";
import { toast } from "../ui/toast";
import { DocPicker } from "./doc-picker";
import { keep } from "./hooks";

export type FindingDraft = Partial<Finding> & { questionId: string };

export function FindingForm({
  initial,
  onClose,
  onSaved,
}: {
  initial: FindingDraft;
  onClose: () => void;
  onSaved?: (id: string) => void;
}) {
  const { lang, t, tx } = useLang();
  const save = useStore((s) => s.saveFinding);
  const [tried, setTried] = useState(false);
  const [v, setV] = useState({
    title: tx(initial.title ?? ""),
    questionId: initial.questionId,
    type: (initial.type ?? "needs-clarification") as FindingType,
    observation: tx(initial.observation ?? ""),
    evidenceNote: tx(initial.evidenceNote ?? ""),
    evidenceIds: initial.evidenceIds ?? [],
    impact: tx(initial.impact ?? ""),
    priority: (initial.priority ?? "medium") as Priority,
    rationale: tx(initial.rationale ?? ""),
    owner: tx(initial.owner ?? ""),
    recommendation: tx(initial.recommendation ?? ""),
    status: (initial.status ?? "open") as FindingStatus,
  });
  type Key = keyof typeof v;
  const set = <K extends Key>(key: K, value: (typeof v)[K]) => setV((x) => ({ ...x, [key]: value }));
  const errors: Partial<Record<Key, string>> = {
    ...(v.title.trim() ? {} : { title: t.findings.titleError }),
    ...(v.observation.trim() ? {} : { observation: t.findings.observationError }),
    ...(v.rationale.trim() ? {} : { rationale: t.findings.rationaleError }),
  };

  const submit = () => {
    setTried(true);
    const first = Object.keys(errors)[0];
    if (first) return document.querySelector<HTMLElement>(`#finding-form [name="${first}"]`)?.focus();
    const id = save({
      ...(initial.id ? { id: initial.id } : {}),
      questionId: v.questionId,
      type: v.type,
      evidenceIds: v.evidenceIds,
      priority: v.priority,
      status: v.status,
      title: keep(initial.title, v.title, lang),
      observation: keep(initial.observation, v.observation, lang),
      evidenceNote: keep(initial.evidenceNote, v.evidenceNote, lang),
      impact: keep(initial.impact, v.impact, lang),
      rationale: keep(initial.rationale, v.rationale, lang),
      owner: keep(initial.owner, v.owner, lang),
      recommendation: keep(initial.recommendation, v.recommendation, lang),
    });
    toast(t.findings.savedToast);
    onSaved?.(id);
    onClose();
  };

  const area = (key: "observation" | "evidenceNote" | "impact" | "rationale" | "recommendation") => (
    <Field label={t.findings.f[key]} error={tried && errors[key]}>
      {(p) => (
        <textarea {...p} name={key} dir="auto" maxLength={4000} className="field" value={v[key]} onChange={(e) => set(key, e.target.value)} />
      )}
    </Field>
  );

  return (
    <Dialog
      open
      onClose={onClose}
      title={initial.id ? t.findings.editTitle : t.findings.newTitle}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t.common.cancel}</Button>
          <Button type="submit" form="finding-form">{t.common.save}</Button>
        </>
      }
    >
      <form
        id="finding-form"
        noValidate
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field label={t.findings.f.title} error={tried && errors.title}>
          {(p) => (
            <input {...p} name="title" dir="auto" maxLength={300} className="field" value={v.title} onChange={(e) => set("title", e.target.value)} />
          )}
        </Field>
        <Field label={t.findings.f.question}>
          {(p) => (
            <select {...p} className="field" value={v.questionId} onChange={(e) => set("questionId", e.target.value)}>
              {QUESTIONS.map((q) => (
                <option key={q.id} value={q.id}>{`${q.id} ${tx(q.question)}`}</option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t.findings.f.type} hint={t.findings.typeHelp[v.type]}>
          {(p) => (
            <select {...p} className="field" value={v.type} onChange={(e) => set("type", e.target.value as FindingType)}>
              {FINDING_TYPES.map((x) => <option key={x} value={x}>{t.findings.types[x]}</option>)}
            </select>
          )}
        </Field>
        {area("observation")}
        {area("evidenceNote")}
        <DocPicker legend={t.findings.f.evidence} value={v.evidenceIds} onChange={(ids) => set("evidenceIds", ids)} />
        {area("impact")}
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t.findings.f.priority}>
            {(p) => (
              <select {...p} className="field" value={v.priority} onChange={(e) => set("priority", e.target.value as Priority)}>
                {PRIORITIES.map((x) => <option key={x} value={x}>{t.priority[x]}</option>)}
              </select>
            )}
          </Field>
          <Field label={t.findings.f.status}>
            {(p) => (
              <select {...p} className="field" value={v.status} onChange={(e) => set("status", e.target.value as FindingStatus)}>
                {FINDING_STATUSES.map((x) => <option key={x} value={x}>{t.findingStatus[x]}</option>)}
              </select>
            )}
          </Field>
        </div>
        {area("rationale")}
        <Field label={t.findings.f.owner}>
          {(p) => <input {...p} dir="auto" maxLength={300} className="field" value={v.owner} onChange={(e) => set("owner", e.target.value)} />}
        </Field>
        {area("recommendation")}
      </form>
    </Dialog>
  );
}
