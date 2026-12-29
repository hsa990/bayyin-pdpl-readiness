"use client";

import { BookOpen, Building2, ClipboardCheck, FileText, Files, Flag, LayoutGrid, ListChecks, Menu, TriangleAlert, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dialog as Radix } from "radix-ui";
import { useState, type ReactNode } from "react";
import { useLang } from "@/i18n/provider";
import { cn } from "@/lib/cn";
import { BRAND } from "@/lib/site";
import { useStore } from "@/store/assessment";
import { LangSwitch } from "../lang-switch";
import { Badge } from "../ui/badge";
import { Toaster } from "../ui/toast";
import { Mark } from "../ui/trace";
import { DataMenu } from "./data-menu";

const NAV = [
  ["dashboard", "", LayoutGrid],
  ["organization", "/organization", Building2],
  ["assessment", "/assessment", ClipboardCheck],
  ["evidence", "/evidence", Files],
  ["findings", "/findings", Flag],
  ["remediation", "/remediation", ListChecks],
  ["report", "/report", FileText],
  ["methodology", "/methodology", BookOpen],
] as const;

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const { lang, t } = useLang();
  const path = usePathname();
  return (
    <nav aria-label={t.app.navLabel}>
      <ul className="space-y-0.5">
        {NAV.map(([key, suffix, Icon]) => {
          const href = `/${lang}/demo${suffix}`;
          const active = path === href;
          return (
            <li key={key} className={key === "methodology" ? "mt-4 border-t border-line pt-4" : undefined}>
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-md px-3 text-[0.9375rem] transition-colors",
                  active ? "bg-ink font-medium text-white" : "text-graphite hover:bg-wash",
                )}
              >
                <Icon size={18} strokeWidth={1.75} aria-hidden className={active ? "text-mint" : "text-slate"} />
                {t.app.nav[key]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Brand() {
  const { lang, t } = useLang();
  return (
    <Link href={`/${lang}`} title={t.app.exit} className="flex min-h-11 items-center gap-2.5 px-3 font-display text-lg">
      <Mark className="w-7 text-emerald rtl:-scale-x-100" />
      {BRAND[lang]}
      <span className="sr-only">{t.app.exit}</span>
    </Link>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { t, tx } = useLang();
  const [open, setOpen] = useState(false);
  const name = useStore((s) => s.state?.profile.name);
  const notice = useStore((s) => s.notice);
  const dismiss = useStore((s) => s.dismissNotice);
  return (
    <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto border-e border-line px-3 py-4 lg:flex">
        <Brand />
        <Nav />
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex min-h-16 items-center gap-2 border-b border-line bg-paper px-3 sm:px-6">
          <Radix.Root open={open} onOpenChange={setOpen}>
            <Radix.Trigger aria-label={t.common.menu} className="grid size-11 place-items-center rounded-md hover:bg-wash lg:hidden">
              <Menu size={21} aria-hidden />
            </Radix.Trigger>
            <Radix.Portal>
              <Radix.Overlay className="fade fixed inset-0 z-40 bg-ink/45" />
              <Radix.Content
                aria-describedby={undefined}
                className="fixed inset-y-0 start-0 z-50 w-72 max-w-[85vw] overflow-y-auto bg-paper px-3 py-4 shadow-2xl"
              >
                <Radix.Title className="sr-only">{t.app.navLabel}</Radix.Title>
                <div className="mb-5 flex items-center justify-between">
                  <Brand />
                  <Radix.Close aria-label={t.common.close} className="grid size-11 place-items-center rounded-md hover:bg-wash">
                    <X size={20} aria-hidden />
                  </Radix.Close>
                </div>
                <Nav onNavigate={() => setOpen(false)} />
              </Radix.Content>
            </Radix.Portal>
          </Radix.Root>
          <p className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-0.5 py-2">
            {name && (
              <span dir="auto" className="truncate font-medium">
                {tx(name)}
              </span>
            )}
            <Badge tone="good">{t.common.synthetic}</Badge>
          </p>
          <DataMenu />
          <LangSwitch />
        </header>
        {notice && (
          <div role="alert" className="flex items-center gap-3 border-b border-amber-line bg-amber-soft px-4 py-3 text-sm text-ink sm:px-8">
            <TriangleAlert size={18} aria-hidden className="shrink-0 text-amber" />
            <p className="flex-1">{notice === "unreadable" ? t.app.noticeUnreadable : t.app.noticeSave}</p>
            <button type="button" onClick={dismiss} aria-label={t.common.close} className="grid size-9 place-items-center">
              <X size={18} aria-hidden />
            </button>
          </div>
        )}
        <main id="main" tabIndex={-1} className="outline-none">
          {children}
        </main>
      </div>
      <Toaster />
    </div>
  );
}

export function PageHead({ title, body, action }: { title: ReactNode; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
      <div className="max-w-2xl">
        <h1 className="heading text-3xl">{title}</h1>
        {body && <p className="mt-2 text-slate">{body}</p>}
      </div>
      {action}
    </div>
  );
}

export const Page = ({ children }: { children: ReactNode }) => (
  <div className="mx-auto max-w-[82rem] px-5 py-8 sm:px-8 sm:py-10">{children}</div>
);
