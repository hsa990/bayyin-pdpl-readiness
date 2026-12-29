import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/marketing/chrome";
import { Methodology } from "@/components/methodology";
import { getDictionary } from "@/i18n";
import { isLang } from "@/lib/site";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  return {
    title: getDictionary(lang).app.nav.methodology,
    alternates: {
      canonical: `/${lang}/methodology`,
      languages: { en: "/en/methodology", ar: "/ar/methodology", "x-default": "/en/methodology" },
    },
  };
}

export default async function MethodologyPage({ params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return (
    <>
      <SiteHeader lang={lang} />
      <main id="main" className="px-6 py-16 sm:px-10 sm:py-24 xl:px-20">
        <div className="mx-auto max-w-[82rem]"><Methodology lang={lang} /></div>
      </main>
      <SiteFooter lang={lang} />
    </>
  );
}
