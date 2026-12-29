import { QUESTIONS } from "@/domain/questions";
import type { ItemStatus } from "@/domain/status";

/**
 * The hall. Twenty glass slabs, one per question, each facing its own slit of light.
 * Light crosses a slab only where the record supports the answer. Seen from above, the
 * floor is a page: twenty lines in eight paragraphs, stopped in amber where work is open.
 *
 * WebGL and the server-rendered still both read from this file, so they show the same hall.
 * Units are metres, y is up. Everything is described for English; Arabic mirrors x.
 */
export type Vec3 = [number, number, number];
export type Mark = "full" | "fading" | "gap" | "open" | "closed";
export type SlabRecord = { status: ItemStatus; evidence: boolean; priority: number | null };

export const COUNT = QUESTIONS.length;
export const LAST_STAGE = 5;
export const SLAB = { t: 0.12, h: 4.2, d: 0.84, x: -0.5 };
export const WALL = { x: -10, thick: 1.6, h: 8 };
export const SLIT = { w: 0.3, long: 6.87, short: 5.6 };
/** Height lost per metre of travel: the sun is 24 degrees above the horizon. In 3D it sways around this. */
export const SLOPE = 0.445;
export const DOOR = { x0: -4.6, x1: 1.4, y0: 4.08, y1: 12.57, z: -38.6, wall: 16 };
export const PAGE = { x0: -11.6, x1: 8.45, z0: -26.95, z1: 1.4 };
export const TREAD = { x: -1.6, z: -28.2, rise: 0.34, run: 0.95 };

export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
export const ramp = (a: number, b: number, v: number) => ease(clamp01((v - a) / (b - a)));
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const spread = (n: number) => hash(n) * 2 - 1;

/** Question 1 is the furthest slab, so it becomes the top line of the page. */
export const SLAB_Z: number[] = (() => {
  const z = [0];
  for (let i = COUNT - 2; i >= 0; i--)
    z.unshift(z[0]! - (QUESTIONS[i]!.topic === QUESTIONS[i + 1]!.topic ? 1.05 : 1.85));
  return z;
})();
/** The last line of each paragraph is shorter, as it would be in writing. */
export const slitHeight = (i: number) => (i === COUNT - 1 || QUESTIONS[i + 1]!.topic !== QUESTIONS[i]!.topic ? SLIT.short : SLIT.long);
export const barEnd = (i: number) => WALL.x + slitHeight(i) / SLOPE;

/** Small stone lintels interrupt each slit. On the floor their shadows are the gaps between words. */
export const LINTELS: [number, number][][] = QUESTIONS.map((_, i) => {
  const n = 3 + Math.floor(hash(i + 90) * 3);
  const h = slitHeight(i);
  return Array.from({ length: n }, (_v, k) => {
    const y = h * ((k + 0.62 + 0.5 * spread(i * 7 + k * 3 + 1)) / (n + 0.25));
    return [y, y + 0.13 + 0.05 * hash(i * 5 + k)] as [number, number];
  });
});

export function markOf(status: ItemStatus): Mark {
  if (status === "supported") return "full";
  if (status === "awaiting-review") return "fading";
  if (status === "not-applicable") return "closed";
  return status === "gap" ? "gap" : "open";
}
export const isFlagged = (m: Mark) => m === "gap" || m === "open";

/** The steps to the door: open findings by priority, then question order. Slabs without a finding come last. */
export function treadOrder(records: SlabRecord[]) {
  return records
    .map((r, i) => ({ i, p: r.priority ?? 9, flagged: isFlagged(markOf(r.status)) }))
    .filter((x) => x.flagged)
    .sort((a, b) => a.p - b.p || a.i - b.i)
    .map((x) => x.i);
}

/* ---------------------------------------------------------------- camera */

type Key = { s: number; p: Vec3; yaw: number; pitch: number; fov: number; shift: [number, number] };
const DESKTOP: Key[] = [
  { s: 0, p: [-6.2, 1.5, 9], yaw: 0, pitch: 0, fov: 37.8, shift: [0.04, 0] },
  { s: 0.15, p: [-6.2, 1.5, 9], yaw: 0, pitch: 0, fov: 37.8, shift: [0.04, 0] },
  { s: 0.8, p: [-5.4, 1.7, 4.6], yaw: 0, pitch: 0, fov: 46.4, shift: [0.24, 0] },
  { s: 1.15, p: [-5.4, 1.7, 4], yaw: 0, pitch: 0, fov: 46.4, shift: [0.24, 0] },
  { s: 1.42, p: [1.5, 3.4, 3.5], yaw: 10.5, pitch: -3.8, fov: 46.4, shift: [0.3, 0] },
  { s: 1.8, p: [7.2, 1.5, -9.9], yaw: 49.8, pitch: 4.5, fov: 46.4, shift: [0.4, 0] },
  { s: 2.12, p: [7.2, 1.5, -10.5], yaw: 49.8, pitch: 4.5, fov: 46.4, shift: [0.4, 0] },
  { s: 2.36, p: [5, 22, -10], yaw: 40, pitch: -70, fov: 34, shift: [0.36, 0] },
  { s: 2.66, p: [-1.6, 101, -12.8], yaw: 0, pitch: -90, fov: 18, shift: [0.36, 0] },
  { s: 3.18, p: [-1.6, 101, -12.8], yaw: 0, pitch: -90, fov: 18, shift: [0.36, 0] },
  { s: 3.5, p: [-1.6, 28, -4], yaw: 0, pitch: -61.8, fov: 30, shift: [0.34, -0.18] },
  { s: 3.82, p: [-1.6, 2.6, -16.6], yaw: 0, pitch: 0, fov: 37.8, shift: [0.32, -0.36] },
  { s: 4.25, p: [-1.6, 2.6, -17], yaw: 0, pitch: 0, fov: 37.8, shift: [0.32, -0.36] },
  { s: 4.6, p: [-1.6, 4.4, -28], yaw: 0, pitch: 0, fov: 37.8, shift: [0.2, -0.2] },
  { s: 5, p: [-1.6, 8.3, -37.4], yaw: 0, pitch: 0, fov: 37.8, shift: [0, 0] },
];
/** On phones the hall sits above the copy instead of beside it. */
const PHONE: Key[] = DESKTOP.map((k) => {
  const shift = (x: number, y = 0): [number, number] => [x, y];
  if (k.s <= 0.15) return { ...k, fov: 44, shift: shift(-0.25) };
  if (k.s <= 2.12) return { ...k, fov: 54, shift: shift(0) };
  if (k.s <= 3.18) return { ...k, fov: k.s < 2.5 ? 36 : 18.6, shift: shift(0) };
  if (k.s <= 3.5) return { ...k, fov: 34, shift: shift(0, -0.14) };
  if (k.s <= 4.25) return { ...k, fov: 46, shift: shift(0, -0.3) };
  return { ...k, fov: 44, shift: shift(0, k.s < 5 ? -0.15 : 0) };
});

/** Monotone cubic through the keys: no overshoot, and a true standstill wherever two keys match. */
function track(keys: Key[], pick: (k: Key) => number) {
  const x = keys.map((k) => k.s);
  const y = keys.map(pick);
  const d = x.slice(1).map((v, i) => (y[i + 1]! - y[i]!) / (v - x[i]!));
  const m = x.map((_, i) => {
    if (i === 0 || i === x.length - 1) return 0;
    const [a, b] = [d[i - 1]!, d[i]!];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return (s: number) => {
    if (s <= x[0]!) return y[0]!;
    let i = 0;
    while (i < x.length - 2 && s > x[i + 1]!) i++;
    const h = x[i + 1]! - x[i]!;
    const t = clamp01((s - x[i]!) / h);
    const [t2, t3] = [t * t, t * t * t];
    return (2 * t3 - 3 * t2 + 1) * y[i]! + (t3 - 2 * t2 + t) * h * m[i]! + (3 * t2 - 2 * t3) * y[i + 1]! + (t3 - t2) * h * m[i + 1]!;
  };
}
const rig = (keys: Key[]) => {
  const x = track(keys, (k) => k.p[0]);
  const y = track(keys, (k) => Math.log(k.p[1]));
  const z = track(keys, (k) => k.p[2]);
  const yaw = track(keys, (k) => k.yaw);
  const pitch = track(keys, (k) => k.pitch);
  const fov = track(keys, (k) => k.fov);
  const sx = track(keys, (k) => k.shift[0]);
  const sy = track(keys, (k) => k.shift[1]);
  return (s: number, dir: 1 | -1) => ({
    p: [x(s) * dir, Math.exp(y(s)), z(s)] as Vec3,
    yaw: (yaw(s) * dir * Math.PI) / 180,
    pitch: (pitch(s) * Math.PI) / 180,
    fov: fov(s),
    shift: [sx(s) * dir, sy(s)] as [number, number],
  });
};
export const cameraAt = { desktop: rig(DESKTOP), phone: rig(PHONE) };

/* ----------------------------------------------------------------- slabs */

export type Pose = { p: Vec3; r: Vec3; sy: number };

export function buildPoses(records: SlabRecord[], dir: 1 | -1) {
  const order = treadOrder(records);
  const aside = records.map((_, i) => i).filter((i) => !order.includes(i));
  const scattered: Pose[] = records.map((_, i) => {
    // Placed by where they appear on screen, then pushed back into the hall.
    const near = i === 13 ? 5.6 : i === 6 ? 6.8 : 0;
    // Two slabs stand further back than chance put them, so that nothing floats through anything else.
    const depth = near || 8 + 21 * hash(i + 71) + (i === 18 ? 1 : i === 17 ? 1.5 : 0);
    const nx = near ? 0.62 + 0.2 * (i === 13 ? 1 : -0.4) : -0.02 + 0.97 * ((i * 0.618 + 0.13) % 1);
    const ny = near ? (i === 13 ? -0.35 : 0.5) : -0.5 + 1.3 * hash(i + 47);
    const k = depth * Math.tan((46.4 * Math.PI) / 360);
    return {
      // Nothing sinks into the floor.
      p: [(-5.4 + (nx - 0.3) * k * 1.6) * dir, Math.max(2.35, 1.7 + ny * k), 4 - depth],
      r: [0.32 * spread(i + 5), (0.35 + 0.55 * spread(i + 9)) * dir, 0.42 * spread(i + 13)],
      sy: 1,
    };
  });
  const at = (i: number): Pose[] => {
    const z = SLAB_Z[i]!;
    const n = order.indexOf(i);
    return [
      { p: [SLAB.x * dir, SLAB.h / 2, z], r: [0, 0.84 * dir, 0], sy: 1 },
      scattered[i]!,
      { p: [SLAB.x * dir, SLAB.h / 2, z], r: [0, 0, 0], sy: 1 },
      { p: [SLAB.x * dir, (SLAB.h / 2) * 0.57, z], r: [0, 0, 0], sy: 0.57 },
      n >= 0
        ? { p: [TREAD.x * dir, TREAD.rise * (n + 1) - SLAB.t / 2, TREAD.z - TREAD.run * n], r: [0, 0, (Math.PI / 2) * dir], sy: 1 }
        : { p: [7.5 * dir, SLAB.h / 2, -29 - aside.indexOf(i)], r: [0, 0, 0], sy: 1 },
    ];
  };
  return { poses: records.map((_, i) => at(i)), order };
}

/** Each pose change has its own window, so slabs travel while the camera does and rest while people read. */
const MOVES: [number, number][] = [[0.22, 0.72], [1.12, 1.5], [2.3, 2.6], [3.24, 3.6]];
export function poseAt(poses: Pose[], stage: number, i: number): Pose {
  let k = 0;
  while (k < MOVES.length - 1 && stage > MOVES[k + 1]![0] + i * 0.012) k++;
  const [a, b] = MOVES[k]!;
  const t = ramp(a + i * 0.012, b + i * 0.012, stage);
  const [f, g] = [poses[k]!, poses[k + 1]!];
  const lift = Math.sin(Math.PI * t) * (k === 3 ? 1.6 : 0.5);
  return {
    p: [mix(f.p[0], g.p[0], t), mix(f.p[1], g.p[1], t) + lift, mix(f.p[2], g.p[2], t)],
    r: [mix(f.r[0], g.r[0], t), mix(f.r[1], g.r[1], t), mix(f.r[2], g.r[2], t)],
    sy: mix(f.sy, g.sy, t),
  };
}

/* ----------------------------------------------------------------- light */

const steps = (points: [number, number][]) => (s: number) => {
  let i = 0;
  while (i < points.length - 2 && s > points[i + 1]![0]) i++;
  const [a, b] = [points[i]!, points[i + 1]!];
  return mix(a[1], b[1], ramp(a[0], b[0], s));
};
export const light = {
  bar: steps([[0.15, 0.85], [0.45, 0.02], [1.45, 0.02], [1.75, 1.35], [2.2, 1.35], [2.7, 0.95], [3.2, 0.95], [3.7, 0.06], [5, 0.04]]),
  air: steps([[0.15, 0.09], [0.4, 0], [1.45, 0], [1.8, 0.2], [2.15, 0.2], [2.45, 0], [5, 0]]),
  door: steps([[0.15, 1.2], [0.6, 1.05], [1.5, 0.8], [3.3, 0.8], [3.8, 1.2], [5, 1.05]]),
  /** How much the sun sways on its own, and how much of it is in the visitor's hand. */
  swing: steps([[0.15, 1], [0.5, 0.3], [1.45, 0.3], [1.9, 1], [2.2, 1], [2.6, 0.3], [3.2, 0.3], [3.6, 0]]),
  hand: steps([[0.15, 1], [0.4, 0], [1.5, 0], [1.9, 1], [2.2, 1], [2.5, 0], [5, 0]]),
  /** Where the sun is shut out the visitor carries a lamp instead. Never both. */
  lamp: steps([[0.3, 0], [0.6, 1], [1.25, 1], [1.5, 0], [2.7, 0], [2.85, 0.8], [3.15, 0.8], [3.3, 0], [3.7, 0], [3.85, 1], [4.35, 1], [4.6, 0]]),
  amber: steps([[2.62, 0], [2.95, 1], [3.3, 1], [5, 0.9]]),
};
/** How far slit i is open. They close front to back, and open again in question order. */
export const slitOpen = (s: number, i: number) =>
  s < 1.2 ? 1 - ramp(0.15 + ((COUNT - i) / COUNT) * 0.2, 0.3 + ((COUNT - i) / COUNT) * 0.25, s) : ramp(1.42 + i * 0.014, 1.56 + i * 0.014, s);
export const amberOn = (s: number, i: number) => ramp(2.62 + i * 0.012, 2.72 + i * 0.012, s);
