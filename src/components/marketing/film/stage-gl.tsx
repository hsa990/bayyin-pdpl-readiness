"use client";

import type { MotionValue } from "motion/react";
import { useEffect, useRef } from "react";
import { Film } from "./engine";
import type { SlabRecord } from "./world";

type Props = {
  records: SlabRecord[];
  etchings: { id: string; text: string }[];
  stage: MotionValue<number>;
  dir: 1 | -1;
  onHover: (i: number | null) => void;
  onPick: (i: number) => void;
  onReady: () => void;
  onLost: () => void;
};

export default function StageGl(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  const { records, etchings, stage, dir } = props;

  useEffect(() => {
    const el = canvas.current!;
    const host = el.parentElement!;
    const css = getComputedStyle(document.body);
    const family = (name: string) => css.getPropertyValue(name).trim() || "sans-serif";
    const fonts = { display: family("--font-readex"), text: family("--font-plex") };
    const cleanup: (() => void)[] = [];
    let cancelled = false;

    const narrow = () => window.innerWidth < 1024;

    const start = async () => {
      // The questions are drawn onto the glass, so their fonts have to be there first.
      const sample = etchings[0]!.text;
      await Promise.allSettled([document.fonts.load(`300 20px ${fonts.display}`, sample), document.fonts.load(`400 20px ${fonts.text}`, sample)]);
      if (cancelled) return;
      let film: Film;
      try {
        film = new Film({
          canvas: el, records, etchings, dir, fonts,
          phone: narrow(),
          stage: () => stage.get(),
          onHover: (i) => {
            host.style.cursor = i === null ? "" : "pointer";
            latest.current.onHover(i);
          },
          onLost: () => latest.current.onLost(),
        });
      } catch {
        latest.current.onLost();
        return;
      }
      cleanup.push(() => film.dispose());
      const fit = () => film.resize(host.clientWidth, host.clientHeight, narrow());
      fit();
      try {
        await film.prepare();
      } catch {
        if (!cancelled) latest.current.onLost();
        return;
      }
      if (cancelled) return;
      requestAnimationFrame(() => !cancelled && latest.current.onReady());

      const resize = new ResizeObserver(fit);
      resize.observe(host);
      const seen = new IntersectionObserver(([e]) => film.setVisible(e!.isIntersecting));
      seen.observe(host);
      // In the stacked layout nothing says a slab can be opened, so a tap there does nothing.
      const ignored = (e: PointerEvent) => e.pointerType === "touch" && narrow();
      const move = (e: PointerEvent) => {
        if (ignored(e)) return;
        const r = host.getBoundingClientRect();
        film.point(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
      };
      const leave = () => film.leave();
      const click = (e: MouseEvent) => !ignored(e as PointerEvent) && film.target !== null && latest.current.onPick(film.target);
      host.addEventListener("pointermove", move, { passive: true });
      host.addEventListener("pointerdown", move, { passive: true });
      host.addEventListener("pointerleave", leave);
      host.addEventListener("click", click);
      cleanup.push(
        stage.on("change", () => film.wake()),
        () => {
          resize.disconnect();
          seen.disconnect();
          host.removeEventListener("pointermove", move);
          host.removeEventListener("pointerdown", move);
          host.removeEventListener("pointerleave", leave);
          host.removeEventListener("click", click);
        },
      );
    };
    void start();
    return () => {
      cancelled = true;
      cleanup.reverse().forEach((f) => f());
    };
  }, [records, etchings, stage, dir]);

  return <canvas ref={canvas} className="block size-full" />;
}
