import { useEffect } from "react";

/** Safari before 26.2 does not say when a scroll ends. */
const AT_MOST = 3000;

/**
 * Links within the page and the Tab key travel through the story. Everything else, above all coming back
 * from another page, goes straight to its place. globals.css turns the attribute into smooth scrolling.
 */
export function useSmoothJumps() {
  useEffect(() => {
    const root = document.documentElement;
    let timer = 0;
    const off = () => {
      clearTimeout(timer);
      delete root.dataset.scrollBehavior;
    };
    const on = () => {
      off();
      root.dataset.scrollBehavior = "smooth";
      timer = window.setTimeout(settle, AT_MOST);
    };
    // Coming back to an address with a part in it, browsers do not find the place the visitor left. So it goes once they are there.
    const settle = () => {
      off();
      if (location.hash) history.replaceState(history.state, "", location.pathname + location.search);
    };
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element).closest("a");
      if (link?.hash && link.pathname === location.pathname && link.search === location.search) on();
      else off();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Tab" && on();
    // Before the link's own handler starts the jump.
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("scrollend", settle);
    window.addEventListener("popstate", off);
    return () => {
      off();
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("scrollend", settle);
      window.removeEventListener("popstate", off);
    };
  }, []);
}
