/** Small numeric kit for the storm. Everything writes into arrays it is given, because it runs for every sheet in every frame. */
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Smooth step from 0 at a to 1 at b. */
export const sm = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const fract = (v: number) => v - Math.floor(v);

/** Repeatable random numbers, so the picture is the same on every visit. */
export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Quat = [number, number, number, number];

/** Turn from yaw, pitch and roll, in that order (three.js calls it YXZ). */
export function turn(out: Quat, x: number, y: number, z: number) {
  const a = Math.cos(x / 2), b = Math.sin(x / 2), c = Math.cos(y / 2), d = Math.sin(y / 2), e = Math.cos(z / 2), f = Math.sin(z / 2);
  out[0] = b * c * e + a * d * f;
  out[1] = a * d * e - b * c * f;
  out[2] = a * c * f - b * d * e;
  out[3] = a * c * e + b * d * f;
}

/** out = a turned towards b. out may be a. */
export function blend(out: Quat, a: Quat, b: Quat, t: number) {
  const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -t : t, u = 1 - t;
  const x = a[0] * u + b[0] * s, y = a[1] * u + b[1] * s, z = a[2] * u + b[2] * s, w = a[3] * u + b[3] * s;
  const l = Math.sqrt(x * x + y * y + z * z + w * w) || 1;
  out[0] = x / l;
  out[1] = y / l;
  out[2] = z / l;
  out[3] = w / l;
}

/** Monotone cubic through rows of numbers. The first column is the position. It never overshoots, and rests where two rows match. */
export function track(rows: number[][]) {
  const slope = rows.map((row, i) => {
    const a = rows[Math.max(0, i - 1)]!, b = rows[Math.min(rows.length - 1, i + 1)]!;
    return row.map((v, j) => {
      const l = (v - a[j]!) / (row[0]! - a[0]! || 1), r = (b[j]! - v) / (b[0]! - row[0]! || 1);
      return l * r <= 0 ? 0 : (2 * l * r) / (l + r);
    });
  });
  return (s: number, out: number[]) => {
    let i = 0;
    while (i < rows.length - 2 && rows[i + 1]![0]! < s) i++;
    const a = rows[i]!, b = rows[i + 1]!, h = b[0]! - a[0]!, t = clamp((s - a[0]!) / h), t2 = t * t, t3 = t2 * t;
    for (let j = 0; j < a.length; j++)
      out[j] = (2 * t3 - 3 * t2 + 1) * a[j]! + (t3 - 2 * t2 + t) * h * slope[i]![j]! + (3 * t2 - 2 * t3) * b[j]! + (t3 - t2) * h * slope[i + 1]![j]!;
    return out;
  };
}
