import type { MotionValue } from "motion/react";
import { useEffect, type RefObject } from "react";
import { clamp01, mix, TALL } from "./film/world";

type Panel = { copy: HTMLElement; box: HTMLElement; pose: number; rest: number; start: number; end: number; line: number };

/** Stacked copy dissolves over this share of the screen where it would rise into the picture. */
const EDGE = 0.07;
/** From here down the picture is dark enough to read on. */
const DARK = 0.48;
/** Stacked copy changes hands within its own height. The camera needs longer, so it sets off before that and arrives after it. */
const EARLY = 0.08;

/**
 * Follows native scrolling. A panel holds its pose while its box is stuck to the screen, and the stage
 * moves to the next pose while that box scrolls away. Words are never moved, only faded.
 */
export function useStage(section: RefObject<HTMLElement | null>, stage: MotionValue<number>, pinned: boolean) {
  useEffect(() => {
    const root = section.current;
    if (!root || !pinned) return;
    // Stacked copy would rise over the picture. Beside the picture it has its own column.
    const stacked = window.matchMedia(TALL);
    let panels: Panel[] = [];
    /** Old copy may rise to where the highest copy rests, as long as the shade in story.css is dark enough there. */
    let top = 0;
    /** Words with the focus stay whole for the keyboard. A tapped list keeps the focus too, but then the page is moved by hand. */
    let byKeyboard = false;

    const update = () => {
      const y = window.scrollY;
      const screen = window.innerHeight;
      const early = stacked.matches ? EARLY * screen : 0;

      const from = Math.max(0, panels.findLastIndex((p) => y >= p.start + early));
      const [a, b] = [panels[from]!, panels[from + 1]];
      stage.set(b ? a.pose + (b.pose - a.pose) * clamp01((y - a.end + early) / (b.start - a.end + 2 * early)) : a.pose);

      const at = Math.max(0, panels.findLastIndex((p) => y >= p.start));
      const [here, next] = [panels[at]!, panels[at + 1]];
      const gone = next ? Math.max(0, y - here.end) : 0;
      const x = next ? clamp01(gone / (next.start - here.end)) : 0;
      panels.forEach(({ copy }, i) => {
        const focused = byKeyboard && copy.contains(document.activeElement);
        // Beside the picture the two never meet, so one of them is always there in full.
        const shown = stacked.matches ? Number(i === at || i === at + 1) : i === at ? (0.65 - x) / 0.1 : i === at + 1 ? (x - 0.3) / 0.1 : 0;
        const opacity = focused ? 1 : clamp01(shown);
        copy.style.opacity = String(opacity);
        copy.style.pointerEvents = opacity ? "" : "none";
        const risen = stacked.matches && i === at && x > 0 && !focused;
        // The edge moves down as the new copy comes up, so the old one is gone when that has arrived.
        const edge = EDGE * screen;
        const cut = risen ? gone - here.line + mix(Math.min(here.line, top), next!.line + edge, x * x) : 0;
        copy.style.maskImage = risen ? `linear-gradient(transparent ${cut - edge}px, #000 ${cut}px)` : "";
      });
    };
    const measure = () => {
      const screen = window.innerHeight;
      panels = [...root.querySelectorAll<HTMLElement>("[data-pose]")].map((el) => {
        const box = el.querySelector<HTMLElement>(".panel-box")!;
        const copy = box.firstElementChild as HTMLElement;
        const from = el.getBoundingClientRect().top + window.scrollY;
        const bottom = from + el.offsetHeight;
        // Stacked, a box is as high as its words and sticks to the bottom of the screen. Otherwise it fills the screen.
        const reach = stacked.matches ? screen : box.offsetHeight;
        return {
          copy, box,
          pose: Number(el.dataset.pose),
          rest: el.querySelector(".panel-place")!.getBoundingClientRect().top + window.scrollY,
          start: from + box.offsetHeight - reach,
          end: bottom - reach,
          line: screen - box.offsetHeight + copy.offsetTop,
        };
      });
      top = Math.max(DARK * screen, Math.min(...panels.map((p) => p.line)));
      update();
    };
    // Tabbing can stop halfway between two panels. The one with the focus is brought to rest.
    const onFocus = (e: FocusEvent) => {
      update();
      const target = e.target as HTMLElement;
      const panel = panels.find((p) => p.copy.contains(target));
      const settled = panel && window.scrollY >= panel.start && window.scrollY <= panel.end;
      if (panel && !settled && target.matches(":focus-visible")) window.scrollTo({ top: panel.rest });
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Tab") byKeyboard = true;
    };
    const byHand = () => {
      byKeyboard = false;
    };
    const HAND = ["wheel", "touchmove", "pointerdown"] as const;

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    for (const { box } of panels) observer.observe(box);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("keydown", onKey, true);
    for (const type of HAND) window.addEventListener(type, byHand, { passive: true });
    root.addEventListener("focusin", onFocus);
    root.addEventListener("focusout", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", update);
      window.removeEventListener("keydown", onKey, true);
      for (const type of HAND) window.removeEventListener(type, byHand);
      root.removeEventListener("focusin", onFocus);
      root.removeEventListener("focusout", update);
      for (const { copy } of panels) copy.removeAttribute("style");
    };
  }, [section, stage, pinned]);
}
