import type { MotionValue } from "motion/react";
import { useEffect, useState, type RefObject } from "react";

type Options = {
  /** The blocks whose centres mark whole stages, in document order. */
  selector: string;
  /** Where on the screen the reader is, as a fraction of its height. */
  line: () => number;
  /** Hold the first stage until the page has actually been scrolled. */
  holdFirst?: () => boolean;
};

/** Follows native scrolling: the stage is wherever the blocks are relative to the reading line. */
export function useStage(section: RefObject<HTMLElement | null>, stage: MotionValue<number>, { selector, line, holdFirst }: Options) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const blocks = [...(section.current?.querySelectorAll<HTMLElement>(selector) ?? [])];
    let centers: number[] = [];
    const measure = () => {
      centers = blocks.map((b) => {
        const r = b.getBoundingClientRect();
        return r.top + window.scrollY + r.height / 2;
      });
      if (holdFirst?.() && centers[0] !== undefined) centers[0] = Math.max(centers[0], window.innerHeight * line());
      update();
    };
    const update = () => {
      const at = window.scrollY + window.innerHeight * line();
      let s = 0;
      for (let i = 0; i < centers.length - 1; i++) {
        const [a, b] = [centers[i]!, centers[i + 1]!];
        if (at >= a) s = i + Math.min(1, (at - a) / (b - a));
      }
      stage.set(s);
      setStep(Math.round(s));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update);
    };
  }, [section, stage, selector, line, holdFirst]);
  return step;
}
