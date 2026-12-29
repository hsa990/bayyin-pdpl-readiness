"use client";

import { useLang } from "@/i18n/provider";
import { useAssessment } from "./hooks";

export function DocPicker({ legend, value, onChange }: { legend: string; value: string[]; onChange: (ids: string[]) => void }) {
  const { tx } = useLang();
  const { evidence } = useAssessment();
  return (
    <fieldset>
      <legend className="font-medium">{legend}</legend>
      <div className="mt-1.5 grid gap-x-6 sm:grid-cols-2">
        {evidence.map((e) => (
          <label key={e.id} className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-line text-[0.9375rem]">
            <input
              type="checkbox"
              className="size-4.5 shrink-0 accent-emerald"
              checked={value.includes(e.id)}
              onChange={(ev) => onChange(ev.target.checked ? [...value, e.id] : value.filter((x) => x !== e.id))}
            />
            <span dir="auto" className="min-w-0 break-words">{tx(e.title)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
