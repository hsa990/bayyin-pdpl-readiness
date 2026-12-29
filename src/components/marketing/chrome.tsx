import { Menu } from "lucide-react";
import Link from "next/link";
import type { Lang } from "@/domain/text";
import { getDictionary } from "@/i18n";
import { cn } from "@/lib/cn";
import { BRAND, REPO_URL } from "@/lib/site";
import { LangSwitch } from "../lang-switch";
import { Mark } from "../ui/trace";

export function SiteHeader({ lang, dark = false }: { lang: Lang; dark?: boolean }) {
  const t = getDictionary(lang);
  const links = [
    [`/${lang}#product`, t.nav.product],
    [`/${lang}#workflow`, t.nav.how],
    [`/${lang}/methodology`, t.nav.methodology],
    [`/${lang}/demo`, t.nav.openDemo],
  ] as const;
  return (
    <header className={cn("z-20 w-full", dark ? "on-dark absolute inset-x-0 top-0 text-paper" : "border-b border-line")}>
      <nav aria-label={t.nav.label} className="flex min-h-20 items-center gap-x-4 px-6 md:gap-x-8 sm:px-10 xl:px-(--gutter)">
        <Link href={`/${lang}`} className="me-auto flex min-h-11 items-center gap-3 font-display text-xl">
          <Mark className={cn("w-8 rtl:-scale-x-100", dark ? "text-mint" : "text-emerald")} />
          {BRAND[lang]}
        </Link>
        {links.slice(0, 3).map(([href, label]) => (
          <Link key={href} href={href} className="hidden min-h-11 content-center underline-offset-8 hover:underline md:block">{label}</Link>
        ))}
        <Link
          href={`/${lang}/demo`}
          className={cn(
            "hidden min-h-11 items-center rounded-md border px-4 font-medium transition-colors sm:inline-flex",
            dark ? "border-fog hover:border-mint hover:text-mint" : "border-ink hover:bg-ink hover:text-white",
          )}
        >
          {t.nav.openDemo}
        </Link>
        <LangSwitch />
        {/* A native disclosure keeps the small-screen menu working before and without JavaScript. */}
        <details className="group relative md:hidden">
          <summary className="grid size-11 list-none place-items-center [&::-webkit-details-marker]:hidden">
            <Menu size={22} aria-hidden />
            <span className="sr-only">{t.common.menu}</span>
          </summary>
          <ul className="absolute end-0 top-12 w-56 rounded-md bg-white p-2 text-ink shadow-xl">
            {links.map(([href, label]) => (
              <li key={href}><Link href={href} className="flex min-h-11 items-center rounded-sm px-3 hover:bg-wash">{label}</Link></li>
            ))}
          </ul>
        </details>
      </nav>
    </header>
  );
}

export function SiteFooter({ lang }: { lang: Lang }) {
  const t = getDictionary(lang);
  const item = "inline-flex min-h-11 items-center underline-offset-4 hover:underline";
  return (
    <footer className="on-dark bg-ink px-6 pb-10 pt-14 text-fog sm:px-10 xl:px-(--gutter)">
      <div className="flex flex-wrap items-start justify-between gap-x-16 gap-y-8 border-t border-steel pt-8">
        <div className="max-w-md">
          <p className="font-display text-xl text-paper">{BRAND[lang]}</p>
          <p className="mt-3">{t.landing.footerAbout}</p>
          <p className="mt-2 text-sm">{t.landing.footerName}</p>
        </div>
        <ul className="grid gap-x-12 text-paper sm:grid-cols-2">
          <li><a href={REPO_URL} target="_blank" rel="noreferrer" className={item}>{t.landing.footerGithub}<span className="sr-only"> ({t.common.newTab})</span></a></li>
          <li><Link href={`/${lang}/methodology`} className={item}>{t.nav.methodology}</Link></li>
          <li><Link href={`/${lang}/methodology#limitations`} className={item}>{t.landing.footerLimits}</Link></li>
          <li><Link href={`/${lang}/demo`} className={item}>{t.nav.openDemo}</Link></li>
        </ul>
      </div>
      <p className="mt-8 max-w-3xl text-sm">{t.landing.heroNote}</p>
    </footer>
  );
}
