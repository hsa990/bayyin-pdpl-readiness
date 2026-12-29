import type { CSSProperties } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/marketing/chrome";
import { Preview, type Sample } from "@/components/marketing/preview";
import { Story } from "@/components/marketing/story";
import { QUESTION_BY_ID, QUESTIONS } from "@/domain/questions";
import { createSeed } from "@/domain/seed";
import { deriveStatus } from "@/domain/status";
import { getDictionary } from "@/i18n";
import { isLang } from "@/lib/site";

const SAMPLES = ["VEN-01", "DAT-02", "RGT-01", "TRN-01"];

export default async function Landing({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDictionary(lang).landing;
  const seed = createSeed(new Date());
  const response = (id: string) => seed.responses.find((r) => r.questionId === id)!;
  const samples: Sample[] = SAMPLES.map((id) => ({
    question: QUESTION_BY_ID[id]!,
    response: { ...response(id), history: [] },
    docs: seed.evidence.filter((e) => response(id).evidenceIds.includes(e.id)),
    findings: seed.findings.filter((f) => f.questionId === id),
  }));

  const rank = { high: 0, medium: 1, low: 2 };
  const records = QUESTIONS.map((q) => {
    const open = seed.findings.filter((f) => f.questionId === q.id && f.status !== "resolved" && f.type !== "not-applicable");
    return {
      status: deriveStatus(response(q.id)),
      evidence: response(q.id).evidenceIds.length > 0,
      priority: open.length ? Math.min(...open.map((f) => rank[f.priority])) : null,
    };
  });

  return (
    <>
      <SiteHeader lang={lang} dark />
      <main id="main">
        <Story records={records} />

        <section id="product" className="scroll-mt-0 px-6 py-24 sm:px-10 sm:py-32 xl:px-20">
          <div className="mx-auto max-w-[82rem]">
            <h2 className="display max-w-3xl text-[clamp(2rem,4.2vw,3.5rem)]">{t.demoTitle}</h2>
            <p className="mt-5 max-w-2xl text-lg text-slate">{t.demoBody}</p>
            <Preview samples={samples} />
          </div>
        </section>

        <section id="workflow" className="border-t border-line px-6 py-24 sm:px-10 sm:py-32 xl:px-20">
          <div className="mx-auto max-w-[82rem]">
            <h2 className="display max-w-3xl text-[clamp(2rem,4.2vw,3.5rem)]">{t.workflowTitle}</h2>
            {/* The stair again: five steps, each one resting on the last. */}
            <ol className="mt-14 grid gap-y-10 lg:mt-24 lg:grid-cols-5 lg:items-end lg:gap-y-0">
              {t.workflow.map((step, i) => (
                <li
                  key={step.title}
                  style={{ "--rise": `${i * 2.75}rem` } as CSSProperties}
                  className="border-t-[3px] border-emerald pe-6 pt-5 lg:min-h-[calc(20rem+var(--rise))] xl:min-h-[calc(17rem+var(--rise))] lg:border-s lg:border-s-line lg:ps-5"
                >
                  <p aria-hidden className="font-display text-4xl font-light text-emerald">{i + 1}</p>
                  <h3 className="heading mt-3 text-xl">{step.title}</h3>
                  <p className="mt-2 text-slate">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="bg-wash px-6 py-24 sm:px-10 sm:py-32 xl:px-20">
          <div className="mx-auto grid max-w-[82rem] gap-x-20 gap-y-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div className="lg:sticky lg:top-24 lg:self-start">
              <h2 className="display text-[clamp(2rem,4.2vw,3.5rem)]">{t.trustTitle}</h2>
              <p className="mt-5 max-w-md text-lg text-slate">{t.trustBody}</p>
              <Link href={`/${lang}/methodology`} className="mt-7 inline-flex min-h-11 items-center font-medium text-emerald-deep underline underline-offset-8 hover:text-ink">
                {t.trustLink}
              </Link>
            </div>
            <dl className="space-y-3">
              {t.trust.map((x) => (
                <div key={x.title} className="relative py-7 before:absolute before:start-0 before:top-0 before:h-[3px] before:w-16 before:bg-emerald">
                  <dt className="heading text-xl">{x.title}</dt>
                  <dd className="mt-1.5 max-w-xl text-slate">{x.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="on-dark overflow-x-clip bg-ink px-6 pb-20 pt-28 text-paper sm:px-10 sm:pt-40 xl:px-(--gutter)">
          <h2 className="display max-w-4xl text-[clamp(2.5rem,6vw,5.5rem)]">{t.closingTitle}</h2>
          <p className="mt-6 max-w-xl text-lg text-fog">{t.closingBody}</p>
          {/* One unbroken line, from the edge of the page to the way in. */}
          <div className="relative mt-14 flex items-center sm:mt-20">
            <span aria-hidden className="light-line -ms-6 h-1.5 min-w-6 flex-1 sm:-ms-10 xl:-ms-(--gutter)" />
            <Link href={`/${lang}/demo`} className="inline-flex min-h-14 shrink-0 items-center whitespace-nowrap rounded-md bg-mint px-5 font-medium text-ink transition-colors hover:bg-white sm:px-7 sm:text-lg">
              {t.closingCta}
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter lang={lang} />
    </>
  );
}
