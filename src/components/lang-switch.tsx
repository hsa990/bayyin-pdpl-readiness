"use client";

import { usePathname } from "next/navigation";
import { useLang } from "@/i18n/provider";
import { cn } from "@/lib/cn";

export function LangSwitch({ className }: { className?: string }) {
  const { lang, t } = useLang();
  const other = lang === "en" ? "ar" : "en";
  const href = usePathname().replace(/^\/(en|ar)(?=\/|$)/, `/${other}`);
  return (
    // A full load is deliberate: document language and direction change together.
    <a
      href={href}
      lang={other}
      hrefLang={other}
      aria-label={`${t.common.switchLang} (${t.common.switchLangLabel})`}
      onClick={(e) => {
        e.currentTarget.href = href + window.location.search + window.location.hash;
      }}
      className={cn("inline-flex min-h-11 items-center px-2 font-medium underline-offset-4 hover:underline", className)}
    >
      {t.common.switchLang}
    </a>
  );
}
