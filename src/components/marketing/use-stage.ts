import { useEffect, useRef, type RefObject } from "react";
import { clamp, sm } from "./film/storm-math";
import { BEATS, LENGTH, partAt, PARTS, STAYS, WORDS, type Part } from "./film/storm-path";

/**
 * loading: stills, while the live scene gets ready. live: the scene draws everything.
 * stills: this browser gets no scene. Each part has one picture, and both picture and words change at once.
 */
export type Phase = "loading" | "live" | "stills";

export type Stage = {
  phase: Phase;
  /** Where the page has been scrolled to, in screens. */
  goal: number;
  /** Puts words, stills and header in the state for this progress. The live scene calls it, so words and picture move as one. */
  paint: (progress: number, day?: number) => void;
  /** The live scene listens here. jump: be there at once. */
  follow: ((goal: number, jump: boolean) => void) | null;
  enter: (phase: Phase) => void;
  listen: (follow: Stage["follow"]) => void;
};

/** A change larger than this, in screens, is not scrolling but a jump: Back, a reload, a key. */
const JUMP = 1.2;
/** Keys that move the page as a wheel does. */
const SCROLLS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);
/** From here the picture is bright, when there is no live scene to say so. */
const DAY = STAYS.end[0];

/** Follows native scrolling. Every part is in the page at its own place, and its words are only faded and nudged. */
export function useStage(section: RefObject<HTMLElement | null>, pinned: boolean) {
  const stage = useRef<Stage>({
    phase: "loading", goal: 0, paint: () => {}, follow: null,
    enter(phase) {
      this.phase = phase;
    },
    listen(follow) {
      this.follow = follow;
    },
  });
  useEffect(() => {
    const root = section.current;
    const now = stage.current;
    if (!root || !pinned) return;
    const html = document.documentElement;
    const parts = PARTS.map((part) => {
      const el = root.querySelector<HTMLElement>(`[data-part="${part}"]`)!;
      return { part, el, words: el.querySelector<HTMLElement>(".words")!, still: el.querySelector<HTMLElement>(".still")! };
    });
    let screen = 1;
    let end = 1;
    let last = 0;
    let light = 0;
    /** Words with the focus stay whole for the keyboard. A tapped list keeps the focus too, but then the page is moved by hand. */
    let byKeyboard = false;

    const sky = (day: number) => {
      html.dataset.sky = window.scrollY > end - screen + 24 ? "page" : day > 0.5 ? "day" : "night";
    };
    now.paint = (progress, day = Number(progress > DAY)) => {
      last = progress;
      light = day;
      const current = partAt(progress);
      for (const { part, el, words, still } of parts) {
        const [from, there, leave, gone] = WORDS[part];
        const focused = byKeyboard && words.contains(document.activeElement);
        let come = focused ? 1 : sm(from, there, progress);
        let stay = focused ? 1 : 1 - sm(leave, gone, progress);
        if (now.phase === "stills") come = stay = Number(part === current);
        const shown = come * stay;
        words.style.opacity = shown.toFixed(3);
        words.style.transform = shown && shown < 1 ? `translateY(${((1 - come) * 4 - (1 - stay) * 6).toFixed(2)}svh)` : "";
        words.toggleAttribute("data-active", shown > 0.5);
        if (now.phase === "live") continue;
        el.toggleAttribute("data-shown", part === current);
        if (part !== "hero") continue;
        // The first still flies in with the camera and sinks into the dark, until the live scene takes over.
        const moves = now.phase === "loading" && progress > 0;
        still.style.transform = moves ? `scale(${(1 + 0.3 * progress * progress + 0.12 * progress).toFixed(4)})` : "";
        still.style.opacity = moves ? (1 - 0.45 * sm(0.25, STAYS.hero[1], progress)).toFixed(3) : "";
      }
      sky(day);
      root.dataset.at = progress.toFixed(2);
    };

    const scroll = () => {
      const goal = clamp(window.scrollY / screen, 0, LENGTH);
      const jump = Math.abs(goal - now.goal) > JUMP;
      now.goal = goal;
      now.follow?.(goal, jump);
      if (now.phase !== "live") now.paint(goal);
      else sky(light);
    };
    const measure = () => {
      // Counted in the small viewport, because a phone's address bar must not move the story.
      screen = root.querySelector<HTMLElement>(".measure")!.offsetHeight || 1;
      // The story leaves the screen from here on. The large viewport is what its picture fills.
      end = root.offsetHeight - root.querySelector<HTMLElement>(".scene")!.offsetHeight + screen;
      scroll();
    };

    // Tabbing can stop between two parts. The one with the focus is brought to rest.
    const onFocus = (e: FocusEvent) => {
      const target = e.target as HTMLElement;
      const found = parts.find((p) => p.words.contains(target));
      if (!found) return;
      const [, there, leave] = WORDS[found.part];
      const at = window.scrollY / screen;
      if (target.matches(":focus-visible") && (at < Math.max(0, there) || at > leave)) window.scrollTo({ top: BEATS[found.part as Part] * screen });
      now.paint(last);
    };
    const onBlur = () => now.paint(last);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Tab") byKeyboard = true;
      // These keys scroll, except inside a list, and a button takes the space bar for itself.
      else if (SCROLLS.has(e.key) && !(e.target as HTMLElement).closest?.(e.key === " " ? "select, button" : "select")) byHand();
    };
    const byHand = () => {
      byKeyboard = false;
    };
    const HAND = ["wheel", "touchmove", "pointerdown"] as const;

    measure();
    now.paint(now.goal);
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("keydown", onKey, true);
    for (const type of HAND) window.addEventListener(type, byHand, { passive: true });
    root.addEventListener("focusin", onFocus);
    root.addEventListener("focusout", onBlur);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("keydown", onKey, true);
      for (const type of HAND) window.removeEventListener(type, byHand);
      root.removeEventListener("focusin", onFocus);
      root.removeEventListener("focusout", onBlur);
      now.paint = () => {};
      delete html.dataset.sky;
      delete root.dataset.at;
      for (const { part, el, words, still } of parts) {
        words.removeAttribute("style");
        words.removeAttribute("data-active");
        still.removeAttribute("style");
        el.toggleAttribute("data-shown", part === "hero");
      }
    };
  }, [section, pinned]);
  return stage;
}
