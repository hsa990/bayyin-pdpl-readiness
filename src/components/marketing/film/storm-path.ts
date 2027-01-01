import { clamp, lerp, track } from "./storm-math";

/** Progress is counted in screens scrolled from the top of the story. */
export const LENGTH = 11.8;
/** Where each beat is best seen. Posters are drawn here, and links into the story lead here. */
export const BEATS = { hero: 0, word: 1.55, claim: 2.95, gap: 3.95, record: 5.15, snap: 6.5, above: 7.4, within: 8.65, plan: 10.1, end: LENGTH } as const;
export type Beat = keyof typeof BEATS;
/** When the words of each beat come and go: starts to appear, is there, starts to leave, is gone. */
export const WORDS: Record<Exclude<Beat, "snap">, readonly [number, number, number, number]> = {
  hero: [-2, -1, 0.22, 0.5],
  word: [1.02, 1.24, 1.84, 2.0],
  claim: [2.5, 2.72, 3.2, 3.38],
  gap: [3.52, 3.74, 4.34, 4.52],
  record: [4.72, 4.92, 5.66, 5.82],
  above: [6.98, 7.2, 7.72, 7.88],
  within: [8.28, 8.48, 8.86, 9.0],
  plan: [9.62, 9.84, 10.56, 10.74],
  end: [11.34, 11.56, 99, 100],
};

/** wide: words beside the picture. mid: squarer windows. tall: phones and upright tablets, words below the picture. */
export type Shape = "wide" | "mid" | "tall";
export const shapeOf = (width: number, height: number): Shape => (width < height ? "tall" : width < 1.5 * height ? "mid" : "wide");

/**
 * The server sends the first picture in these window shapes, and a window shows the middle of the nearest one.
 * css is the width that a typical window of this shape has, for everything that is measured in pixels.
 * The live scene opens in exactly that frame and grows into the window's own as the camera leaves.
 */
export const FRAMES = [
  { name: "phone", width: 600, height: 1266, css: 390, media: "(max-aspect-ratio: 3/5)" },
  { name: "pad", width: 900, height: 1200, css: 768, media: "(max-aspect-ratio: 999/1000)" },
  { name: "mid", width: 1280, height: 960, css: 1024, media: "(max-aspect-ratio: 1499/1000)" },
  { name: "desk", width: 1600, height: 1000, css: 1440, media: "(max-aspect-ratio: 37/20)" },
  { name: "wide", width: 1920, height: 937, css: 1920, media: "all" },
] as const;
export type FrameName = (typeof FRAMES)[number]["name"];

/** The eye the word is made for. */
export const EYE = { position: [-2.5, 13.2, 25] as const, target: [-2.5, 13.8, -10] as const, near: 7, far: 31 };
/** Behind this page lies the bright end of the story. */
export const DOOR = { y: 26, z: -64, size: 13.4 };

export type Above = { tan: number; x: number; y: number };
export const ABOVE = { position: [0, 101, 12] as const, target: [0, 0, 0] as const };

/** Columns of a camera row. */
export const C = { px: 1, py: 2, pz: 3, tx: 4, ty: 5, tz: 6, tan: 7, focus: 8, sx: 9, sy: 10, roll: 11, lean: 12 } as const;

const tanOf = (degrees: number) => Math.tan((degrees * Math.PI) / 360);
export function cameraTrack(shape: Shape, aspect: number, eyeTan: number, above: Above, first = aspect) {
  const tall = shape === "tall";
  // A narrower window sees as much from side to side by opening the lens a little.
  const open = (a: number) => (tall ? 1.3 : lerp(1, 1.9 / Math.min(a, 1.9), 0.55));
  const k = (s: number, p: readonly number[], t: readonly number[], fov: number, focus: number, sx = 0, sy = 0, roll = 0, lean = 1) => [s, ...p, ...t, tanOf(fov) * open(s < 0.5 ? first : aspect), focus, sx, sy, roll, lean];
  const eye = (s: number, lens: number) => [s, ...EYE.position, ...EYE.target, eyeTan * lens, 16, 0, 0, 0, 0.14];
  const top = (s: number, zoom: number) => [s, ...ABOVE.position, ...ABOVE.target, above.tan * zoom, 90, above.x, above.y, 0, 2.2];
  const planX = tall ? 0 : 0.36, planY = tall ? 0.46 : -0.04, back = tall ? 8.5 : 0, lift = tall ? 1 : 0, lens = tall ? 52 : 46;
  return track([
    tall ? k(0, [4, 9, 31], [0, 15, -8], 48, 20, 0, 0.42) : k(0, [5, 8.5, 31], [0, 14.5, -8], 46, 20),
    tall ? k(0.3, [4.4, 9, 29], [0, 15, -8], 48, 20, 0, 0.42) : k(0.3, [6, 8.4, 28.6], [0, 14.3, -8], 46, 20),
    k(0.78, [9.5, 9.5, 21], [-4, 13.4, 2], 50, 14, 0, 0, 0.13),
    eye(1.22, 1), eye(1.86, 0.955),
    k(2.14, [-4.5, 14, 13], [-7, 14.6, -16], 52, 10, 0, 0, -0.1),
    k(2.66, [-13.5, 14, -1], [-12, 15, -34], 44, 8, 0, 0, 0, 0.7), k(3.25, [-13.2, 14.3, -2], [-11.4, 15.2, -34], 43, 8, 0, 0, 0, 0.7),
    k(4.3, [-12.5, 14.9, -3.6], [-9.4, 15.5, -36], 42, 8, 0, 0, 0, 0.7), k(5.7, [-11.6, 15.3, -5], [-7, 15.8, -36], 42, 8, 0, 0, 0, 0.7),
    k(6.14, [8, 25, 40], [0, 12, 0], 46, 50, 0, 0, -0.06), k(6.55, [15, 33, 51], [0, 7.5, 0], 41, 60), 
    top(7.1, 1.03), top(7.8, 1),
    k(8.14, [-5, 34, 16], [2, 10, -12], 50, 30, 0, -0.1),
    k(8.42, [-4, 3.4, 12.5], [7, 3.4, -18], tall ? 66 : 56, 22, 0, -0.3), k(8.95, [3.5, 3.4, 12.5], [-3, 3.4, -20], tall ? 66 : 56, 22, 0, -0.3),
    k(9.62, [1.2, 7 + lift, 13.5 + back], [0, 7 + lift, -26], lens, 34, planX, planY), k(10.6, [0.3, 7.7 + lift, 10.5 + back], [0, 7.7 + lift, -40], lens, 34, planX, planY),
    k(11.0, [0, 21, -26], [0, 25, DOOR.z], 44, 30), k(11.28, [0, DOOR.y, DOOR.z + 8], [0, DOOR.y, DOOR.z - 10], 43, 14, 0, tall ? 0.06 : -0.1), k(11.52, [0, DOOR.y, DOOR.z - 5], [0, DOOR.y, DOOR.z - 25], 44, 20, 0, tall ? -0.2 : -0.14), k(LENGTH, [0, DOOR.y, DOOR.z - 7.5], [0, DOOR.y, DOOR.z - 27], 44, 20, 0, tall ? -0.2 : -0.16),
  ]);
}

/* -------------------------------------------------------------- places on the screen */

export type Place = { /** Centre, in half screens from the middle. */ x: number; y: number; /** Height, as a share of the window's. */ h: number };
/** Half the width of a page in half screens. */
export const halfWidth = (h: number, aspect: number) => (h * 0.70711) / aspect;
/** The three pages of the example at their three resting places. The page that wires the scene puts its words around these. */
export function pagePlaces(shape: Shape, aspect: number) {
  if (shape === "tall") {
    const pair = Math.min(0.44, (0.455 * aspect) / 0.70711), three = Math.min(0.3, (0.302 * aspect) / 0.70711), x2 = Math.max(halfWidth(pair, aspect) + 0.03, 0.4), x3 = halfWidth(three, aspect) * 2.1;
    const alone = Math.min(0.56, (0.86 * aspect) / 0.70711);
    // The title stands above the three pages, and under the header.
    const y3 = 1 - 2 * Math.max(0.25, 0.165 + three / 2);
    return { alone: { x: 0, y: 0.24, h: alone }, pair: [{ x: -x2, y: 0.3, h: pair }, { x: x2, y: 0.3, h: pair }], three: [{ x: -x3, y: y3, h: three }, { x: 0, y: y3, h: three }, { x: x3, y: y3, h: three }] };
  }
  const mid = shape === "mid", room = clamp(aspect / 1.85, 0.6, 1);
  // In a wide window a third stays free between the two pages, for the words.
  const alone = mid ? 0.78 : 0.87 * room, pair = mid ? 0.6 : Math.min(0.84, 0.395 * aspect), three = mid ? 0.46 : 0.5;
  const x1 = 1 - 0.14 - halfWidth(alone, aspect), x2 = mid ? halfWidth(pair, aspect) + 0.04 : 1 - 0.07 - halfWidth(pair, aspect), x3 = halfWidth(three, aspect) * 2.14;
  return {
    alone: { x: -x1, y: -0.05, h: alone },
    pair: [{ x: -x2, y: mid ? 0.24 : -0.04, h: pair }, { x: x2, y: mid ? 0.24 : -0.04, h: pair }],
    three: [{ x: -x3, y: 0.13, h: three }, { x: 0, y: 0.13, h: three }, { x: x3, y: 0.13, h: three }],
  };
}

/** Where the word stands: x and y are its centre and w, h the largest half size it may take. */
export const wordRoom = (shape: Shape) =>
  shape === "tall" ? { x: 0, y: 0.2, w: 0.97, h: 0.5 } : shape === "mid" ? { x: 0.06, y: 0.16, w: 0.93, h: 0.72 } : { x: 0.27, y: 0, w: 0.7, h: 0.97 };

/* -------------------------------------------------------------- the page around the scene */

/** The parts of the story that have words, in reading order. */
export type Part = keyof typeof WORDS;
export const PARTS = Object.keys(WORDS) as Part[];
/** From where to where a part has the screen to itself. Between two parts there are no words, and that is where one picture may replace another. */
export const STAYS = Object.fromEntries(PARTS.map((part, i) => {
  const cut = (a: Part, b: Part) => (WORDS[a][3] + WORDS[b][0]) / 2;
  return [part, [i ? cut(PARTS[i - 1]!, part) : 0, i < PARTS.length - 1 ? cut(part, PARTS[i + 1]!) : LENGTH]];
})) as unknown as Record<Part, readonly [number, number]>;
export const partAt = (progress: number) => PARTS.findLast((part) => progress >= STAYS[part][0]) ?? PARTS[0]!;

/** File names of the stills, which scripts/stills.mjs draws. The bare record has no pages, so a page that the visitor changed can be drawn over it. */
export const STILLS = [...PARTS, "record-bare"] as const;
export type StillName = (typeof STILLS)[number];
export const stillFile = (lang: string, frame: FrameName, name: StillName) => `/storm/${lang}-${frame}-${name}.webp`;
