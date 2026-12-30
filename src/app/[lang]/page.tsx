import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/marketing/chrome";
import { Story } from "@/components/marketing/story";
import { QUESTIONS } from "@/domain/questions";
import { createSeed } from "@/domain/seed";
import { deriveStatus } from "@/domain/status";
import { getDictionary } from "@/i18n";
import { isLang } from "@/lib/site";

export default async function Landing({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const t = getDictionary(lang).landing;
  const seed = createSeed(new Date());
  const response = (id: string) => seed.responses.find((r) => r.questionId === id)!;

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
      <main id="main" data-landing>
        <Story records={records} example={{ ...response("RGT-01"), history: [] }} />

        <div className="on-dark bg-ink px-(--edge) text-paper">
          <section id="workflow" className="pb-12 pt-16 md:pb-16 md:pt-20 wide:pb-24 wide:pt-32">
            <h2 className="story-title">{t.workflowTitle}</h2>
            <ol className="workflow">
              {t.workflow.map((step, i) => (
                <li key={step.title}>
                  <h3>{i + 1}. {step.title}</h3>
                  <p>{step.body}</p>
                </li>
              ))}
            </ol>
          </section>

          <section id="about" className="about pb-12 pt-12 wide:pb-24">
            <h2 className="story-title">{t.aboutTitle}</h2>
            <div className="max-w-[38rem] space-y-5 text-[1.0625rem] text-fog">
              {t.about.map((text) => <p key={text}>{text}</p>)}
              <Link href={`/${lang}/methodology`} className="text-link text-paper">{t.trustLink}</Link>
            </div>
          </section>
        </div>
      </main>
      <SiteFooter lang={lang} />
    </>
  );
}
