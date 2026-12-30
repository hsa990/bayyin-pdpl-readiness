"use client";

import Link from "next/link";
import { useId, useRef, useState, type ChangeEvent } from "react";
import type { Response } from "@/domain/schema";
import { allowedConclusions, deriveStatus } from "@/domain/status";
import { useLang } from "@/i18n/provider";
import { cn } from "@/lib/cn";
import { differs, reasonOf, SHOWN, shownOf, TRIAL_ANSWERS, withAnswer, withConclusion, withShown, type TrialAnswer } from "./bench";
import { isFlagged, markOf, type Trial } from "./film/world";

function Row<T extends string>({ label, value, options, name, onChange }: {
  label: string;
  value: T;
  options: readonly T[];
  name: (option: T) => string;
  onChange: (option: T, select: HTMLSelectElement) => void;
}) {
  const id = useId();
  return (
    <>
      <label htmlFor={id} className="text-sm leading-snug text-fog rtl:leading-normal">{label}</label>
      <select
        id={id}
        value={value}
        onChange={(e: ChangeEvent<HTMLSelectElement>) => onChange(e.target.value as T, e.target)}
        className="choice w-full min-w-0 rounded-md border border-fog bg-ink text-base text-paper sm:text-[1.0625rem] scheme-dark"
      >
        {options.map((o) => <option key={o} value={o}>{name(o)}</option>)}
      </select>
    </>
  );
}

/** The demo's own rules, applied to a copy of one record. The copy lives in this component and is never saved. */
export function QuestionPanel({ record, onTrial }: { record: Response; onTrial: (trial: Trial) => void }) {
  const { lang, t } = useLang();
  const l = t.landing;
  const [trial, setTrial] = useState(record);
  const touched = useRef<HTMLSelectElement>(null);

  const status = deriveStatus(trial);
  const mark = markOf(status);
  const changed = differs(trial, record);

  const show = (next: Response) => {
    setTrial(next);
    onTrial({ mark: markOf(deriveStatus(next)), evidence: next.evidenceIds.length > 0 });
  };
  const change = (next: Response, select: HTMLSelectElement) => {
    touched.current = select;
    show(next);
  };
  const reset = () => {
    // The button leaves with the trial, so focus moves first.
    touched.current?.focus();
    show(record);
  };

  return (
    <div className="on-dark text-[1.0625rem] text-paper">
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(12.5rem,3fr)] md:grid-cols-[minmax(0,2fr)_minmax(14rem,3fr)] items-center gap-x-2.5 gap-y-2">
        <Row
          label={l.tryAnswer}
          value={(trial.answer ?? "unknown") as TrialAnswer}
          options={TRIAL_ANSWERS}
          name={(a) => t.answer[a]}
          onChange={(a, select) => change(withAnswer(trial, a), select)}
        />
        <Row
          label={l.tryShown}
          value={shownOf(trial)}
          options={SHOWN}
          name={(s) => (s === "none" ? l.tryNoDoc : t.support[s])}
          onChange={(s, select) => change(withShown(trial, s), select)}
        />
        <Row
          label={l.tryFound}
          value={trial.conclusion}
          options={allowedConclusions(trial)}
          name={(c) => t.conclusion[c]}
          onChange={(c, select) => change(withConclusion(trial, c), select)}
        />
      </div>

      <div aria-live="polite" aria-atomic="true" className="mt-3 sm:mt-4 wide:mt-7">
        <p className={cn("heading text-2xl leading-[1.2] rtl:leading-[1.4] lg:text-[1.75rem]", mark === "full" ? "text-mint" : isFlagged(mark) && "text-amber-line")}>
          {t.status[status]}
        </p>
        {/* A reason can take two lines, so both are kept and nothing moves. In Arabic on phones each one fits on one line. */}
        <p className="mt-0.5 wide:mt-1.5 min-h-[2lh] text-base leading-normal max-sm:rtl:min-h-0 rtl:leading-[1.75] sm:text-[1.0625rem]">{l.tryReasons[reasonOf(trial)]}</p>
      </div>

      <div className="flex min-h-11 items-center justify-between">
        <p aria-live="polite" className="text-sm text-fog">{changed && l.tryTrial}</p>
        {changed
          ? <button type="button" onClick={reset} className="text-link ms-3 shrink-0">{l.tryReset}</button>
          : <Link href={`/${lang}/demo/assessment?q=${record.questionId}`} className="text-link me-auto">{l.tryOpen}</Link>}
      </div>
    </div>
  );
}
