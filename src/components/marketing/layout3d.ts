import { QUESTIONS, TOPICS } from "@/domain/questions";

/**
 * Positions of the 20 question sheets for each part of the story.
 * WebGL and the static SVG both read from here, so the fallback tells the same story.
 */
export type Vec3 = [number, number, number];
export type Pose = {
  p: Vec3;
  r: Vec3;
  scale: number;
  alpha: number;
  amber: number;
  /** End of this sheet's connector, and how visible the connector is. */
  to: Vec3;
  link: number;
};
export type Layout = { poses: Pose[][]; nodes: { p: Vec3; alpha: number }[][] };

export const STAGES = 5;
export const SHEET = { w: 1, h: 1.32 };
export const CAMERA = { z: 12, fov: 34 };
export const VIEW_HEIGHT = 2 * CAMERA.z * Math.tan((CAMERA.fov * Math.PI) / 360);

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const spread = (n: number) => hash(n) * 2 - 1;

export function buildLayout(flags: boolean[], dir: 1 | -1): Layout {
  const topicOf = QUESTIONS.map((q) => TOPICS.findIndex((t) => t.id === q.topic));
  const withinTopic = QUESTIONS.map((q, i) => QUESTIONS.slice(0, i).filter((x) => x.topic === q.topic).length);
  const nodeY = (k: number) => 2.55 - k * (5.1 / (TOPICS.length - 1));
  const node = (k: number): Vec3 => [0, nodeY(k), 0];

  const flagged = flags.flatMap((f, i) => (f ? [i] : []));
  const calm = flags.flatMap((f, i) => (f ? [] : [i]));
  const step = (n: number): Vec3 => {
    const u = flagged.length > 1 ? n / (flagged.length - 1) : 0;
    return [(-2.75 + u * 5.5) * dir, -1.75 + u * 3.5, 1.1 - u * 1.6];
  };

  const at = (stage: number, i: number): Pose => {
    const k = topicOf[i]!;
    const j = withinTopic[i]!;
    const flag = flags[i]!;
    const side = (k + j) % 2 === 0 ? 1 : -1;
    if (stage === 0) {
      const a = i * 2.39996 + 0.5;
      const radius = 1.75 + 0.55 * hash(i + 3);
      return {
        p: [Math.cos(a) * radius * dir, 2.45 - i * 0.258, Math.sin(a) * radius],
        r: [0.04 * spread(i), (Math.PI / 2 - a) * dir, 0],
        scale: 0.92, alpha: 1, amber: 0, to: node(k), link: 0.75,
      };
    }
    if (stage === 1)
      return {
        p: [spread(i + 20) * 3.3, spread(i + 47) * 2.75, spread(i + 71) * 2.6],
        r: [spread(i + 5) * 0.75, spread(i + 9) * 1.0, spread(i + 13) * 0.6],
        scale: 0.78, alpha: 0.85, amber: 0, to: node(k), link: 0,
      };
    if (stage === 2 || stage === 3) {
      const out = stage === 3 && flag;
      const x = 1.15 + Math.floor(j / 2) * 0.95 + (k % 2) * 0.5 + (out ? 0.28 : 0);
      return {
        p: [side * x * dir, nodeY(k) + (j > 1 ? 0.12 : 0), out ? 1.25 : 0.1],
        r: [0, -side * dir * (out ? 0.12 : 0.42), 0],
        scale: out ? 0.6 : 0.54, alpha: stage === 3 && !flag ? 0.4 : 1, amber: out ? 1 : 0,
        to: node(k), link: stage === 3 && !flag ? 0.3 : 1,
      };
    }
    if (flag) {
      const n = flagged.indexOf(i);
      return {
        p: step(n), r: [0, -0.62 * dir, 0], scale: 0.95, alpha: 1,
        amber: 1 - n / Math.max(1, flagged.length - 1),
        to: step(Math.min(n + 1, flagged.length - 1)), link: 1,
      };
    }
    const n = calm.indexOf(i);
    return {
      p: [(1.9 + n * 0.07) * dir, -2.05 + n * 0.05, -1.6 - n * 0.16], r: [0, -0.62 * dir, 0],
      scale: 0.7, alpha: 0.4, amber: 0, to: [(1.9 + n * 0.07) * dir, -2.05 + n * 0.05, -1.6 - n * 0.16], link: 0,
    };
  };

  return {
    poses: Array.from({ length: STAGES }, (_, s) => QUESTIONS.map((_q, i) => at(s, i))),
    nodes: Array.from({ length: STAGES }, (_, s) =>
      TOPICS.map((_t, k) => ({ p: node(k), alpha: s === 1 ? 0.45 : s === 4 ? 0 : 1 })),
    ),
  };
}

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Position between two stages for one sheet. Sheets leave one after another, and poses hold while copy is centred. */
export function blend(stage: number, i: number) {
  const s = Math.min(STAGES - 1, Math.max(0, stage));
  const from = Math.min(STAGES - 2, Math.floor(s));
  const delay = (i / QUESTIONS.length) * 0.22;
  return { from, t: smooth(clamp01((s - from - 0.18 - delay) / 0.42)) };
}
