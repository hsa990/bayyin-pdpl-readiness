"use client";

import { Menu } from "lucide-react";
import type { KeyboardEvent, MouseEvent, ReactNode } from "react";

/** A native disclosure keeps the small-screen menu working before and without JavaScript. */
export function SiteMenu({ label, className, children }: { label: string; className: string; children: ReactNode }) {
  // A link within the page does not leave it, so the menu would stay open over the picture.
  const onClick = (e: MouseEvent<HTMLDetailsElement>) => {
    if ((e.target as Element).closest("a")) e.currentTarget.open = false;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDetailsElement>) => {
    if (e.key !== "Escape" || !e.currentTarget.open) return;
    e.currentTarget.open = false;
    e.currentTarget.querySelector("summary")!.focus();
  };
  return (
    <details className="group relative md:hidden" onClick={onClick} onKeyDown={onKeyDown}>
      <summary className="grid size-11 list-none place-items-center [&::-webkit-details-marker]:hidden">
        <Menu size={22} aria-hidden />
        <span className="sr-only">{label}</span>
      </summary>
      <ul className={className}>{children}</ul>
    </details>
  );
}
