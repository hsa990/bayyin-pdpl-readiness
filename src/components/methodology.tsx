import type { ReactNode } from "react";
import { QUESTIONS, TOPICS, questionsOf } from "@/domain/questions";
import { SOURCE_LIST } from "@/domain/sources";
import { ITEM_STATUSES, type ItemStatus } from "@/domain/status";
import type { Lang, Localized } from "@/domain/text";
import { getDictionary } from "@/i18n";
import { citation, formatDate } from "@/lib/format";
import { Badge, STATUS_TONE } from "./ui/badge";

const H2 = ({ id, children }: { id: string; children: ReactNode }) => (
  <h2 id={id} className="heading scroll-mt-24 text-2xl">{children}</h2>
);
const link = "underline decoration-line-strong underline-offset-4 hover:decoration-ink";

/** Server rendered and readable without JavaScript. Shared by the public site and the demo. */
export function Methodology({ lang }: { lang: Lang }) {
  const t = getDictionary(lang);
  const m = t.method;
  const tx = (v: Localized) => v[lang];
  const rule = new Map(m.rules.map((r) => [r.s, r.d]));
  return (
    <div className="space-y-16">
      <header className="max-w-3xl">
        <h1 className="display text-4xl sm:text-5xl">{m.title}</h1>
        <p className="mt-5 text-lg text-slate">{m.intro}</p>
      </header>

      <section aria-labelledby="rules" className="max-w-4xl">
        <H2 id="rules">{m.rulesTitle}</H2>
        <p className="mt-1 text-slate">{m.rulesBody}</p>
        <ol className="mt-5">
          {ITEM_STATUSES.map((s: ItemStatus, i) => (
            <li key={s} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 gap-y-1 border-t border-line py-3 sm:grid-cols-[2rem_13rem_minmax(0,1fr)]">
              <span className="text-slate">{i + 1}</span>
              <span><Badge tone={STATUS_TONE[s]}>{t.status[s]}</Badge></span>
              <span className="col-start-2 sm:col-start-3">{rule.get(s)}</span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="sources">
        <H2 id="sources">{m.sourcesTitle}</H2>
        <p className="mt-1 text-slate">{m.sourcesBody}</p>
        <ul className="mt-5">
          {SOURCE_LIST.map((s) => (
            <li key={s.id} className="grid gap-x-12 gap-y-4 border-t border-line-strong py-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
              <div>
                <h3 className="heading text-lg">{tx(s.title)}</h3>
                <p className="mt-1.5 flex flex-wrap gap-2">
                  <Badge tone="neutral">{t.sourceKind[s.kind]}</Badge>
                  <Badge tone={s.verification === "verified" ? "good" : "review"}>{t.verification[s.verification]}</Badge>
                </p>
                <p className="mt-3 max-w-prose">{tx(s.note)}</p>
                <p className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
                  <a href={s.url} target="_blank" rel="noreferrer" className={link}>
                    {m.openSource} (<bdi>{s.urlLabel}</bdi>)<span className="sr-only"> ({t.common.newTab})</span>
                  </a>
                  {s.translationUrl && (
                    <a href={s.translationUrl} target="_blank" rel="noreferrer" className={link}>
                      {m.openTranslation}<span className="sr-only"> ({t.common.newTab})</span>
                    </a>
                  )}
                </p>
              </div>
              <dl className="space-y-2.5 text-[0.9375rem]">
                {[
                  [m.version, tx(s.version)],
                  [m.published, s.published ? formatDate(s.published, lang) : m.unknownDate],
                  [m.checked, formatDate(s.checked, lang)],
                  [m.issuer, tx(s.issuer)],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-sm text-slate">{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
        <div className="mt-2 max-w-3xl rounded-lg bg-amber-soft px-6 py-5">
          <h3 className="font-medium">{m.draftTitle}</h3>
          <p className="mt-1">{m.draftBody}</p>
        </div>
      </section>

      <section aria-labelledby="mappings">
        <H2 id="mappings">{m.mappingTitle} ({QUESTIONS.length})</H2>
        <p className="mt-1 text-slate">{m.mappingBody}</p>
        {TOPICS.map((topic) => (
          <section key={topic.id} className="mt-8">
            <h3 className="heading text-lg">{tx(topic.title)}</h3>
            <ul className="mt-2">
              {questionsOf(topic.id).map((q) => (
                <li key={q.id} className="grid gap-x-10 gap-y-2 border-t border-line py-4 lg:grid-cols-2">
                  <div>
                    <p className="font-medium"><bdi className="font-normal text-slate">{q.id}</bdi> {tx(q.question)}</p>
                    <p className="mt-1 text-sm text-emerald-deep">{q.refs.map((r) => citation(r, lang)).join(lang === "ar" ? "؛ " : "; ")}</p>
                    {q.verification !== "verified" && <p className="mt-2"><Badge tone="review">{t.verification[q.verification]}</Badge></p>}
                  </div>
                  <p className="text-[0.9375rem]">{tx(q.paraphrase)}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </section>

      <section aria-labelledby="limitations" className="grid gap-12 lg:grid-cols-2">
        <div>
          <H2 id="limitations">{m.limitsTitle}</H2>
          <ul className="mt-4 space-y-3">
            {m.limits.map((x) => <li key={x} className="border-t border-line pt-3">{x}</li>)}
          </ul>
        </div>
        <div>
          <H2 id="demo-data">{m.dataTitle}</H2>
          <p className="mt-4 border-t border-line pt-3">{m.dataBody}</p>
        </div>
      </section>
    </div>
  );
}
