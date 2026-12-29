"use client";

import { create } from "zustand";
import { Check, TriangleAlert } from "lucide-react";

type Toast = { id: number; text: string; tone: "ok" | "error" } | null;
const useToast = create<{ toast: Toast }>()(() => ({ toast: null }));
let timer: ReturnType<typeof setTimeout>;

export function toast(text: string, tone: "ok" | "error" = "ok") {
  clearTimeout(timer);
  useToast.setState({ toast: { id: Date.now(), text, tone } });
  timer = setTimeout(() => useToast.setState({ toast: null }), tone === "error" ? 9000 : 4000);
}

export function Toaster() {
  const current = useToast((s) => s.toast);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-5 z-[60] flex justify-center">
      {current && (
        <p
          key={current.id}
          className="rise flex max-w-lg items-center gap-3 rounded-md bg-ink px-4 py-3 text-[0.9375rem] text-white shadow-xl"
        >
          {current.tone === "ok" ? (
            <Check size={18} className="shrink-0 text-mint" aria-hidden />
          ) : (
            <TriangleAlert size={18} className="shrink-0 text-amber-line" aria-hidden />
          )}
          <span dir="auto">{current.text}</span>
        </p>
      )}
    </div>
  );
}
