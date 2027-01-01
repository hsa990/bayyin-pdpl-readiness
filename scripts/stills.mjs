/**
 * Draws the landing page's stills with the same code as the live scene, so the page can change from one to the other unseen.
 *
 *   npm run build            (the real fonts are taken from .next)
 *   node scripts/stills.mjs
 *
 * Needs Edge or Chrome. Writes public/storm, public/og-*.jpg and tests/stills.hash.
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
/** The first picture decides how fast the page opens, so it is the only one that is fetched before it is needed. */
const QUALITY = { hero: 0.8, other: 0.76 };

async function bundle(input, format, dir) {
  const build = await rolldown({
    input: at(input),
    platform: format === "esm" ? "node" : "browser",
    resolve: { alias: { "@": at("src") } },
    transform: { define: { "process.env.NODE_ENV": '"production"' } },
  });
  const file = join(dir, `${input.split("/").at(-1).replace(".ts", "")}.${format === "esm" ? "mjs" : "js"}`);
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
const card = ({ faces, lang, picture, title, brand }) => {
  const ar = lang === "ar";
  return `<html lang="${lang}" dir="${ar ? "rtl" : "ltr"}"><style>${faces.css}
    * { margin: 0; box-sizing: border-box }
    body { background: #0e1a1f url(${picture}) center / cover; color: #f4ecdc; height: 100vh }
    h1, b { position: fixed; inset-inline-start: 52px; font-family: ${faces.fonts.display}; font-weight: 500 }
    h1 { bottom: 48px; width: 860px; font-size: ${ar ? 88 : 100}px; line-height: ${ar ? 1.25 : 0.98}; letter-spacing: ${ar ? 0 : "-.045em"}; text-wrap: balance }
    b { top: 40px; display: flex; align-items: center; gap: 14px; font-size: 30px }
    body::before { content: ""; position: fixed; inset: 0 0 auto; height: 190px; background: linear-gradient(rgb(9 17 20 / .8), transparent) }
    svg { width: 44px; color: #8fd9be; transform: scaleX(${ar ? -1 : 1}) }
  </style><b>${MARK}${brand}</b><h1>${title}</h1></html>`;
};
const bytes = (url) => Buffer.from(url.slice(url.indexOf(",") + 1), "base64");

const temp = mkdtempSync(join(tmpdir(), "stills-"));
const browser = await launch();
try {
  const [script, sourceFile, pathFile] = [
    await bundle("scripts/stills-page.ts", "iife", temp),
    await bundle("scripts/stills-source.ts", "esm", temp),
    await bundle("src/components/marketing/film/storm-path.ts", "esm", temp),
  ];
  const { stillSource, titleCard } = await import(pathToFileURL(sourceFile).href);
  const { FRAMES, STILLS } = await import(pathToFileURL(pathFile).href);
  const faces = fontFaces();
  rmSync(at("public/storm"), { recursive: true, force: true });
  mkdirSync(at("public/storm"), { recursive: true });

  for (const lang of ["en", "ar"]) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    page.on("pageerror", (e) => { throw e; });
    await page.setContent(`<style>${faces.css}</style>`);
    await page.addScriptTag({ path: script });
    await page.evaluate(([l, f]) => window.stills.open(l, f), [lang, faces.fonts]);
    for (const { name: frame } of FRAMES) {
      let sum = 0;
      for (const name of STILLS) {
        const picture = bytes(await page.evaluate(([n, f, q]) => window.stills.still(n, f, q), [name, frame, QUALITY[name] ?? QUALITY.other]));
        writeFileSync(at("public/storm", `${lang}-${frame}-${name}.webp`), picture);
        sum += picture.length;
        if (name === "hero") console.log(`${lang}-${frame}-hero`, `${Math.round(picture.length / 1024)} KB`);
      }
      console.log(`${lang}-${frame}, all`, `${Math.round(sum / 1024)} KB`);
    }
    const picture = await page.evaluate(() => window.stills.card(1200, 630));
    await page.setContent(card({ faces, lang, picture, ...titleCard(lang) }));
    await page.evaluate(() => document.fonts.ready);
    await sharp(await page.screenshot()).jpeg({ quality: 82, mozjpeg: true }).toFile(at("public", `og-${lang}.jpg`));
    await page.close();
  }
  writeFileSync(at("tests/stills.hash"), `${createHash("sha256").update(stillSource((path) => readFileSync(at(path), "utf8"))).digest("hex")}\n`);
} finally {
  await browser.close();
  rmSync(temp, { recursive: true, force: true });
}
