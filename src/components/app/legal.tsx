"use client";

import type { Question } from "@/domain/questions";
import { SOURCES } from "@/domain/sources";
import { useLang } from "@/i18n/provider";
import { citation, formatDate } from "@/lib/format";
import { Badge } from "../ui/badge";

/** The requirement, where it comes from, and how sure the project is about the mapping. */
export function LegalContext({ question }: { question: Question }) {
  const { lang, t, tx } = useLang();
  const seen = [...new Set(question.refs.map((r) => r.source))];
  return (
    <div className="space-y-6 text-[0.9375rem]">
      <section>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-medium">{t.assess.requirement}</h3>
          <Badge tone={question.verification === "verified" ? "good" : "review"}>{t.verification[question.verification]}</Badge>
        </div>
        <ul className="mt-2 space-y-1 font-medium text-emerald-deep">
          {question.refs.map((ref, i) => (
            <li key={i}>
              <a
                href={SOURCES[ref.source].url}
                target="_blank"
                rel="noreferrer"
                className="underline decoration-emerald/40 underline-offset-4 hover:decoration-emerald"
              >
                {citation(ref, lang)}
                <span className="sr-only"> ({t.common.newTab})</span>
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-3">{tx(question.paraphrase)}</p>
        <p className="mt-2 text-sm text-slate">{t.assess.paraphraseNote}</p>
        {question.verification !== "verified" && (
          <p className="mt-3 rounded-md bg-amber-soft px-3 py-2 text-sm">{t.assess.unverifiedNote}</p>
        )}
      </section>
      <section className="border-t border-line pt-4">
        <h3 className="font-medium">{t.assess.applicability}</h3>
        <p className="mt-1">{tx(question.applicability)}</p>
      </section>
      <section className="border-t border-line pt-4">
        <h3 className="font-medium">{t.assess.expected}</h3>
        <p className="mt-1">{tx(question.evidenceHint)}</p>
      </section>
      <section className="border-t border-line pt-4">
        <h3 className="font-medium">{t.assess.practice}</h3>
        <p className="mt-1">{tx(question.practice)}</p>
        <p className="mt-1.5 text-sm text-slate">{t.assess.practiceNote}</p>
      </section>
      <section className="border-t border-line pt-4">
        <h3 className="font-medium">{t.assess.sources}</h3>
        <ul className="mt-1 space-y-3">
          {seen.map((id) => (
            <li key={id}>
              {tx(SOURCES[id].title)}
              <span className="block text-sm text-slate">{tx(SOURCES[id].version)}</span>
              <span className="block text-sm text-slate">
                {t.sourceKind[SOURCES[id].kind]}. {t.assess.checked} {formatDate(SOURCES[id].checked, lang)}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
