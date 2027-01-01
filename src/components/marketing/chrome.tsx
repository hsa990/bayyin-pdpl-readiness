import Link from "next/link";
import type { Lang } from "@/domain/text";
import { getDictionary } from "@/i18n";
import { cn } from "@/lib/cn";
import { BRAND, REPO_URL } from "@/lib/site";
import { LangSwitch } from "../lang-switch";
import { Mark } from "../ui/trace";
import { MotionSwitch } from "./motion-switch";
import { SiteMenu } from "./site-menu";

export function SiteHeader({ lang, landing = false }: { lang: Lang; /** Over the story. story.css changes its colour with the light. */ landing?: boolean }) {
  const t = getDictionary(lang);
  const links = [
    [`/${lang}#example`, t.nav.product],
    [`/${lang}#workflow`, t.nav.how],
    [`/${lang}/methodology`, t.nav.methodology],
    [`/${lang}/demo`, t.nav.openDemo],
  ] as const;
  return (
    <header className={landing ? "site-header on-dark" : "z-20 w-full border-b border-line"}>
      <nav aria-label={t.nav.label} className="flex min-h-20 items-center gap-x-3 whitespace-nowrap px-(--edge) md:gap-x-5 lg:gap-x-8">
        <Link href={`/${lang}`} className="me-auto flex min-h-11 items-center gap-3 font-display text-xl">
          <Mark className={cn("w-8 rtl:-scale-x-100", landing ? "site-mark" : "text-emerald")} />
          {BRAND[lang]}
        </Link>
        {links.slice(0, 3).map(([href, label]) => (
          <Link key={href} href={href} className="hidden min-h-11 content-center underline-offset-8 hover:underline md:block">{label}</Link>
        ))}
        <Link
          href={`/${lang}/demo`}
          className={cn(
            "hidden min-h-11 items-center rounded-md border px-4 font-medium transition-colors sm:inline-flex",
            landing ? "site-open" : "border-ink hover:bg-ink hover:text-white",
          )}
        >
          {t.nav.openDemo}
        </Link>
        {landing && <MotionSwitch />}
        <LangSwitch />
        <SiteMenu label={t.common.menu} className={cn("absolute end-0 top-12 w-56 rounded-md border p-2", landing ? "site-list" : "border-line-strong bg-white")}>
          {links.map(([href, label]) => (
            <li key={href}><Link href={href} className="flex min-h-11 items-center rounded-sm px-3 underline-offset-4 hover:underline">{label}</Link></li>
          ))}
        </SiteMenu>
      </nav>
    </header>
  );
}

export function SiteFooter({ lang }: { lang: Lang }) {
  const t = getDictionary(lang);
  const item = "inline-flex min-h-11 items-center underline-offset-4 hover:underline";
  return (
    <footer className="site-footer on-dark bg-ink px-(--edge) pb-8 pt-8 sm:pb-10 sm:pt-14 text-fog">
      <div className="flex flex-wrap items-start justify-between gap-x-16 gap-y-8 border-t border-steel pt-8">
        <div className="max-w-[30em]">
          <p className="font-display text-[1.25em] text-paper">{BRAND[lang]}</p>
          <p className="mt-3">{t.landing.footerAbout}</p>
          <p className="mt-2 text-[0.875em]">{t.landing.footerName}</p>
        </div>
        <ul className="grid grid-cols-2 gap-x-12 text-paper max-sm:w-full">
          <li><a href={REPO_URL} target="_blank" rel="noreferrer" className={item}>{t.landing.footerGithub}<span className="sr-only"> ({t.common.newTab})</span></a></li>
          <li><Link href={`/${lang}/methodology`} className={item}>{t.nav.methodology}</Link></li>
          <li><Link href={`/${lang}/methodology#limitations`} className={item}>{t.landing.footerLimits}</Link></li>
          <li><Link href={`/${lang}/demo`} className={item}>{t.nav.openDemo}</Link></li>
        </ul>
      </div>
      <p className="mt-8 max-w-[62em] text-[0.875em]">{t.landing.heroNote}</p>
    </footer>
  );
}
