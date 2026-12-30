"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { QUESTIONS } from "@/domain/questions";
import { useLang } from "@/i18n/provider";
import { clamp01, COUNT, ease, isFlagged, markOf, ramp, SLAB_Z, type Mark, type SlabRecord } from "./film/world";
import { getMotion, onMotion } from "./motion";
import { warm } from "./warm";
import "./arrival.css";

/** How far up the floor a line gets, as a share of its path on screen. The same endings as in the hall. */
const STOP = 0.62;
const FADED = 0.74;
const REACH: Record<Mark, number> = { full: 1, fading: FADED, gap: STOP, open: STOP, closed: 1 };
const WARM = [255, 238, 213] as const;
const MINT = [143, 217, 190] as const;
const AMBER = "227 162 60";
/** Lines sit in the same eight groups as the slabs, 0 to 1 across the doorway. */
const LANE = SLAB_Z.map((z) => (z - SLAB_Z[0]!) / (SLAB_Z[COUNT - 1]! - SLAB_Z[0]!));
const PIXELS = 3.7e6;
const SAMPLES = 22;
/** The glow is drawn this much smaller, blurred there and stretched back up, which costs next to nothing. */
const SOFT = 5;

type Box = { w: number; h: number; left: number; right: number; top: number; sill: number };

/** One-point perspective pivoting on the door, so the floor swings with the viewpoint and the door holds still. */
function project(b: Box, lookX: number, lookY: number) {
  const wide = b.right - b.left;
  const stacked = wide > b.w * 0.6;
  const floor = b.h - b.sill;
  const from = b.left + wide * (stacked ? 0.2 : 0.07);
  const to = b.right - wide * (stacked ? 0.2 : 0.09);
  const eye = stacked ? (b.left + b.right) / 2 : b.right - wide * 0.13;
  // Beside the copy, the first line starts at the far bottom corner and sweeps under the text to the door.
  const near = stacked ? 3 : Math.min(8, Math.max(3, (eye - b.w * 0.02) / (eye - from)));
  const vx = eye + lookX * b.w * 0.02;
  const vy = b.sill - floor / (near - 1) + lookY * b.h * 0.015;
  const scale = (y: number) => (y - vy) / (b.sill - vy);
  const yAt = (u: number) => b.h - u * floor;
  const half = ((to - from) / (COUNT + 6)) * 0.21;
  return {
    vx, vy, floor, yAt, scale, half,
    near: scale(b.h),
    lane: (i: number) => from + (to - from) * LANE[i]!,
    x: (at: number, y: number) => vx + (at - vx) * scale(y),
  };
}
type View = ReturnType<typeof project>;

const rgba = (c: readonly number[], a: number) => `rgb(${c[0]} ${c[1]} ${c[2]} / ${a.toFixed(3)})`;

function noise() {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 128;
  const c = tile.getContext("2d")!;
  const data = c.createImageData(128, 128);
  for (let i = 0; i < data.data.length; i += 4) {
    data.data.fill(255, i, i + 3);
    data.data[i + 3] = Math.random() * 7;
  }
  c.putImageData(data, 0, 0);
  return tile;
}

class Floor {
  private c: CanvasRenderingContext2D;
  private soft = document.createElement("canvas");
  private softer = document.createElement("canvas");
  private grain = noise();
  private box: Box = { w: 1, h: 1, left: 0, right: 1, top: 0, sill: 1 };
  private dpr = 1;
  cap = 1.5;
  view: View = project(this.box, 0, 0);

  constructor(private canvas: HTMLCanvasElement, private marks: Mark[], private mirror: boolean) {
    this.c = canvas.getContext("2d")!;
  }

  fit(box: Box) {
    this.box = box;
    this.dpr = Math.min(window.devicePixelRatio || 1, this.cap, Math.sqrt(PIXELS / (box.w * box.h)));
    this.canvas.width = Math.round(box.w * this.dpr);
    this.canvas.height = Math.round(box.h * this.dpr);
    this.soft.width = Math.ceil(box.w / SOFT);
    this.soft.height = Math.ceil(box.h / SOFT);
    this.softer.width = Math.ceil(box.w / SOFT / 2);
    this.softer.height = Math.ceil(box.h / SOFT / 2);
  }

  /** Which line is under the pointer. Only the floor answers, never the wall behind the text. */
  hit(x: number, y: number) {
    const { view: v, box: b } = this;
    if (y < b.sill + v.floor * 0.03 || y > b.h) return null;
    const at = v.vx + (x - v.vx) / v.scale(y);
    let best = 0;
    for (let i = 1; i < COUNT; i++) if (Math.abs(v.lane(i) - at) < Math.abs(v.lane(best) - at)) best = i;
    return Math.abs(v.lane(best) - at) < v.half * 5 ? best : null;
  }

  private strip(c: CanvasRenderingContext2D, i: number, u0: number, u1: number, k: number) {
    const v = this.view;
    const [y0, y1, at, w] = [v.yAt(u0), v.yAt(u1), v.lane(i), v.half * k];
    c.beginPath();
    c.moveTo(v.x(at - w, y0), y0);
    c.lineTo(v.x(at + w, y0), y0);
    c.lineTo(v.x(at + w, y1), y1);
    c.lineTo(v.x(at - w, y1), y1);
    c.closePath();
  }

  /** The light in one line: pulses at a steady walking pace, so they bunch up with distance as they should. */
  private flow(i: number, T: number, front: number, lift: number) {
    const v = this.view;
    const mark = this.marks[i]!;
    const g = this.c.createLinearGradient(0, v.yAt(0), 0, v.yAt(1));
    for (let k = 0; k <= SAMPLES; k++) {
      const u = k / SAMPLES;
      const depth = v.near / v.scale(v.yAt(u));
      const wave = 0.5 + 0.5 * Math.cos(2 * Math.PI * (depth * 0.5 - T * 0.2 - i * 0.13));
      // Under the pointer the light that is already there gets stronger. It never gets further.
      let a = (0.35 + 0.6 * wave * wave) * (lift > 0 ? 1 + 0.8 * lift : 1 + 0.55 * lift) + 0.25 * Math.max(0, lift);
      a *= clamp01((front - u) / 0.06 + 0.5);
      if (mark === "fading") a *= 1 - ramp(0.46, FADED, u);
      const m = isFlagged(mark) ? 0 : ramp(STOP - 0.12, STOP, u);
      g.addColorStop(u, rgba(WARM.map((x, n) => Math.round(x + (MINT[n]! - x) * m)), clamp01(a)));
    }
    return g;
  }

  draw(T: number, travel: number, lookX: number, lookY: number, lift: Float32Array) {
    const { c, box: b, soft, softer, marks } = this;
    const v = (this.view = project(b, lookX, lookY));
    const breath = Math.sin((2 * Math.PI * T) / 9);
    const middle = (b.left + b.right) / 2;
    const wide = b.right - b.left;
    const flip = (x: CanvasRenderingContext2D, s: number) => x.setTransform(this.mirror ? -s : s, 0, 0, s, this.mirror ? b.w * s : 0, 0);

    // The front edge of the opening. The wall is thick, so it is a little larger than the door itself.
    const out = (x: number, y: number) => [v.vx + (x - v.vx) * 1.07, v.vy + (y - v.vy) * 1.07] as const;

    /* Wall and floor, lit by the doorway. */
    c.globalCompositeOperation = "source-over";
    flip(c, this.dpr);
    c.fillStyle = "#0e1a1f";
    c.fillRect(0, 0, b.w, b.h);
    c.globalCompositeOperation = "lighter";
    const pool = (y0: number, y1: number, cy: number, rx: number, ry: number, stops: [number, readonly number[], number][]) => {
      c.save();
      c.beginPath();
      c.rect(0, y0, b.w, y1 - y0);
      c.clip();
      c.translate(middle, cy);
      c.scale(1, ry / rx);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
      for (const [at, colour, a] of stops) g.addColorStop(at, rgba(colour, a));
      c.fillStyle = g;
      c.fillRect(-rx, -rx, rx * 2, rx * 2);
      c.restore();
    };
    // Stacked under the text, the door has to shine less so the text above it stays easy to read.
    const wall = (wide > b.w * 0.6 ? 0.11 : 0.2) + 0.05 * breath;
    const tall = b.sill - b.top;
    pool(0, b.sill, b.sill - tall * 0.42, wide * 2.9, tall * 1.5, [[0, WARM, wall * 1.2], [0.2, WARM, wall * 0.7], [0.45, MINT, wall * 0.24], [0.7, MINT, wall * 0.07], [1, MINT, 0]]);
    const glow = 0.2 + 0.06 * breath;
    pool(b.sill, b.h, b.sill, b.w * 0.66, v.floor * 1.15, [[0, WARM, glow * 1.25], [0.18, WARM, glow * 0.85], [0.45, MINT, glow * 0.4], [0.75, MINT, glow * 0.12], [1, MINT, 0]]);

    /* Everything soft goes to a small canvas first. */
    const s = soft.getContext("2d")!;
    s.setTransform(1, 0, 0, 1, 0, 0);
    s.clearRect(0, 0, soft.width, soft.height);
    flip(s, 1 / SOFT);
    s.globalCompositeOperation = "lighter";
    // The doorway mirrored in the polished floor.
    const mirrorTo = b.sill + Math.min(tall * 0.8, v.floor * 0.72);
    const shine = s.createLinearGradient(0, b.sill, 0, mirrorTo);
    shine.addColorStop(0, rgba(WARM, 0.34 + 0.07 * breath));
    shine.addColorStop(0.35, rgba(WARM, 0.12 + 0.04 * breath));
    shine.addColorStop(1, rgba(WARM, 0));
    s.fillStyle = shine;
    s.fillRect(b.left, b.sill, wide, mirrorTo - b.sill);
    const [p, q] = [out(b.left, b.top), out(b.right, b.top)];
    s.fillStyle = rgba(WARM, 0.5 + 0.12 * breath);
    s.fillRect(p[0], p[1], q[0] - p[0], b.sill - p[1]);

    const lit = marks.map((mark, i) => {
      const front = 1.06 * ease(clamp01(travel * 1.25 - (i / COUNT) * 0.25));
      return { i, mark, front, end: Math.min(front, REACH[mark]), paint: this.flow(i, T, front, lift[i]!) };
    });
    for (const x of lit) {
      if (x.mark === "closed") continue;
      s.fillStyle = x.paint;
      s.globalAlpha = 0.6 + 0.4 * Math.max(0, lift[x.i]!);
      this.strip(s, x.i, 0, x.end, 2);
      s.fill();
      if (isFlagged(x.mark)) {
        s.globalAlpha = 0.85 * ramp(STOP, STOP + 0.06, x.front);
        s.fillStyle = `rgb(${AMBER})`;
        this.strip(s, x.i, STOP - 0.02, STOP + 0.045, 1.8);
        s.fill();
      }
    }
    s.globalAlpha = 1;
    const ss = softer.getContext("2d")!;
    ss.clearRect(0, 0, softer.width, softer.height);
    // Safari ignores the filter. The glow is a little tighter there.
    ss.filter = "blur(3px)";
    ss.globalAlpha = 1;
    ss.drawImage(soft, 0, 0, softer.width, softer.height);
    ss.filter = "blur(12px)";
    ss.globalCompositeOperation = "lighter";
    ss.globalAlpha = 0.65;
    ss.drawImage(soft, 0, 0, softer.width, softer.height);
    ss.globalCompositeOperation = "source-over";
    ss.filter = "none";
    // It is already mirrored.
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.imageSmoothingQuality = "high";
    c.globalAlpha = 0.9;
    c.drawImage(softer, 0, 0, b.w, b.h);
    c.globalAlpha = 1;
    flip(c, this.dpr);

    /* The lines themselves. */
    for (const x of lit) {
      if (x.mark === "closed") {
        c.lineWidth = 1.25;
        c.strokeStyle = rgba(WARM, 0.32 + 0.4 * Math.max(0, lift[x.i]!));
        this.strip(c, x.i, 0.08, Math.max(0.081, x.end), 1);
        c.stroke();
        continue;
      }
      c.globalCompositeOperation = "source-over";
      c.fillStyle = x.paint;
      c.globalAlpha = 0.3;
      this.strip(c, x.i, 0, x.end, 1.35);
      c.fill();
      c.globalAlpha = 0.92;
      this.strip(c, x.i, 0, x.end, 1);
      c.fill();
      // A hot centre, so it reads as light and not as paint.
      c.globalCompositeOperation = "lighter";
      c.globalAlpha = 0.38 + 0.4 * Math.max(0, lift[x.i]!);
      this.strip(c, x.i, 0, x.end, 0.55);
      c.fill();
    }
    /* Where a question is still open the light stops. The mark covers it, so nothing shines through. */
    c.globalCompositeOperation = "source-over";
    for (const x of lit) {
      if (!isFlagged(x.mark)) continue;
      c.globalAlpha = ramp(STOP, STOP + 0.05, x.front);
      const y = v.yAt(STOP);
      // Upright, not slanted with the floor, so solid and hollow stay easy to tell apart side by side.
      const size = Math.max(8, v.half * v.scale(y) * 2.5);
      c.beginPath();
      c.rect(v.x(v.lane(x.i), y) - size / 2, y - size * 0.8, size, size * 0.86);
      if (x.mark === "gap") {
        c.fillStyle = `rgb(${AMBER})`;
        c.fill();
      } else {
        c.fillStyle = "#0e1a1f";
        c.fill();
        c.lineJoin = "miter";
        c.lineWidth = Math.max(1.75, size * 0.17);
        c.strokeStyle = `rgb(${AMBER})`;
        c.stroke();
      }
    }
    c.globalAlpha = 1;

    /* The thickness of the wall around the opening, seen from where the reader stands. */
    const face = (ax: number, ay: number, bx: number, by: number, from: string, to: string) => {
      const [p, q] = [out(ax, ay), out(bx, by)];
      const upright = ax === bx;
      const g = upright ? c.createLinearGradient(ax, 0, p[0], 0) : c.createLinearGradient(0, ay, 0, p[1]);
      g.addColorStop(0, from);
      g.addColorStop(1, to);
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(ax, ay);
      c.lineTo(bx, by);
      c.lineTo(q[0], q[1]);
      c.lineTo(p[0], p[1]);
      c.closePath();
      c.fill();
    };
    if (out(b.left, 0)[0] < b.left) face(b.left, b.top, b.left, b.sill, "#d9d8cb", "#73817d");
    if (out(b.right, 0)[0] > b.right) face(b.right, b.top, b.right, b.sill, "#d9d8cb", "#73817d");
    face(b.left, b.top, b.right, b.top, "#b9bfb4", "#4f5f5e");

    // A still grain hides the steps that wide, dark gradients would show.
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = c.createPattern(this.grain, "repeat")!;
    c.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // The floor ends in the same dark the footer begins with.
    flip(c, this.dpr);
    const end = c.createLinearGradient(0, b.h - v.floor * 0.3, 0, b.h);
    end.addColorStop(0, "rgb(14 26 31 / 0)");
    end.addColorStop(1, "#0e1a1f");
    c.fillStyle = end;
    c.fillRect(0, b.h - v.floor * 0.3, b.w, v.floor * 0.3 + 1);
  }
}

/** Night again. Every line keeps the ending it had in the hall, and the doorway is the way into the demo. */
export function Arrival({ records }: { records: SlabRecord[] }) {
  const { lang, t, tx } = useLang();
  const router = useRouter();
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const door = useRef<HTMLAnchorElement>(null);
  const [near, setNear] = useState<number | null>(null);
  const marks = useMemo(() => records.map((r) => markOf(r.status)), [records]);
  const open = useRef<(i: number) => void>(() => {});
  useEffect(() => {
    open.current = (i) => router.push(`/${lang}/demo/assessment?q=${QUESTIONS[i]!.id}`);
  });

  useEffect(() => {
    const [host, gate] = [section.current!, door.current!];
    const mirror = lang === "ar";
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const floor = new Floor(canvas.current!, marks, mirror);
    const lift = new Float32Array(COUNT);
    let [raf, last, T, rate, travel, seen] = [0, 0, 0, getMotion() === "play" ? 1 : 0, 0, false];
    let [x, y, goalX, goalY] = [0, 0, 0, 0];
    let target: number | null = null;
    let pointer: { x: number; y: number } | null = null;
    let [frames, spent] = [0, 0];
    let box: Box | null = null;

    const playing = () => !still.matches && getMotion() === "play";
    const measure = () => {
      const [r, d] = [host.getBoundingClientRect(), gate.getBoundingClientRect()];
      const [a, z] = [d.left - r.left, d.right - r.left];
      box = { w: r.width, h: r.height, left: mirror ? r.width - z : a, right: mirror ? r.width - a : z, top: d.top - r.top, sill: d.bottom - r.top };
      scrolled();
      wake();
    };
    /** The lines grow while the floor rises into view, and are whole once the section fills the screen. */
    const scrolled = () => {
      const tall = window.innerHeight;
      travel = still.matches ? 1 : clamp01((tall - gate.getBoundingClientRect().bottom) / (tall * 0.34));
    };
    const aim = () => {
      const next = pointer ? floor.hit(pointer.x, pointer.y) : null;
      if (next === target) return;
      target = next;
      host.style.cursor = next === null ? "" : "pointer";
      setNear(next);
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const gap = now - last;
      // Fast screens gain nothing here, so they skip every other frame.
      if (gap < 10) return;
      // Resizing clears a canvas, so it happens only where the next line of light is about to be drawn.
      if (box) {
        floor.fit(box);
        box = null;
      }
      last = now;
      if (gap < 100 && ++frames && (spent += gap) && frames === 40) {
        if (spent / 40 > 21 && floor.cap > 1) {
          floor.cap = 1;
          measure();
        }
        frames = spent = 0;
      }
      const dt = Math.min(0.05, gap / 1000);
      rate += ((playing() ? 1 : 0) - rate) * (1 - Math.exp(-dt * 5));
      if (!playing() && (rate < 0.002 || still.matches)) rate = 0;
      T += dt * rate;
      const k = still.matches ? 1 : 1 - Math.exp(-dt * 3.2);
      x += (goalX - x) * k;
      y += (goalY - y) * k;
      let settling = Math.abs(goalX - x) + Math.abs(goalY - y) > 0.002;
      for (let i = 0; i < COUNT; i++) {
        const goal = target === null ? 0 : target === i ? 1 : -1;
        lift[i]! += (goal - lift[i]!) * (still.matches ? 1 : 1 - Math.exp(-dt * 9));
        if (Math.abs(goal - lift[i]!) > 0.01) settling = true;
        else lift[i] = goal;
      }
      floor.draw(T, travel, x, y, lift);
      if (!seen || (rate === 0 && !playing() && !settling)) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    const wake = () => {
      if (raf || !seen) return;
      last = performance.now() - 16;
      raf = requestAnimationFrame(frame);
    };

    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const r = host.getBoundingClientRect();
      const at = e.clientX - r.left;
      pointer = (e.target as Element).closest("a") ? null : { x: mirror ? r.width - at : at, y: e.clientY - r.top };
      if (!still.matches) {
        goalX = ((at / r.width) * 2 - 1) * (mirror ? -1 : 1);
        goalY = ((e.clientY - r.top) / r.height) * 2 - 1;
      }
      aim();
      wake();
    };
    const leave = () => {
      pointer = null;
      goalX = goalY = 0;
      aim();
      wake();
    };
    const click = (e: MouseEvent) => {
      if ((e as PointerEvent).pointerType !== "touch" && target !== null && !(e.target as Element).closest("a")) open.current(target);
    };
    const scroll = () => {
      if (!seen) return;
      scrolled();
      wake();
    };

    const size = new ResizeObserver(measure);
    size.observe(host);
    size.observe(gate);
    const view = new IntersectionObserver(([e]) => {
      seen = e!.isIntersecting;
      host.toggleAttribute("data-live", seen);
      if (!seen) leave();
      scroll();
    });
    view.observe(host);
    const off = onMotion(wake);
    const cool = warm(() => {
      measure();
      const sheet = document.createElement("canvas");
      const sketch = new Floor(sheet, marks, mirror);
      sketch.fit(box!);
      sketch.draw(0, 1, 0, 0, lift);
      sheet.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
      const glass = gate.cloneNode(false) as HTMLElement;
      glass.append(gate.querySelector(".arrival-sun")!.cloneNode(true));
      return [sheet, glass];
    });
    still.addEventListener("change", measure);
    window.addEventListener("scroll", scroll, { passive: true });
    host.addEventListener("pointermove", move, { passive: true });
    host.addEventListener("pointerleave", leave);
    host.addEventListener("click", click);
    return () => {
      cancelAnimationFrame(raf);
      size.disconnect();
      view.disconnect();
      off();
      cool();
      still.removeEventListener("change", measure);
      window.removeEventListener("scroll", scroll);
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", leave);
      host.removeEventListener("click", click);
    };
  }, [marks, lang]);

  return (
    <section ref={section} className="arrival on-dark bg-ink text-paper">
      <canvas ref={canvas} aria-hidden className="arrival-floor" />
      <div className="arrival-wall px-6 sm:px-10 xl:px-(--gutter)">
        <div className="arrival-copy">
          <h2 className="display text-[clamp(2.5rem,5.4vw,5rem)]">{t.landing.closingTitle}</h2>
          <p className="mt-5 max-w-md text-lg text-paper lg:text-fog">{t.landing.closingBody}</p>
          {/* A shortcut for the pointer. The link to all questions earlier on the page opens the same records for everyone. */}
          <p aria-hidden className="arrival-line text-fog">
            {near === null ? (
              t.landing.closingHint
            ) : (
              <>
                <span className="text-paper">{tx(QUESTIONS[near]!.question)}</span>
                <br />
                <span className={isFlagged(marks[near]!) ? "text-[#e3a23c]" : marks[near] === "full" ? "text-mint" : undefined}>{t.status[records[near]!.status]}</span>
              </>
            )}
          </p>
        </div>
        <Link ref={door} href={`/${lang}/demo`} className="arrival-door bg-paper text-ink">
          <span aria-hidden className="arrival-sun">
            <span /><span /><span />
          </span>
          <span className="arrival-name heading">{t.landing.closingCta}</span>
          <ArrowRight aria-hidden strokeWidth={1.25} className="arrival-arrow" />
        </Link>
      </div>
    </section>
  );
}
