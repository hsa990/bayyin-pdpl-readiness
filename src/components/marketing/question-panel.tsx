"use client";

import Link from "next/link";
import { useId, useRef, type ChangeEvent } from "react";
import type { Response } from "@/domain/schema";
import { allowedConclusions, deriveStatus } from "@/domain/status";
import { useLang } from "@/i18n/provider";
import { differs, reasonOf, reopened, SHOWN, shownOf, TRIAL_ANSWERS, withAnswer, withConclusion, withShown, type TrialAnswer } from "./bench";
import { kindOf } from "./film/storm-data";

function Row<T extends string>({ label, value, options, name, onChange }: {
  label: string;
  value: T;
  options: readonly T[];
  name: (option: T) => string;
  onChange: (option: T, select: HTMLSelectElement) => void;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e: ChangeEvent<HTMLSelectElement>) => onChange(e.target.value as T, e.target)} className="choice">
        {options.map((o) => <option key={o} value={o}>{name(o)}</option>)}
      </select>
    </div>
  );
}

/** The demo's own rules, applied to a copy of one record. The copy lives on this page and is never saved. */
export function QuestionPanel({ record, trial, onTrial }: { record: Response; trial: Response; onTrial: (trial: Response) => void }) {
  const { lang, t } = useLang();
  const l = t.landing;
  const touched = useRef<HTMLSelectElement>(null);
  const status = deriveStatus(trial);

  const change = (next: Response, select: HTMLSelectElement) => {
    touched.current = select;
    onTrial(next);
  };
  const reset = () => {
    // The button leaves with the trial, so focus moves first.
    touched.current?.focus();
    onTrial(record);
  };

  return (
    <div className="question">
      <div className="question-lists record-grid">
        <Row
          label={l.tryAnswer}
          value={(trial.answer ?? "unknown") as TrialAnswer}
          options={TRIAL_ANSWERS}
          name={(a) => t.answer[a]}
          onChange={(a, select) => change(reopened(withAnswer(trial, a), record), select)}
        />
        <Row
          label={l.tryShown}
          value={shownOf(trial)}
          options={SHOWN}
          name={(s) => (s === "none" ? l.tryNoDoc : t.support[s])}
          onChange={(s, select) => change(reopened(withShown(trial, s), record), select)}
        />
        <Row
          label={l.tryFound}
          value={trial.conclusion}
          options={allowedConclusions(trial)}
          name={(c) => t.conclusion[c]}
          onChange={(c, select) => change(withConclusion(trial, c), select)}
        />
      </div>
      <noscript><p className="question-fixed">{l.tryNoScript}</p></noscript>
      <div className="question-result">
        <div aria-live="polite" aria-atomic="true" data-kind={kindOf(status)}>
          <p className="result">{t.status[status]}</p>
          <p className="reason">{l.tryReasons[reasonOf(trial)]}</p>
        </div>
        <div className="question-way">
          {differs(trial, record)
            ? <button type="button" onClick={reset} className="text-link">{l.tryReset}</button>
            : <Link href={`/${lang}/demo/assessment?q=${record.questionId}`} className="text-link">{l.tryOpen}</Link>}
          <p aria-live="polite" className="fine">{differs(trial, record) && l.tryTrial}</p>
        </div>
      </div>
    </div>
  );
}
