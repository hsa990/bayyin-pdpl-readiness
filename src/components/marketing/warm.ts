/**
 * A browser builds the graphics programs for an effect the first time it is painted, which on a first visit
 * holds up the frame it appears in. Painting a section once, too faint to see and before anything moves,
 * puts that wait where nobody is scrolling. Returns a cleanup for unmounting.
 */
export function warm(make: () => HTMLElement[]) {
  let box: HTMLElement | null = null;
  let timer = 0;
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    box = document.createElement("div");
    box.inert = true;
    box.setAttribute("aria-hidden", "true");
    // Not fully clear and not underneath, because then the browser would skip painting it.
    box.style.cssText = "position:fixed;inset:0;z-index:99;overflow:hidden;opacity:0.004;pointer-events:none;contain:strict";
    box.append(...make());
    document.body.append(box);
    timer = window.setTimeout(() => box?.remove(), 600);
  }
  return () => {
    clearTimeout(timer);
    box?.remove();
  };
}
