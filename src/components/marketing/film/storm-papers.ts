import { QUESTIONS, TOPICS } from "@/domain/questions";
import { CASE_ID, RING, STACK_ANGLE, type Kind, type RecordFace, type StormData } from "./storm-data";
import { random } from "./storm-math";

/**
 * Every sheet, drawn with the site's own fonts from the project's own questions and demo data.
 * A print is made piece by piece. Browsers put off the work of a canvas until somebody reads it, so a whole page at once
 * would hold everything up for a fifth of a second, however it was drawn.
 */
export type Fonts = { display: string; text: string };
type Pen = CanvasRenderingContext2D;
export type Print = {
  width: number;
  height: number;
  /** All pieces have one size and follow each other from left to right, then down. */
  piece: { w: number; h: number };
  /** Draws at least piece n, in the places of the whole print. The rest is cut off. */
  paint: (x: Pen, n: number) => void;
};
export const pieces = ({ width, height, piece }: Print) => (width / piece.w) * (height / piece.h);
/** Draws one piece into a canvas of its size. */
export function paintPiece(print: Print, x: Pen, n: number) {
  const { w, h } = print.piece, across = print.width / w;
  x.save();
  x.beginPath();
  x.rect(0, 0, w, h);
  x.clip();
  x.translate(-(n % across) * w, -Math.floor(n / across) * h);
  print.paint(x, n);
  x.restore();
}
/** The whole print on one canvas, for where no scene runs. */
export function whole(print: Print, read = false): HTMLCanvasElement {
  const [canvas, x] = sheet(print.width, print.height, read);
  print.paint(x, 0);
  return canvas;
}

const INK = "#1b2529", SOFT = "#5a6568", BODY = "#333e42", RULE = "#a9aca6", PINE = "#1f5b4b", BLUE = "#1d4568";
const CASE = QUESTIONS.find((q) => q.id === CASE_ID)!;
const BREACH = QUESTIONS.find((q) => q.id === "SEC-02")!;

/** read: its pixels are wanted back, so it stays off the graphics card. */
function sheet(w: number, h: number, read = false): [HTMLCanvasElement, Pen] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d", { willReadFrequently: read })!];
}

class Writer {
  constructor(readonly x: Pen, readonly fonts: Fonts, readonly rnd: () => number) {}
  display(size: number, weight = 500) {
    this.x.font = `${weight} ${size}px ${this.fonts.display}`;
  }
  text(size: number, weight = 400) {
    this.x.font = `${weight} ${size}px ${this.fonts.text}`;
  }
  /** Writes wrapped lines and returns where the next line would start. */
  lines(str: string, px: number, py: number, width: number, step: number, max = 99, rtl = false) {
    const { x } = this;
    x.textAlign = rtl ? "right" : "left";
    x.direction = rtl ? "rtl" : "ltr";
    let line = "", n = 0;
    for (const word of str.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && x.measureText(next).width > width) {
        x.fillText(line, px, py + n * step);
        line = word;
        if (++n >= max) return py + n * step;
      } else line = next;
    }
    x.fillText(line, px, py + n * step);
    return py + (n + 1) * step;
  }
  /** One line, made smaller until it fits. Returns the size used. */
  fit(str: string, px: number, py: number, width: number, size: number, rtl: boolean, face: "display" | "text" = "display", weight = 500) {
    let s = size;
    this[face](s, weight);
    const w = this.x.measureText(str).width;
    if (w > width) this[face]((s = (size * width) / w), weight);
    this.lines(str, px, py, 1e9, s, 1, rtl);
    return s;
  }
  rule(a: number, y: number, b: number, colour = RULE, t = 2) {
    this.x.fillStyle = colour;
    this.x.fillRect(a, y, b - a, t);
  }
  paper(w: number, h: number, tone: string) {
    const { x, rnd } = this;
    x.fillStyle = tone;
    x.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i++) {
      const cx = rnd() * w, cy = rnd() * h, g = x.createRadialGradient(cx, cy, 0, cx, cy, w * 0.6);
      g.addColorStop(0, `rgba(${rnd() > 0.5 ? "255,255,252" : "112,108,96"},.05)`);
      g.addColorStop(1, "rgba(128,128,128,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
    }
  }
  stamp(cx: number, cy: number, r: number, angle: number, en: string, ar: string, colour = PINE) {
    const { x } = this;
    x.save();
    x.translate(cx, cy);
    x.rotate(angle);
    x.globalAlpha = 0.76;
    x.strokeStyle = x.fillStyle = colour;
    for (const [k, l] of [[1, 0.06], [0.84, 0.025]] as const) {
      x.lineWidth = r * l;
      x.beginPath();
      x.arc(0, 0, r * k, 0, 7);
      x.stroke();
    }
    x.textAlign = "center";
    x.direction = "ltr";
    this.display(r * 0.3);
    x.fillText(en, 0, r * 0.34);
    x.direction = "rtl";
    x.fillText(ar, 0, -r * 0.1);
    x.restore();
  }
  sign(px: number, py: number, s: number) {
    const { x, rnd } = this;
    x.strokeStyle = BLUE;
    x.lineWidth = s * 0.05;
    x.lineCap = "round";
    x.beginPath();
    x.moveTo(px, py);
    for (let i = 0; i < 7; i++)
      x.bezierCurveTo(px + s * (i * 0.4 + 0.1), py - s * rnd() * 0.9, px + s * (i * 0.4 + 0.3), py + s * rnd() * 0.5, px + s * (i + 1) * 0.4, py - s * rnd() * 0.3);
    x.stroke();
  }
  tick(px: number, py: number, s: number, width: number) {
    const { x } = this;
    x.strokeStyle = BLUE;
    x.lineWidth = width;
    x.lineCap = x.lineJoin = "round";
    x.beginPath();
    x.moveTo(px + s * 0.1, py + s * 0.45);
    x.lineTo(px + s * 0.42, py + s * 0.9);
    x.lineTo(px + s * 1.3, py - s * 0.45);
    x.stroke();
  }
}

/* ------------------------------------------------- the loose sheets: 16 designs in one texture, 4 by 4 */

const TW = 512, TH = 724;
export function atlas(data: StormData, fonts: Fonts): Print {
  const tones = ["#f3eee3", "#edeae0", "#f6f3ec", "#e7e8e2", "#f0ece1", "#e2e7e3"];
  const question = (i: number) => QUESTIONS[i % QUESTIONS.length]!;
  const topic = (i: number) => TOPICS.find((t) => t.id === question(i).topic)!.title;
  const M = 46, E = TW - M, W = E - M;
  const one = (x: Pen, n: number) => {
    const pen = new Writer(x, fonts, random(7 + n));
    x.save();
    x.translate((n % 4) * TW, (n >> 2) * TH);
    pen.paper(TW, TH, tones[n % 6]!);
    const q = question(n * 7 + 3), q2 = question(n * 3 + 8), kind = n % 8, big = n > 8;
    x.fillStyle = INK;
    let y = 78;
    if (kind === 0 || kind === 1) {
      // a policy, in one language
      const ar = kind === 1, l = ar ? "ar" : "en", px = ar ? E : M;
      pen.display(31);
      y = pen.lines(topic(n * 7 + 3)[l], px, y, W, 42, 2, ar);
      pen.rule(M, y - 18, E, INK, 4);
      y += 26;
      pen.text(17);
      for (const s of [q.question[l], q.paraphrase[l], q.applicability[l], q.practice[l], q2.why[l], q2.paraphrase[l]]) {
        if (y > 620) break;
        x.fillStyle = BODY;
        y = pen.lines(s, px, y, W, 25, 8, ar) + 15;
      }
    } else if (kind === 2) {
      // a register
      const doc = data.evidence[1]!;
      pen.display(27);
      pen.lines(doc.title.en, M, y, 400, 30);
      pen.display(22);
      pen.lines(doc.title.ar, E, y + 34, 300, 30, 1, true);
      x.fillStyle = PINE;
      x.fillRect(M, 140, W, 34);
      for (let r = 0; r < 15; r++) {
        const ry = 174 + r * 33, t = topic(r * 3 + n);
        if (r % 2) {
          x.fillStyle = "rgba(31,91,75,.08)";
          x.fillRect(M, ry, W, 33);
        }
        pen.rule(M, ry + 32, E);
        pen.text(14);
        x.fillStyle = INK;
        pen.lines(t.en, M + 8, ry + 22, 190, 20, 1);
        pen.lines(t.ar, E - 8, ry + 22, 140, 20, 1, true);
        if ((r * 7) % 5 !== 2) {
          x.fillStyle = SOFT;
          x.fillRect(M + 218, ry + 13, 30 + ((r * 37) % 34), 7);
        }
      }
      x.fillStyle = RULE;
      for (const v of [0, 205, 285, W - 2]) x.fillRect(M + v, 140, 2, 529);
    } else if (kind === 3) {
      // a form with boxes
      pen.display(27);
      pen.lines("Privacy questionnaire", M, y, 420, 30);
      pen.display(21);
      pen.lines("استبيان الخصوصية", E, y + 34, 300, 30, 1, true);
      y = 160;
      for (let r = 0; r < 5; r++) {
        x.fillStyle = INK;
        pen.text(16);
        pen.lines(question(r + n).question.en, M, y, W, 21, 2);
        ["Yes", "Partially", "No"].forEach((s, i) => {
          const bx = M + i * 120;
          x.strokeStyle = INK;
          x.lineWidth = 2;
          x.strokeRect(bx, y + 36, 20, 20);
          pen.text(15);
          pen.lines(s, bx + 28, y + 52, 90, 20);
          if (i === (r * 2 + n) % 3) pen.tick(bx, y + 36, 20, 4);
        });
        y += 88;
        pen.rule(M, y - 24, E);
        y += 10;
      }
    } else if (kind === 4) {
      // a letter, stamped and signed
      pen.stamp(108, 108, 58, 0, "Namaa", "نماء");
      pen.text(16);
      x.fillStyle = SOFT;
      pen.lines("شركة نماء للتجارة", E, 90, 240, 24, 1, true);
      pen.lines("Namaa Commerce (fictional)", 270, 118, 240, 24);
      y = 240;
      x.fillStyle = BODY;
      pen.text(17);
      for (const s of [q.why.en, q.practice.en, q2.paraphrase.en]) y = pen.lines(s, M, y, W, 26, 6) + 16;
      pen.sign(M + 10, 640, 46);
      pen.rule(M, 660, M + 190, SOFT);
      pen.stamp(392, 610, 66, -0.25, "Received", "وارد");
    } else if (kind === 5) {
      // two languages side by side
      const t = topic(n * 7 + 3);
      pen.display(24);
      pen.lines(t.en, M, y, 200, 29, 2);
      pen.lines(t.ar, E, y, 200, 29, 2, true);
      pen.rule(M, 130, E, INK, 4);
      x.fillStyle = RULE;
      x.fillRect(TW / 2, 150, 2, 510);
      x.fillStyle = BODY;
      pen.text(14.5);
      let a = 172, b = 172;
      for (const s of [q, q2, question(n + 11)]) {
        if (a < 610) a = pen.lines(s.paraphrase.en, M, a, 196, 21, 11) + 12;
        if (b < 610) b = pen.lines(s.paraphrase.ar, E, b, 196, 21, 11, true) + 12;
      }
    } else if (kind === 6) {
      // one very large number
      const src = big ? BREACH : CASE;
      x.textAlign = "left";
      x.direction = "ltr";
      pen.display(290);
      x.fillText(big ? "72" : "30", M - 14, 350);
      pen.display(54);
      pen.lines(big ? "hours" : "days", M, 424, 300, 54);
      pen.lines(big ? "ساعة" : "يومًا", E, 424, 300, 54, 1, true);
      pen.rule(M, 460, E, INK, 4);
      pen.text(17);
      x.fillStyle = BODY;
      pen.lines(src.question.en, M, 500, W, 25, 3);
      pen.lines(src.question.ar, E, 590, W, 27, 3, true);
    } else {
      // the list of evidence
      pen.display(27);
      pen.lines("سجل الأدلة", E, y, 400, 30, 1, true);
      pen.lines("Evidence", M, y, 300, 30);
      pen.rule(M, 100, E, INK, 4);
      y = 140;
      for (const e of data.evidence) {
        pen.text(16, 500);
        x.fillStyle = INK;
        pen.lines(e.title.en, M, y, 235, 20, 1);
        pen.lines(e.title.ar, E, y, 190, 20, 1, true);
        pen.text(13);
        x.fillStyle = SOFT;
        pen.lines(`${e.id}   ${e.version}   ${e.date}`, M, y + 22, 300, 20, 1);
        pen.rule(M, y + 36, E);
        y += 60;
      }
    }
    pen.text(12);
    x.fillStyle = SOFT;
    pen.lines(q.id, M, 696, 200, 20, 1);
    pen.lines("نماء", E, 696, 100, 20, 1, true);
    x.restore();
  };
  return { width: TW * 4, height: TH * 4, piece: { w: TW, h: TH }, paint: one };
}

/* ------------------------------------------------- the pages that stop in front of the lens */

export const PAGE_W = 1100, PAGE_H = 1556;
const M = 84, E = PAGE_W - M;
const ANSWERS = [["yes", "Yes", "نعم"], ["partial", "Partially", "جزئيًا"], ["no", "No", "لا"], ["unknown", "Unknown", "غير معلوم"]] as const;

type Lead = { lang: "en" | "ar"; /** Larger type and less of it, for a page that is small on the screen. */ large: boolean };
function page(fonts: Fonts, tone: string, lead: Lead, draw: (pen: Writer, x: Pen, rtl: boolean, start: number, end: number) => void): Print {
  const rtl = lead.lang === "ar";
  return {
    width: PAGE_W, height: PAGE_H, piece: { w: PAGE_W, h: PAGE_H / 4 },
    paint(x) {
      const pen = new Writer(x, fonts, random(31));
      pen.paper(PAGE_W, PAGE_H, tone);
      draw(pen, x, rtl, rtl ? E : M, rtl ? M : E);
    },
  };
}
/** The page's own language leads. The other one is smaller, at the far side, as on a Saudi company's paper. */
function title(pen: Writer, lead: Lead, en: string, ar: string, ref: string) {
  const rtl = lead.lang === "ar", [main, other] = rtl ? [ar, en] : [en, ar], start = rtl ? E : M, end = rtl ? M : E;
  pen.x.fillStyle = INK;
  if (lead.large) {
    pen.fit(main, start, 170, PAGE_W - 2 * M, 118, rtl);
    pen.rule(M, 226, E, INK, 9);
    return;
  }
  pen.fit(main, start, 138, 560, 54, rtl);
  pen.x.fillStyle = SOFT;
  pen.fit(other, end, 138, 300, 36, !rtl);
  pen.rule(M, 178, E, INK, 7);
  pen.text(27);
  pen.x.fillStyle = SOFT;
  pen.lines(ref, M, 228, 900, 30);
}
const company = "Namaa Commerce (fictional)";

function number(pen: Writer, value: string, rtl: boolean, y: number, size: number) {
  const { x } = pen;
  x.fillStyle = INK;
  x.direction = "ltr";
  x.textAlign = rtl ? "right" : "left";
  pen.display(size);
  x.fillText(value, rtl ? E + 20 : M - 30, y);
  pen.display(size * 0.19);
  pen.lines(rtl ? "يومًا" : "days", rtl ? E : M, y + size * 0.235, 900, 100, 1, rtl);
}

export function claimPage(face: RecordFace, lead: Lead, fonts: Fonts) {
  return page(fonts, "#f5f1e7", lead, (pen, x, rtl, start) => {
    title(pen, lead, "Company's answer", "إجابة الشركة", `${company}   ${CASE_ID}`);
    x.fillStyle = INK;
    if (!lead.large) {
      pen.text(49);
      pen.lines(CASE.question[lead.lang], start, 318, PAGE_W - 2 * M, 68, 4, rtl);
    }
    const shown = lead.large ? ANSWERS.filter(([k]) => k === (face.answer ?? "unknown")) : ANSWERS, by = lead.large ? 350 : 560, box = lead.large ? 110 : 54;
    // Each box stands at the same distance from the word before it, and the last word ends inside the margins.
    const gap = 46, room = PAGE_W - 2 * M - shown.length * box * 1.35 - (shown.length - 1) * gap, label = (size: number) => pen.text(size, 500);
    const widths = (size: number) => (label(size), shown.map(([, en, ar]) => x.measureText(rtl ? ar : en).width)), total = (all: number[]) => all.reduce((a, b) => a + b);
    const wanted = lead.large ? 120 : 37, size = wanted * Math.min(1, room / total(widths(wanted))), wide = widths(size);
    let along = 0;
    shown.forEach(([k, en, ar], i) => {
      const bx = rtl ? E - box - along : M + along;
      along += box * 1.35 + wide[i]! + gap;
      x.strokeStyle = INK;
      x.lineWidth = lead.large ? 8 : 4;
      x.strokeRect(bx, by, box, box);
      x.fillStyle = INK;
      label(size);
      pen.lines(rtl ? ar : en, rtl ? bx - box * 0.35 : bx + box * 1.35, by + box * 0.78, 700, 40, 1, rtl);
      if (k === face.answer) pen.tick(bx, by, box, box * 0.22);
    });
    if (!lead.large) pen.rule(M, 690, E);
    number(pen, "30", rtl, lead.large ? 1160 : 1200, 640);
    pen.rule(M, 1410, E);
    if (lead.large) return;
    pen.sign(rtl ? 700 : 110, 1490, 62);
    pen.text(28);
    x.fillStyle = SOFT;
    pen.lines(rtl ? "لمى، مسؤولة العناية بالعملاء" : "Lama, Customer Care Lead", rtl ? 600 : 420, 1486, 600, 30, 1, rtl);
  });
}

export function procedurePage(face: RecordFace, data: StormData, lead: Lead, fonts: Fonts) {
  const { procedure: doc } = data;
  if (face.shown === "none")
    return page(fonts, "#d5d8d3", lead, (pen, x, rtl, start) => {
      x.fillStyle = SOFT;
      pen.display(lead.large ? 150 : 112);
      pen.lines(rtl ? "لا يوجد مستند مرتبط" : "No document linked", start, 640, 860, lead.large ? 190 : 140, 4, rtl);
    });
  return page(fonts, "#eeeadf", lead, (pen, x, rtl, start) => {
    title(pen, lead, lead.large ? "Procedure" : doc.title.en, lead.large ? "الإجراء" : doc.title.ar, `${doc.id}   ${rtl ? "" : "Version "}${doc.version}`);
    const fits = face.shown === "supports";
    if (!lead.large) {
      x.fillStyle = INK;
      pen.text(42, 500);
      pen.lines(doc.receive.heading[lead.lang], start, 318, 900, 50, 1, rtl);
      pen.text(40);
      x.fillStyle = BODY;
      pen.lines(doc.receive.body[lead.lang], start, 380, PAGE_W - 2 * M, 56, 3, rtl);
      pen.rule(M, 570, E);
      x.fillStyle = INK;
      pen.text(42, 500);
      pen.lines(doc.time.heading[lead.lang], start, 650, 900, 50, 1, rtl);
    }
    const y = lead.large ? 1160 : 1200;
    if (!fits) {
      // The one amber mark on paper: the part that is not in line with the rule.
      x.save();
      x.translate(rtl ? E + 30 : M - 40, y - 178);
      x.rotate(rtl ? 0.018 : -0.018);
      x.fillStyle = "rgba(240,169,58,.72)";
      x.fillRect(rtl ? -900 : 0, 0, 900, 196);
      x.restore();
    }
    number(pen, fits ? "30" : "45", rtl, y, 640);
    pen.rule(M, 1410, E);
    if (lead.large) return;
    pen.text(36);
    x.fillStyle = BODY;
    pen.lines(doc.time.body[lead.lang].replace("45", fits ? "30" : "45"), start, 1480, PAGE_W - 2 * M, 44, 1, rtl);
  });
}

export function slipPage(face: RecordFace, lead: Lead, fonts: Fonts) {
  return page(fonts, "#f7f4ec", lead, (pen, x, rtl, start) => {
    title(pen, lead, lead.large ? "Reviewer" : "Reviewer's conclusion", lead.large ? "المراجع" : "استنتاج المراجع", CASE_ID);
    const colour = face.concluded ? { full: PINE, wait: SOFT, na: SOFT, gap: "#a35c00", open: "#a35c00" }[face.kind] : SOFT;
    const words = face.conclusion.split(" "), half = Math.ceil(words.length / 2), two = words.length > 1 ? [words.slice(0, half).join(" "), words.slice(half).join(" ")] : words;
    x.save();
    x.translate(PAGE_W / 2, lead.large ? 760 : 650);
    x.strokeStyle = x.fillStyle = colour;
    if (face.concluded) {
      x.rotate(-0.09);
      x.lineWidth = 16;
      x.strokeRect(-450, -230, 900, 460);
      x.lineWidth = 5;
      x.strokeRect(-422, -202, 844, 404);
    } else {
      // no stamp yet, only the place for it
      x.lineWidth = 6;
      x.setLineDash([34, 24]);
      x.strokeRect(-450, -230, 900, 460);
    }
    x.textAlign = "center";
    x.direction = rtl ? "rtl" : "ltr";
    let size = lead.large ? 190 : 156;
    do pen.display((size -= 6));
    while (Math.max(...two.map((t) => x.measureText(t).width)) > 780);
    two.forEach((t, i) => x.fillText(t, 0, two.length > 1 ? -size * 0.16 + i * size * 1.08 : size * 0.33));
    x.restore();
    if (!lead.large) {
      x.fillStyle = INK;
      pen.text(50);
      pen.lines(face.note, start, 1050, PAGE_W - 2 * M, 72, 4, rtl);
      pen.sign(rtl ? 690 : 130, 1462, 74);
    }
    pen.rule(M, lead.large ? 1410 : 1484, E);
  });
}

/** The page at the top of the steps: the whole assessment. */
export function finalPage(data: StormData, lead: Lead, fonts: Fonts) {
  return page(fonts, "#f8f5ed", { ...lead, large: false }, (pen, x, rtl, start) => {
    title(pen, { ...lead, large: false }, "Readiness assessment", "تقييم الجاهزية", company);
    QUESTIONS.forEach((q, i) => {
      const y = 296 + i * 61;
      pen.text(27, 500);
      x.fillStyle = INK;
      pen.lines(q.id, start, y, 130, 30, 1, rtl);
      pen.text(27);
      x.fillStyle = BODY;
      const words = q.question[data.lang].split(" ");
      while (x.measureText(words.join(" ")).width > E - M - 150) words.pop();
      pen.lines(words.join(" "), rtl ? start - 146 : start + 146, y, 1e9, 30, 1, rtl);
      pen.rule(M, y + 21, E, RULE, 1.5);
    });
  });
}

/* ------------------------------------------------- what each step says */

export const STRIP = { w: 1536, h: 192 };
export function stepStrips(data: StormData, fonts: Fonts): Print {
  const rtl = data.lang === "ar";
  const paint = (x: Pen, i: number) => {
    const s = data.steps[i]!, pen = new Writer(x, fonts, random(5));
    x.save();
    x.translate(0, i * STRIP.h);
    x.fillStyle = "#f0a93a";
    x.fillRect(0, 0, STRIP.w, STRIP.h);
    x.fillStyle = "#14191a";
    const pad = 46, size = pen.fit(s.label, -4000, 0, STRIP.w - 2 * pad, 92, rtl);
    pen.lines(s.label, rtl ? STRIP.w - pad : pad, STRIP.h / 2 + size * 0.34, 1e9, size, 1, rtl);
    x.restore();
  };
  return { width: STRIP.w, height: STRIP.h * data.steps.length, piece: STRIP, paint };
}

/* ------------------------------------------------- the word */

const WORD = "بيّـن";
/** ink: what is painted on the sheets. want: where sheets are needed, the letters and some paper around them. */
export function wordDrawing(width: number, fonts: Fonts): { ink: Print; want: HTMLCanvasElement } {
  const probe = sheet(8, 8)[1];
  const font = `600 400px ${fonts.text}`;
  const prepare = (x: Pen) => {
    x.font = font;
    x.direction = "rtl";
    x.textAlign = "left";
    x.textBaseline = "alphabetic";
    x.lineJoin = "round";
  };
  prepare(probe);
  const m = probe.measureText(WORD), pad = 78;
  const left = m.actualBoundingBoxLeft + pad, top = m.actualBoundingBoxAscent + pad;
  const w = left + m.actualBoundingBoxRight + pad, h = top + m.actualBoundingBoxDescent + pad;
  const draw = (cw: number, stroke: number): Print => {
    const k = cw / w, ch = Math.round((h * k) / 4) * 4;
    return {
      width: cw, height: ch, piece: { w: cw, h: ch / 4 },
      paint(x) {
        x.fillStyle = "#000";
        x.fillRect(0, 0, cw, ch);
        x.scale(k, ch / h);
        prepare(x);
        x.fillStyle = x.strokeStyle = "#fff";
        x.lineWidth = stroke;
        x.strokeText(WORD, left, top);
        x.fillText(WORD, left, top);
      },
    };
  };
  return { ink: draw(width, 6), want: whole(draw(256, 118), true) };
}

/** The side of a stack of paper: lines of many greys, lighter and darker, never quite straight. */
export function pageEdges(): HTMLCanvasElement {
  const [canvas, x] = sheet(128, 1024), rnd = random(17);
  let sunk = 1;
  for (let y = 0; y < 1024; y += 2) {
    sunk += (rnd() - 0.5) * 0.3;
    sunk = Math.min(1, Math.max(0.55, sunk));
    const v = 255 * sunk * (rnd() < 0.22 ? 0.42 + rnd() * 0.3 : 0.78 + rnd() * 0.22);
    for (let i = 0; i < 4; i++) {
      const k = v * (0.9 + rnd() * 0.1);
      x.fillStyle = `rgb(${k},${k},${k})`;
      x.fillRect(i * 32, y, 32, 2);
    }
  }
  return canvas;
}

/* ------------------------------------------------- the floor: the plan drawn in light */

export const SPILL: Record<Kind, string> = { gap: "#7c4d10", open: "#7c4d10", full: "#14503c", wait: "#27302f", na: "#0c1212" };
/** Pixels per unit on the floor, and its half width in pixels. */
const PER = 8, HALF = 512;
export const FLOOR = HALF / PER;
export function floorPlan(kinds: Kind[]): HTMLCanvasElement {
  const [canvas, x] = sheet(HALF * 2, HALF * 2), at = (k: number) => [HALF + Math.cos(STACK_ANGLE[k]!) * RING * PER, HALF + Math.sin(STACK_ANGLE[k]!) * RING * PER] as const;
  x.fillStyle = "#000";
  x.fillRect(0, 0, HALF * 2, HALF * 2);
  x.globalCompositeOperation = "lighter";
  const pool = (cx: number, cy: number, r: number, colour: string) => {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, colour);
    g.addColorStop(1, "#000");
    x.fillStyle = g;
    x.fillRect(cx - r, cy - r, 2 * r, 2 * r);
  };
  pool(HALF, HALF, 330, "#333c3e");
  kinds.forEach((kind, k) => pool(...at(k), 74, SPILL[kind]));
  x.globalCompositeOperation = "source-over";
  x.strokeStyle = "rgba(228,232,222,.18)";
  x.lineWidth = 1.5;
  for (const r of [7, 15.5, 26.5, 34]) {
    x.beginPath();
    x.arc(HALF, HALF, r * PER, 0, 7);
    x.stroke();
  }
  kinds.forEach((_, k) => {
    // a soft shadow under each stack, built from a few boxes because blur filters are not available everywhere
    x.save();
    x.translate(...at(k));
    x.rotate(STACK_ANGLE[k]!);
    x.fillStyle = "rgba(0,0,0,.13)";
    for (let i = 0; i < 6; i++) x.fillRect(-28 + i * 1.6, -21 + i * 1.6, 56 - i * 3.2, 42 - i * 3.2);
    x.restore();
  });
  return canvas;
}
