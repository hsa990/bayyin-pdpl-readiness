"use client";

import { useEffect, useRef, type RefObject } from "react";
import { TOPICS } from "@/domain/questions";
import { findTier } from "./film/probe";
import type { Storm, StormFrame } from "./film/storm";
import type { RecordFace, StormData } from "./film/storm-data";
import { FRAMES } from "./film/storm-path";
import { getMotion, onMotion, setHeld } from "./motion";
import type { Phase, Stage } from "./use-stage";

/** A lost scene normally comes back at once. After this long the stills stay. */
const RETURN = 5000;
const frameNow = () => {
  const f = FRAMES.find(({ media }) => window.matchMedia(media).matches)!;
  return f.width / f.height;
};

type Props = {
  data: StormData;
  /** What the three pages of the example show right now. */
  face: RecordFace;
  stage: RefObject<Stage>;
  pinned: boolean;
  /** The topics, placed beside their stacks. */
  names: RefObject<HTMLElement | null>;
  onPhase: (phase: Phase) => void;
};

/** The live picture behind the words. It opens under the still of its own first frame. */
export function Scene({ data, face, stage, pinned, names, onPhase }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLCanvasElement>(null);
  const storm = useRef<Storm | null>(null);
  const shown = useRef(face);

  useEffect(() => {
    shown.current = face;
    storm.current?.setRecord(face);
  }, [face]);

  useEffect(() => {
    if (!pinned) return;
    const at = stage.current;
    const box = host.current!;
    const html = document.documentElement;
    const cleanup: (() => void)[] = [];
    let gone = false;
    let wait = 0;

    const enter = (phase: Phase) => {
      if (gone || at.phase === phase) return;
      at.enter(phase);
      if (phase === "live") clearTimeout(wait);
      html.dataset.scene = phase;
      if (phase !== "live") at.paint(at.goal);
      onPhase(phase);
    };
    const place = (frame: StormFrame) => {
      const tags = names.current?.children as HTMLCollectionOf<HTMLElement> | undefined;
      if (tags?.length !== TOPICS.length) return;
      frame.topics.forEach((l, i) => {
        const { style } = tags[i]!;
        style.opacity = String(l.shown);
        if (!l.shown) return;
        style.maxWidth = `${l.maxWidth}px`;
        style.textAlign = l.side === "centre" ? "center" : l.side === "right" ? "left" : "right";
        style.transform = `translate(${l.x}px, ${l.y}px) translate(${l.side === "centre" ? "-50%" : l.side === "left" ? "-100%" : "0"}, ${-100 * l.above}%)`;
      });
    };

    const open = async () => {
      // The code may fail to arrive, or the browser may refuse a context. The stills carry the same story.
      const [tier, { Storm }] = await Promise.all([findTier(), import("./film/storm")]);
      if (gone) return;
      if (!tier) return enter("stills");
      const canvas = document.createElement("canvas");
      box.append(canvas);
      cleanup.push(() => canvas.remove(), () => setHeld(false));
      const css = getComputedStyle(document.body);
      const family = (name: string) => css.getPropertyValue(name).trim() || "sans-serif";
      const made = new Storm({
        canvas, data, tier, veil: veil.current!,
        fonts: { display: family("--font-readex"), text: family("--font-plex") },
        motion: getMotion() === "play",
        frame: frameNow(),
        onFrame: (frame) => {
          at.paint(frame.progress, frame.day);
          place(frame);
          enter("live");
        },
        onEvent: (event) => {
          if (event !== "lost") return setHeld(event === "slow");
          enter("loading");
          wait = window.setTimeout(() => enter("stills"), RETURN);
        },
      });
      storm.current = made;
      cleanup.push(() => made.dispose());
      const fit = () => made.setSize(box.clientWidth, box.clientHeight, window.devicePixelRatio || 1, frameNow());
      fit();
      made.setRecord(shown.current);
      made.setProgress(at.goal, true);
      at.listen((goal, jump) => made.setProgress(goal, jump || at.phase !== "live"));

      const resize = new ResizeObserver(fit);
      resize.observe(box);
      // On a screen with another scaling the box can keep its size while its pixels change.
      let screen: MediaQueryList;
      const rescale = () => {
        screen?.removeEventListener("change", rescale);
        screen = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
        screen.addEventListener("change", rescale);
        fit();
      };
      rescale();
      const seen = new IntersectionObserver(([e]) => (e!.isIntersecting ? made.start() : made.stop()));
      seen.observe(box);
      const point = (e: PointerEvent) => e.pointerType !== "touch" && made.setPointer({ x: (e.clientX / window.innerWidth) * 2 - 1, y: 1 - (e.clientY / window.innerHeight) * 2 });
      const leave = () => made.setPointer(null);
      window.addEventListener("pointermove", point, { passive: true });
      html.addEventListener("pointerleave", leave);
      cleanup.push(
        () => {
          at.listen(null);
          resize.disconnect();
          screen.removeEventListener("change", rescale);
          seen.disconnect();
          window.removeEventListener("pointermove", point);
          html.removeEventListener("pointerleave", leave);
        },
        onMotion(() => made.setMotion(getMotion() === "play")),
      );
      await made.ready;
    };
    html.dataset.scene = at.phase;
    open().catch(() => enter("stills"));
    return () => {
      gone = true;
      clearTimeout(wait);
      cleanup.reverse().forEach((f) => f());
      storm.current = null;
      at.enter("loading");
      delete html.dataset.scene;
      onPhase("loading");
    };
  }, [data, stage, pinned, names, onPhase]);

  return (
    <div className="scene-track" aria-hidden>
      <div className="scene-veil"><canvas ref={veil} /></div>
      <div ref={host} className="scene" />
    </div>
  );
}
