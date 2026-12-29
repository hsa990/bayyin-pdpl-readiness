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

  return (
    <>
      <SiteHeader lang={lang} dark />
      <main id="main">
        <Story statuses={QUESTIONS.map((q) => deriveStatus(response(q.id)))} />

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
            <ol className="relative mt-14 grid gap-x-8 lg:mt-20 lg:grid-cols-5">
              {t.workflow.map((step, i) => (
                <li key={step.title} className="relative pb-10 ps-12 last:pb-0 lg:pb-0 lg:ps-0 lg:pt-14">
                  {i < t.workflow.length - 1 && (
                    <span aria-hidden className="absolute -bottom-1 start-[0.9375rem] top-1 border-s-2 border-emerald lg:-end-8 lg:bottom-auto lg:start-1 lg:top-[0.9375rem] lg:border-s-0 lg:border-t-2" />
                  )}
                  <span aria-hidden className="absolute start-0 top-0 grid size-8 place-items-center rounded-full bg-emerald text-sm font-medium text-white">
                    {i + 1}
                  </span>
                  <h3 className="heading text-xl">{step.title}</h3>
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
            <dl>
              {t.trust.map((x) => (
                <div key={x.title} className="border-t border-line-strong py-6 first:border-t-0 first:pt-0">
                  <dt className="heading text-xl">{x.title}</dt>
                  <dd className="mt-1.5 max-w-xl text-slate">{x.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="on-dark bg-ink px-6 pb-16 pt-28 text-paper sm:px-10 sm:pt-36 xl:px-20">
          <h2 className="display max-w-4xl text-[clamp(2.5rem,6vw,5rem)]">{t.closingTitle}</h2>
          <p className="mt-6 max-w-xl text-lg text-fog">{t.closingBody}</p>
          <Link href={`/${lang}/demo`} className="mt-10 inline-flex min-h-13 items-center rounded-md bg-mint px-6 text-lg font-medium text-ink transition-colors hover:bg-white">
            {t.closingCta}
          </Link>
        </section>
      </main>
      <SiteFooter lang={lang} />
    </>
  );
}
