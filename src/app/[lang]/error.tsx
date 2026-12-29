"use client";

import { Button } from "@/components/ui/button";
import { useLang } from "@/i18n/provider";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const { t } = useLang();
  return (
    <main id="main" className="mx-auto max-w-xl px-6 py-24">
      <h1 className="heading text-2xl">{t.common.error}</h1>
      <p className="mt-3 text-slate">{t.common.errorBody}</p>
      <Button className="mt-6" onClick={reset}>
        {t.common.retry}
      </Button>
    </main>
  );
}
