import type { Metadata } from "next";
import { getDictionary } from "@/i18n";
import { BRAND, dirOf, LANGS } from "@/lib/site";
import { plex, readex } from "./fonts";
import "./globals.css";

export const metadata: Metadata = { title: `404 | ${BRAND.en}`, robots: { index: false } };

/** An unknown address carries no reliable language, so both are shown. */
export default function GlobalNotFound() {
  return (
    <html lang="en" className={`${readex.variable} ${plex.variable}`}>
      <body className="on-dark grid min-h-dvh content-center gap-14 bg-ink p-8 text-paper sm:p-16">
        {LANGS.map((lang) => {
          const t = getDictionary(lang).common;
          return (
            <section key={lang} lang={lang} dir={dirOf(lang)}>
              <h1 className="display text-4xl">{t.notFound}</h1>
              <p className="mt-3 text-fog">{t.notFoundBody}</p>
              <a href={`/${lang}`} className="mt-5 inline-block text-mint underline underline-offset-4">
                {t.home}
              </a>
            </section>
          );
        })}
      </body>
    </html>
  );
}
