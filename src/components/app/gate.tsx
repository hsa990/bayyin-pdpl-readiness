"use client";

import { Suspense, useEffect, type ReactNode } from "react";
import { useLang } from "@/i18n/provider";
import { useStore } from "@/store/assessment";

export function Gate({ children }: { children: ReactNode }) {
  const { t } = useLang();
  const ready = useStore((s) => s.state !== null);
  const hydrate = useStore((s) => s.hydrate);
  useEffect(() => void hydrate(), [hydrate]);
  const loading = (
    <div role="status" className="px-5 py-10 sm:px-8">
      <p className="text-slate">{t.common.loading}</p>
      <div aria-hidden className="mt-6 h-8 w-2/3 max-w-md rounded-md bg-wash" />
      <div aria-hidden className="mt-4 h-72 rounded-lg bg-wash" />
      <noscript>{t.common.noscript}</noscript>
    </div>
  );
  return ready ? <Suspense fallback={loading}>{children}</Suspense> : loading;
}
