import { Storm, type StormFrame } from "@/components/marketing/film/storm";
import { BEATS, FRAMES, type FrameName, type Part, type StillName } from "@/components/marketing/film/storm-path";
import { TOPICS } from "@/domain/questions";
import type { Lang } from "@/domain/text";
import { namaa } from "./stills-source";

/** Runs in the browser that stills.mjs opens: one scene, asked for picture after picture without ever starting time. */
let storm: Storm;
let lang: Lang;
let text: string;
let frame: StormFrame;

async function open(language: Lang, fonts: { display: string; text: string }) {
  lang = language;
  text = fonts.text;
  // The lighter amount of sheets: it is what both kinds of computer open with.
  storm = new Storm({ canvas: document.createElement("canvas"), data: namaa(lang), fonts, tier: "soft", motion: false, onFrame: (f) => (frame = f) });
  storm.setSize(1440, 900, 1);
  await storm.complete;
}

/** The names of the topics are part of the still, because their places are only known here. */
function names(x: CanvasRenderingContext2D, width: number) {
  const size = Math.min(22, Math.max(13, width * 0.0092)), step = size * 1.25;
  x.font = `500 ${size}px ${text}`;
  x.fillStyle = "#f4ecdc";
  x.direction = lang === "ar" ? "rtl" : "ltr";
  x.textBaseline = "middle";
  TOPICS.forEach((topic, i) => {
    const l = frame.topics[i]!, lines: string[] = [];
    if (!l.shown) return;
    for (const word of topic.title[lang].split(" ")) {
      const next = lines.length ? `${lines.at(-1)} ${word}` : word;
      if (lines.length && x.measureText(next).width <= l.maxWidth) lines[lines.length - 1] = next;
      else lines.push(word);
    }
    x.textAlign = l.side === "centre" ? "center" : l.side === "left" ? "right" : "left";
    lines.forEach((line, k) => x.fillText(line, l.x, l.y + (k + 0.5 - lines.length * l.above) * step));
  });
}

/** Drawn at twice the size and made smaller, so edges are clean. */
async function take(progress: number, css: number, width: number, height: number, bare: boolean, quality: number, type: string) {
  const density = width / css;
  const out = document.createElement("canvas");
  out.width = width;
  out.height = height;
  const x = out.getContext("2d")!;
  x.imageSmoothingQuality = "high";
  await storm.still(progress, css, height / density, density * 2, (canvas) => x.drawImage(canvas, 0, 0, width, height), bare);
  if (progress === BEATS.above) {
    x.scale(density, density);
    names(x, css);
  }
  return out.toDataURL(type, quality);
}

function still(name: StillName, shape: FrameName, quality: number) {
  const { css, width, height } = FRAMES.find((f) => f.name === shape)!;
  return take(BEATS[name.replace("-bare", "") as Part], css, width, height, name.endsWith("-bare"), quality, "image/webp");
}
const card = (width: number, height: number) => take(0, width, width, height, false, 0.95, "image/jpeg");

Object.assign(window, { stills: { open, still, card } });
