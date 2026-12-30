import { useEffect } from "react";
import { TALL } from "./film/world";

type Place = { at: number; through: number; pinned: boolean };

/**
 * Turning a phone or resizing a window changes the length of the page. The visitor stays at the part they were
 * reading, and finds the same spot again after turning back.
 */
export function useKeepPlace(pinnedQuery: string) {
  useEffect(() => {
    const [pinned, stacked] = [window.matchMedia(pinnedQuery), window.matchMedia(TALL)];
    // On touch screens the address bar changes the height during a scroll, and that must not move the page.
    const mouse = window.matchMedia("(pointer: fine)");
    const layoutNow = () => [pinned.matches, stacked.matches, document.documentElement.clientWidth, mouse.matches && window.innerHeight].join();
    /** Where every part comes to rest, in the order of the page. */
    const starts = () => [
      ...[...document.querySelectorAll("main :is(.panel-place, section[id])")].map((el) => el.getBoundingClientRect().top + window.scrollY),
      document.documentElement.scrollHeight,
    ];

    let layout = layoutNow();
    /** The spot in each layout seen since the visitor last scrolled. */
    let places: Record<string, Place> = {};
    let place: Place;
    let left = -1;

    const remember = () => {
      const all = starts();
      const at = Math.min(all.length - 2, Math.max(0, all.findLastIndex((top) => window.scrollY >= top - 1)));
      place = { at, through: Math.max(0, (window.scrollY - all[at]!) / (all[at + 1]! - all[at]!)), pinned: pinned.matches };
      places = { [layout]: place };
    };
    const restore = () => {
      layout = layoutNow();
      let goal = places[layout];
      if (!goal) {
        goal = { ...place, pinned: pinned.matches };
        // Pinned and normal content differ too much for a fraction. The part starts from its heading.
        if (goal.pinned !== place.pinned) goal = { ...goal, at: place.at + Number(place.through > 0.6), through: 0 };
        places[layout] = goal;
      }
      const all = starts();
      goal.at = Math.min(goal.at, all.length - 2);
      window.scrollTo({ top: all[goal.at]! + goal.through * (all[goal.at + 1]! - all[goal.at]!), behavior: "instant" });
      left = window.scrollY;
    };
    const check = () => {
      if (layoutNow() !== layout) restore();
    };
    const onScroll = () => {
      if (layoutNow() !== layout) restore();
      else if (Math.abs(window.scrollY - left) > 1) {
        left = -1;
        remember();
      }
    };

    remember();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", check);
    pinned.addEventListener("change", check);
    stacked.addEventListener("change", check);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", check);
      pinned.removeEventListener("change", check);
      stacked.removeEventListener("change", check);
    };
  }, [pinnedQuery]);
}
