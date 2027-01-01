import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/marketing/chrome";
import { CASE_ID, stormData } from "@/components/marketing/film/storm-data";
import { Story } from "@/components/marketing/story";
import { createSeed } from "@/domain/seed";
import { getDictionary } from "@/i18n";
import { isLang } from "@/lib/site";

export default async function Landing({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const names = getDictionary(lang);
  const t = names.landing;
  const seed = createSeed(new Date());
  const data = stormData(seed, lang, { status: names.status, conclusion: names.conclusion });
  const example = seed.responses.find((r) => r.questionId === CASE_ID)!;

  return (
    <>
      <SiteHeader lang={lang} landing />
      <main id="main" data-landing>
        <Story data={data} example={{ ...example, history: [] }} />

        <div className="after">
          <section id="workflow">
            <h2>{t.workflowTitle}</h2>
            <ol className="workflow">
              {t.workflow.map((step, i) => (
                <li key={step.title}>
                  <h3>{i + 1}. {step.title}</h3>
                  <p>{step.body}</p>
                </li>
              ))}
            </ol>
          </section>

          <section id="about" className="about">
            <h2>{t.aboutTitle}</h2>
            <div>
              {t.about.map((text) => <p key={text}>{text}</p>)}
              <Link href={`/${lang}/methodology`} className="text-link">{t.trustLink}</Link>
            </div>
          </section>
        </div>
      </main>
      <SiteFooter lang={lang} />
    </>
  );
}
