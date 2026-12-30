"use client";

import type { MotionValue } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { getMotion, onMotion } from "../motion";
import { Film } from "./engine";
import { BROAD, TALL, type SlabRecord, type Trial } from "./world";

type Props = {
  records: SlabRecord[];
  etchings: { id: string; text: string }[];
  stage: MotionValue<number>;
  dir: 1 | -1;
  /** What RGT-01 shows. The same as its record while the visitor has changed nothing. */
  trial: Trial;
  /** Turn on only over a matching still, or over plain ink. The canvas is clear until then, and draws that picture at once. */
  live: boolean;
  /** Everything is compiled and warmed up, so `live` can be turned on at any time. */
  onReady: () => void;
  onLost: () => void;
  onHover: (i: number | null) => void;
  onPick: (i: number) => void;
};

/** Heavy work waits for a moment without scrolling, but never longer than a second. */
const STILL_FOR = 150;
const AT_MOST = 1000;

export default function StageGl(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const film = useRef<Film | null>(null);
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  const { records, etchings, stage, dir, trial, live } = props;
  const [ready, setReady] = useState(false);
  const shown = live && ready;

  useEffect(() => {
    const el = canvas.current!;
    const host = el.parentElement!;
    const css = getComputedStyle(document.body);
    const family = (name: string) => css.getPropertyValue(name).trim() || "sans-serif";
    const fonts = { display: family("--font-readex"), text: family("--font-plex") };
    const stacked = window.matchMedia(TALL);
    const broad = window.matchMedia(BROAD);
    const cleanup: (() => void)[] = [];
    let cancelled = false;

    let scrolled = 0;
    const onScroll = () => {
      scrolled = performance.now();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    cleanup.push(() => window.removeEventListener("scroll", onScroll));
    const quiet = async () => {
      const asked = performance.now();
      do await new Promise((resolve) => setTimeout(resolve, 32));
      while (performance.now() - scrolled < STILL_FOR && performance.now() - asked < AT_MOST);
    };

    const start = async () => {
      // The questions are drawn onto the glass, so their fonts have to be there first.
      const sample = etchings[0]!.text;
      await Promise.allSettled([document.fonts.load(`300 20px ${fonts.display}`, sample), document.fonts.load(`400 20px ${fonts.text}`, sample)]);
      await quiet();
      if (cancelled) return;
      let made: Film;
      try {
        made = new Film({
          canvas: el, records, etchings, dir, fonts, quiet,
          phone: stacked.matches,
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
      cleanup.push(() => made.dispose());
      const play = () => made.setPlaying(getMotion() === "play");
      const fit = () => made.resize(host.clientWidth, host.clientHeight, !stacked.matches ? "wide" : broad.matches ? "mid" : "tall");
      play();
      fit();
      try {
        await made.prepare();
      } catch {
        if (!cancelled) latest.current.onLost();
        return;
      }
      if (cancelled) return;
      film.current = made;

      const resize = new ResizeObserver(fit);
      resize.observe(host);
      stacked.addEventListener("change", fit);
      broad.addEventListener("change", fit);
      const seen = new IntersectionObserver(([e]) => made.setVisible(e!.isIntersecting));
      seen.observe(host);
      // In the stacked layout nothing says a slab can be opened, so a tap there does nothing.
      const ignored = (e: PointerEvent) => !latest.current.live || (e.pointerType === "touch" && stacked.matches);
      const move = (e: PointerEvent) => {
        if (ignored(e)) return;
        const r = host.getBoundingClientRect();
        made.point(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2, host.contains(e.target as Node));
      };
      const leave = () => made.leave();
      const click = (e: MouseEvent) => !ignored(e as PointerEvent) && made.target !== null && latest.current.onPick(made.target);
      // The whole section listens, so the hall still follows the hand while it is over the copy.
      const area = host.closest("section") ?? host;
      area.addEventListener("pointermove", move, { passive: true });
      area.addEventListener("pointerdown", move, { passive: true });
      area.addEventListener("pointerleave", leave);
      host.addEventListener("click", click);
      cleanup.push(
        stage.on("change", () => made.wake()),
        onMotion(play),
        () => {
          resize.disconnect();
          stacked.removeEventListener("change", fit);
          broad.removeEventListener("change", fit);
          seen.disconnect();
          area.removeEventListener("pointermove", move);
          area.removeEventListener("pointerdown", move);
          area.removeEventListener("pointerleave", leave);
          host.removeEventListener("click", click);
          host.style.cursor = "";
        },
      );
      setReady(true);
      latest.current.onReady();
    };
    void start();
    return () => {
      cancelled = true;
      film.current = null;
      setReady(false);
      cleanup.reverse().forEach((f) => f());
    };
  }, [records, etchings, stage, dir]);

  useLayoutEffect(() => {
    film.current?.setTrial(trial);
  }, [trial, ready]);

  // Before the browser paints, so the canvas is never seen without its picture.
  useLayoutEffect(() => {
    if (!shown) return;
    const now = film.current!;
    now.show();
    return () => now.hide();
  }, [shown]);

  return <canvas ref={canvas} className={cn("block size-full", !shown && "opacity-0")} />;
}
