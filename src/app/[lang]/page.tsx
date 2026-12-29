import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/marketing/chrome";
import { Arrival } from "@/components/marketing/arrival";
import { Daylight } from "@/components/marketing/daylight";
import { MotionSwitch } from "@/components/marketing/motion-switch";
import { Preview, type Sample } from "@/components/marketing/preview";
import { RecordClimb } from "@/components/marketing/record-climb";
import { Story } from "@/components/marketing/story";
import { QUESTION_BY_ID, QUESTIONS } from "@/domain/questions";
import { createSeed } from "@/domain/seed";
import { deriveStatus } from "@/domain/status";
import { traceOf } from "@/domain/trace";
import { getDictionary } from "@/i18n";
import { isLang } from "@/lib/site";

const SAMPLES = ["RGT-01", "VEN-01", "DAT-02", "TRN-01", "GOV-03"];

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

  // One record, followed through all five steps: a yes, a document, and still a gap.
  const climb = {
    question: QUESTION_BY_ID["RGT-01"]!,
    response: { ...response("RGT-01"), history: [] },
    doc: seed.evidence.find((e) => e.id === "EV-04")!,
    finding: seed.findings.find((f) => f.id === "F-01")!,
    action: seed.actions.find((a) => a.id === "A-03")!,
  };
  const lines = QUESTIONS.map((q) => ({ id: q.id, status: deriveStatus(response(q.id)), trace: traceOf(response(q.id)) }));

  return (
    <>
      <SiteHeader lang={lang} dark />
      <main id="main" data-landing>
        <MotionSwitch />
        <Story records={records} />

        <Daylight>
          <section id="product" className="pt-16 lg:pt-[7svh]">
            <div className="px-6 sm:px-10 xl:px-(--gutter)">
              <h2 className="display max-w-3xl text-[clamp(2rem,4.2vw,3.5rem)]">{t.demoTitle}</h2>
              <p className="mt-5 max-w-2xl text-lg text-slate">{t.demoBody}</p>
            </div>
            <Preview samples={samples} />
          </section>

          <section id="workflow" className="px-6 py-24 sm:px-10 sm:py-32 xl:px-(--gutter)">
            <h2 className="display max-w-3xl text-[clamp(2rem,4.2vw,3.5rem)]">{t.workflowTitle}</h2>
            <RecordClimb record={climb} lines={lines} />
          </section>

          <section className="px-6 py-24 sm:px-10 sm:py-32 xl:px-(--gutter)">
            <div className="grid gap-x-20 gap-y-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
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

        </Daylight>

        <Arrival records={records} />
      </main>
      <SiteFooter lang={lang} />
    </>
  );
}
