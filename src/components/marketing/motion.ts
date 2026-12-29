import { useCallback, useSyncExternalStore } from "react";

/** One switch for everything that moves by itself on the landing page. Scrolling and pointing still work while paused. */
export type Motion = "play" | "pause";

const KEY = "bayyin-motion";
const listeners = new Set<() => void>();
let value: Motion | null = null;

function read(): Motion {
  if (value) return value;
  try {
    value = localStorage.getItem(KEY) === "pause" ? "pause" : "play";
  } catch {
    value = "play";
  }
  document.documentElement.dataset.motion = value;
  return value;
}

export function setMotion(next: Motion) {
  value = next;
  document.documentElement.dataset.motion = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Private windows may refuse storage. The switch still works for this visit.
  }
  listeners.forEach((f) => f());
}

export function onMotion(f: () => void) {
  listeners.add(f);
  return () => void listeners.delete(f);
}
export const getMotion = read;

/** Follows a media query live, so a changed system setting takes effect on the open page. */
export function useMedia(query: string) {
  const subscribe = useCallback(
    (f: () => void) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", f);
      return () => m.removeEventListener("change", f);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}

export const useMotion = () => useSyncExternalStore<Motion>(onMotion, read, () => "play");
