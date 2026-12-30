/**
 * Draws the hall's stills with the same renderer as the live scene, so the page can change from one to the other unseen.
 *
 *   npm run build            (the real fonts are taken from .next)
 *   node scripts/stills.mjs
 *
 * Needs a graphics card and Edge or Chrome. Writes public/hall, public/og-*.png and tests/stills.hash.
 */
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { rolldown } from "rolldown";
import sharp from "sharp";

const root = fileURLToPath(new URL("..", import.meta.url));
const at = (...path) => join(root, ...path);

/** Size, camera, and the only still that is needed in this shape, if not all are. "pad" is an upright tablet. */
const SHAPES = {
  wide: [2560, 1080, "wide"],
  mid: [1620, 1080, "mid"],
  tall: [1080, 1350, "tall"],
  pad: [1080, 1350, "mid", "twenty"],
};
const STILLS = [
  ["hall", 0, null],
  ...["gap", "open", "fading", "full"].map((mark) => [`question-${mark}`, 1, { mark, evidence: true }]),
  ...["gap", "open", "fading"].map((mark) => [`question-${mark}-bare`, 1, { mark, evidence: false }]),
  ["twenty", 2, null],
  ["steps", 3, null],
  ["door", 4, null],
];
const QUALITY = 82;

async function bundle(input, format, dir) {
  const build = await rolldown({
    input: at("scripts", input),
    platform: format === "esm" ? "node" : "browser",
    resolve: { alias: { "@": at("src") } },
    transform: { define: { "process.env.NODE_ENV": '"production"' } },
  });
  const file = join(dir, input.replace(".ts", format === "esm" ? ".mjs" : ".js"));
  await build.write({ file, format });
  await build.close();
  return file;
}

/** The typefaces exactly as the site serves them, written into the page so it needs no server. */
function fontFaces() {
  const chunks = at(".next/static/chunks");
  const css = readdirSync(chunks).filter((f) => f.endsWith(".css")).map((f) => readFileSync(join(chunks, f), "utf8")).join("\n");
  const faces = [...new Set([...css.matchAll(/@font-face\s*\{[^}]*\}/g)].map((m) => m[0]))].map((face) =>
    face.replace(/url\(["']?[^"')]*\/media\/([^"')?]+)[^)]*\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync(at(".next/static/media", f)).toString("base64")})`),
  );
  const families = faces.map((face) => /font-family:\s*([^;}]+)/.exec(face)[1]);
  const find = (name) => families.find((f) => name.test(f) && !/fallback/i.test(f));
  const fonts = { display: find(/readex/i), text: find(/plex/i) };
  if (!fonts.display || !fonts.text) throw new Error("Fonts not found. Run `npm run build` first.");
  return { css: faces.join("\n"), fonts };
}

async function launch() {
  const args = ["--ignore-gpu-blocklist", ...(process.platform === "win32" ? ["--use-angle=d3d11"] : [])];
  return chromium.launch({ channel: "msedge", args }).catch(() => chromium.launch({ channel: "chrome", args }));
}

/** The mark beside the name in the site header, from components/ui/trace.tsx. */
const MARK = '<svg viewBox="0 0 28 20" fill="currentColor"><path d="M4 16 14 10 24 4" stroke="currentColor" stroke-width="1.5" fill="none"/><circle cx="4" cy="16" r="2.6"/><circle cx="14" cy="10" r="2.6"/><circle cx="24" cy="4" r="3.4"/></svg>';
const card = ({ faces, lang, title, lead, brand }) => {
  const ar = lang === "ar";
  return `<html lang="${lang}" dir="${ar ? "rtl" : "ltr"}"><style>${faces.css}
    * { margin: 0; box-sizing: border-box }
    body { background: #0e1a1f; color: #f6f5f1; font: 400 23px/${ar ? 1.75 : 1.5} ${faces.fonts.text} }
    canvas, i { position: fixed; inset: 0; width: 100vw; height: 100vh }
    i { background: linear-gradient(to ${ar ? "left" : "right"}, rgb(14 26 31 / .92) 40%, rgb(14 26 31 / .86) 49%, rgb(14 26 31 / .3) 58%, transparent 70%) }
    div { position: fixed; inset-block: 0; inset-inline-start: 64px; width: ${ar ? 540 : 500}px; display: flex; flex-direction: column; justify-content: center }
    h1, b { font-family: ${faces.fonts.display}; font-weight: 300; letter-spacing: ${ar ? 0 : "-.02em"} }
    h1 { font-size: ${ar ? 56 : 62}px; line-height: ${ar ? 1.35 : 1.1}; text-wrap: balance }
    b { position: fixed; top: 44px; display: flex; align-items: center; gap: 14px; font-weight: 500; font-size: 26px }
    svg { width: 40px; color: #8fd9be; transform: scaleX(${ar ? -1 : 1}) }
    p { max-width: 500px; margin-top: 22px; color: #b4c2c4; text-wrap: balance }
  </style><canvas></canvas><i></i><div><b>${MARK}${brand}</b><h1>${title}</h1><p>${lead}</p></div></html>`;
};
const blank = ({ css }) => `<style>${css} body { margin: 0; background: #0e1a1f } canvas { display: block; width: 100vw; height: 100vh }</style><canvas></canvas>`;

async function openPage(browser, script, { width, height, layout, lang, html, fonts }) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on("pageerror", (e) => { throw e; });
  await page.setContent(html);
  await page.addScriptTag({ path: script });
  await page.evaluate(([l, f, y]) => window.stills.open(l, f, y), [lang, fonts, layout]);
  return page;
}

const temp = mkdtempSync(join(tmpdir(), "stills-"));
const browser = await launch();
try {
  const [script, sourceFile] = [await bundle("stills-page.ts", "iife", temp), await bundle("stills-source.ts", "esm", temp)];
  const { stillSource, titleCard } = await import(pathToFileURL(sourceFile).href);
  const faces = fontFaces();
  mkdirSync(at("public/hall"), { recursive: true });

  for (const lang of ["en", "ar"]) {
    for (const [shape, [width, height, layout, only]] of Object.entries(SHAPES)) {
      const page = await openPage(browser, script, { width, height, layout, lang, html: blank(faces), fonts: faces.fonts });
      for (const [name, stage, trial] of STILLS) {
        if (only && name !== only) continue;
        await page.evaluate(([s, t]) => window.stills.pose(s, t), [stage, trial]);
        const { size } = await sharp(await page.screenshot()).webp({ quality: QUALITY, effort: 6 }).toFile(at("public/hall", `${lang}-${shape}-${name}.webp`));
        console.log(`${lang}-${shape}-${name}`, `${Math.round(size / 1024)} KB`);
      }
      await page.close();
    }
    const page = await openPage(browser, script, { width: 1200, height: 630, layout: "wide", lang, html: card({ faces, lang, ...titleCard(lang) }), fonts: faces.fonts });
    await page.evaluate(() => window.stills.pose(0, null));
    await sharp(await page.screenshot()).png({ compressionLevel: 9 }).toFile(at("public", `og-${lang}.png`));
    await page.close();
  }
  writeFileSync(at("tests/stills.hash"), `${createHash("sha256").update(stillSource((path) => readFileSync(at(path), "utf8"))).digest("hex")}\n`);
} finally {
  await browser.close();
  rmSync(temp, { recursive: true, force: true });
}
