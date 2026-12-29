import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { getDictionary } from "@/i18n";
import { LangProvider } from "@/i18n/provider";
import { BRAND, dirOf, isLang, LANGS, siteUrl } from "@/lib/site";
import { plex, readex } from "../fonts";
import "../globals.css";

type Props = { children: ReactNode; params: Promise<{ lang: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));

export const viewport: Viewport = { themeColor: "#0e1a1f" };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const t = getDictionary(lang);
  const title = `${BRAND[lang]} | ${t.meta.title}`;
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: title, template: `%s | ${BRAND[lang]}` },
    description: t.meta.description,
    alternates: { canonical: `/${lang}`, languages: { en: "/en", ar: "/ar", "x-default": "/en" } },
    openGraph: {
      type: "website",
      siteName: BRAND[lang],
      title,
      description: t.meta.description,
      locale: lang === "ar" ? "ar_SA" : "en_GB",
      url: `/${lang}`,
      images: [{ url: `/og-${lang}.png`, width: 1200, height: 630, alt: t.meta.title }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default async function RootLayout({ children, params }: Props) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return (
    <html lang={lang} dir={dirOf(lang)} className={`${readex.variable} ${plex.variable}`}>
      <body>
        <a
          href="#main"
          className="print:hidden fixed start-3 top-3 z-[100] -translate-y-24 rounded-md bg-ink px-4 py-2 text-white focus:translate-y-0"
        >
          {getDictionary(lang).common.skip}
        </a>
        <LangProvider lang={lang}>{children}</LangProvider>
      </body>
    </html>
  );
}
