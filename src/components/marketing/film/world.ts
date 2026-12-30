import { QUESTIONS } from "@/domain/questions";
import type { ItemStatus } from "@/domain/status";

/**
 * The hall. Twenty glass slabs, one per question, each facing its own slit of light.
 * Light crosses a slab only where the record supports the answer. Seen from above, the
 * floor is a page: twenty lines in eight paragraphs, stopped in amber where work is open.
 *
 * The live scene and the stills are both drawn from this file, so they show the same hall.
 * Units are metres, y is up. Everything is described for English; Arabic mirrors x.
 */
export type Vec3 = [number, number, number];
export type Mark = "full" | "fading" | "gap" | "open" | "closed";
export type SlabRecord = { status: ItemStatus; evidence: boolean; priority: number | null };

export const COUNT = QUESTIONS.length;
/** The question the visitor can change. */
export const CASE = QUESTIONS.findIndex((q) => q.id === "RGT-01");
/** Where the story rests. Between two poses the stage is a fraction. */
export const POSE = { hall: 0, question: 1, twenty: 2, steps: 3, door: 4 } as const;
export type Layout = "wide" | "mid" | "tall";
/** What a question shows while the visitor tries out answers: how its light ends, and whether a document hangs on the glass. */
export type Trial = { mark: Mark; evidence: boolean };

/** Picture on top, copy below. Everything else puts the copy beside the picture. story.css repeats both queries. */
export const TALL = "(max-width: 1023px), (max-aspect-ratio: 3/2)";
/** Stacked, but with room for a larger page when the hall is seen from above. */
export const BROAD = "(min-width: 768px)";
/** Nothing is pinned: each part of the story is normal content with its own still. */
export const FLOW = "(prefers-reduced-motion: reduce), (max-height: 599px)";

/** The scene time every still is drawn at. No cloud is passing then, so the live scene can take over unseen. */
export const STILL_TIME = 17.5;
/** The widest window a still can fill at the scale of the live picture. */
export const STILL_ASPECT = 2560 / 1080;
/** "bare" is the question without a document. Its light can never pass, so there is no full one. */
export const STILL_NAMES = [
  "hall", "question-gap", "question-open", "question-fading", "question-full",
  "question-gap-bare", "question-open-bare", "question-fading-bare", "twenty", "steps", "door",
] as const;
export type StillName = (typeof STILL_NAMES)[number];
export function stillFor(pose: number, { mark, evidence }: Trial): StillName {
  if (pose === POSE.question) {
    if (mark === "full") return "question-full";
    const light = mark === "closed" ? "open" : mark;
    return evidence ? `question-${light}` : `question-${light}-bare`;
  }
  return pose === POSE.hall ? "hall" : pose === POSE.twenty ? "twenty" : pose === POSE.steps ? "steps" : "door";
}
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
/** The camera stands still for a moment on either side of a pose. */
const rest = (s: number, key: Omit<Key, "s">): Key[] => [{ s: s - 0.06, ...key }, { s: s + 0.06, ...key }];
const WIDE: Key[] = [
  ...rest(POSE.hall, { p: [-8.6, 1.5, 9], yaw: -10, pitch: 0, fov: 37, shift: [0.36, -0.1] }),
  { s: 0.5, p: [1.8, 2.6, 4.2], yaw: 14, pitch: -2, fov: 42, shift: [0.36, -0.08] },
  ...rest(POSE.question, { p: [4.6, 1.9, -7.4], yaw: 56, pitch: 0, fov: 42, shift: [0.44, -0.08] }),
  { s: 1.45, p: [5, 22, -10], yaw: 40, pitch: -70, fov: 34, shift: [0.36, 0] },
  ...rest(POSE.twenty, { p: [-1.6, 101, -12.8], yaw: 0, pitch: -90, fov: 19.5, shift: [0.36, 0] }),
  { s: 2.5, p: [-1.6, 28, -4], yaw: 0, pitch: -61.8, fov: 30, shift: [0.34, -0.18] },
  ...rest(POSE.steps, { p: [-1.6, 2.6, -16.8], yaw: 0, pitch: 0, fov: 37.8, shift: [0.32, -0.36] }),
  ...rest(POSE.door, { p: [-1.6, 3.6, -23], yaw: 0, pitch: 0, fov: 37.8, shift: [0.3, -0.3] }),
];
/** The copy covers the lower half, so every subject is lifted into the upper two fifths. */
const TALL_KEYS: Key[] = [
  ...rest(POSE.hall, { p: [-6.2, 1.5, 11.2], yaw: -4, pitch: 0, fov: 62, shift: [0, 0.41] }),
  { s: 0.5, p: [2.6, 2.8, 3.4], yaw: 20, pitch: 0, fov: 60, shift: [0.05, 0.48] },
  ...rest(POSE.question, { p: [8.7, 3, -6.7], yaw: 66, pitch: 0, fov: 66, shift: [0.1, 0.66] }),
  { s: 1.45, p: [5, 24, -9], yaw: 40, pitch: -70, fov: 54, shift: [0, 0.5] },
  ...rest(POSE.twenty, { p: [-1.6, 101, -12.8], yaw: 0, pitch: -90, fov: 47, shift: [0, 0.53] }),
  { s: 2.5, p: [-1.6, 28, -1], yaw: 0, pitch: -61.8, fov: 56, shift: [0, 0.42] },
  ...rest(POSE.steps, { p: [-1.6, 2.6, -8], yaw: 0, pitch: 0, fov: 66, shift: [0, 0.37] }),
  ...rest(POSE.door, { p: [-1.6, 3.6, -12], yaw: 0, pitch: 0, fov: 62, shift: [0, 0.36] }),
];
/** The same way through the hall. Only the page from above is drawn larger, or it would be a stamp on a wide window. */
const MID: Key[] = TALL_KEYS.map((k) => (Math.abs(k.s - POSE.twenty) < 0.1 ? { ...k, fov: 36, shift: [0, 0.43] } : k));
const KEYS: Record<Layout, Key[]> = { wide: WIDE, mid: MID, tall: TALL_KEYS };
/** How far the lens is shifted at a pose, in half pictures. The stills are placed with the same number. */
export const shiftOf = (layout: Layout, pose: number): [number, number] => KEYS[layout].findLast((k) => k.s < pose + 0.1)!.shift;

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
export const cameraAt = { wide: rig(WIDE), mid: rig(MID), tall: rig(TALL_KEYS) };

/* ----------------------------------------------------------------- slabs */

export type Pose = { p: Vec3; r: Vec3; sy: number };

/** Four stances for each slab: each at its own angle in the hall, standing in line, cut low for the view from above, and at the end a step or set aside. */
export function buildPoses(records: SlabRecord[], dir: 1 | -1) {
  const order = treadOrder(records);
  const aside = records.map((_, i) => i).filter((i) => !order.includes(i));
  const at = (i: number): Pose[] => {
    const z = SLAB_Z[i]!;
    const n = order.indexOf(i);
    return [
      { p: [SLAB.x * dir, SLAB.h / 2, z], r: [0, (0.84 + 0.36 * spread(i + 9)) * dir, 0], sy: 1 },
      { p: [SLAB.x * dir, SLAB.h / 2, z], r: [0, 0, 0], sy: 1 },
      { p: [SLAB.x * dir, (SLAB.h / 2) * 0.57, z], r: [0, 0, 0], sy: 0.57 },
      n >= 0
        ? { p: [TREAD.x * dir, TREAD.rise * (n + 1) - SLAB.t / 2, TREAD.z - TREAD.run * n], r: [0, 0, (Math.PI / 2) * dir], sy: 1 }
        : { p: [7.5 * dir, SLAB.h / 2, -29 - aside.indexOf(i)], r: [0, 0, 0], sy: 1 },
    ];
  };
  return { poses: records.map((_, i) => at(i)), order };
}

/** Each change of stance has its own window, so slabs travel while the camera does and rest while people read. */
const MOVES = [
  { from: 0.2, to: 0.72, lag: 0.008, lift: 0 },
  { from: 1.28, to: 1.61, lag: 0.0133, lift: 0.5 },
  { from: 2.28, to: 2.62, lag: 0.016, lift: 1.6 },
];
/** The slabs in front of the question sink into the floor, so nothing stands between it and the camera. */
const sunk = (s: number, i: number) => (i > CASE ? 4.4 * ramp(0.3, 0.72, s) * (1 - ramp(1.12, 1.5, s)) : 0);
export function poseAt(poses: Pose[], stage: number, i: number): Pose {
  let k = 0;
  while (k < MOVES.length - 1 && stage > MOVES[k + 1]!.from + i * MOVES[k + 1]!.lag) k++;
  const { from, to, lag, lift } = MOVES[k]!;
  const t = ramp(from + i * lag, to + i * lag, stage);
  const [f, g] = [poses[k]!, poses[k + 1]!];
  return {
    p: [mix(f.p[0], g.p[0], t), mix(f.p[1], g.p[1], t) + Math.sin(Math.PI * t) * lift - sunk(stage, i), mix(f.p[2], g.p[2], t)],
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
  bar: steps([[0.2, 0.85], [0.8, 1.35], [1.17, 1.35], [1.72, 0.95], [2.24, 0.95], [2.71, 0.06], [4, 0.05]]),
  air: steps([[0.2, 0.09], [0.8, 0.2], [1.11, 0.2], [1.44, 0], [4, 0]]),
  door: steps([[0.2, 1.2], [0.8, 0.8], [2.33, 0.8], [2.81, 1.2], [4, 1.15]]),
  /** How much the sun sways on its own, and how much of it is in the visitor's hand. */
  swing: steps([[0, 1], [1.17, 1], [1.61, 0.3], [2.24, 0.3], [2.62, 0]]),
  hand: steps([[0.1, 1], [0.4, 0], [4, 0]]),
  /** How far the camera leans after the pointer. Only in the hall and at the door. */
  lean: steps([[0.1, 1], [0.4, 0], [3.5, 0], [3.9, 1]]),
  /** One question at a time: how far everything else has stepped back. */
  solo: steps([[0.4, 0], [0.85, 1], [1.12, 1], [1.5, 0], [4, 0]]),
};
/** How far slit i is open. While one question is shown, the others all but close. */
export const slitOpen = (s: number, i: number) => (i === CASE ? 1 : mix(1, 0.02, light.solo(s)));
/** From above the amber comes on in question order. The question in the light has shown its own by then. */
export const amberOn = (s: number, i: number) => (i === CASE ? ramp(0.84, 0.98, s) : ramp(1.63 + i * 0.0133, 1.74 + i * 0.0133, s));
/** How far the linked document of slab i has settled on the glass. */
export const leafOn = (s: number, i: number) => (i <= CASE ? ramp(0.45, 0.85, s) : 0);
export const leafGone = (s: number) => ramp(1.28, 1.44, s);
