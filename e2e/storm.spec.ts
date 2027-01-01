import { expect, test, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";

/* What the live scene really shows. Each test here stands for a fault that once reached the page. */
test.setTimeout(120_000);

async function open(browser: Browser, width: number, height: number) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "no-preference" });
  await page.goto("/en");
  await expect(page.locator("html")).toHaveAttribute("data-scene", "live", { timeout: 40_000 });
  return page;
}
const goTo = (page: Page, at: number) =>
  page.evaluate((v) => {
    (window as unknown as { sharpSince?: number }).sharpSince = undefined;
    window.scrollTo({ top: v * document.querySelector<HTMLElement>(".measure")!.offsetHeight, behavior: "instant" });
  }, at);
const canvasWidth = (page: Page) => page.locator(".scene canvas").evaluate((c) => (c as HTMLCanvasElement).width);
/**
 * Waits until the one sharp picture of a resting scene is drawn and stays: while the last parts are still loading, it can be drawn again.
 * Needs a window of more than a million pixels. In a smaller one the moving picture is as large.
 */
const sharpened = (page: Page) =>
  page.waitForFunction(() => {
    const c = document.querySelector<HTMLCanvasElement>(".scene canvas")!, w = window as unknown as { sharpSince?: number };
    if (c.width < Math.floor(c.clientWidth * 0.99)) w.sharpSince = undefined;
    else w.sharpSince ??= performance.now();
    return w.sharpSince !== undefined && performance.now() - w.sharpSince > 700;
  }, null, { timeout: 30_000 });

test("resizing the window never shows an empty picture", async ({ browser }) => {
  const page = await open(browser, 1440, 900);
  await goTo(page, 3.9);
  await sharpened(page);
  await page.evaluate(() => {
    const seen: number[] = ((window as unknown as { seen: number[] }).seen = []);
    const canvas = document.querySelector<HTMLCanvasElement>(".scene canvas")!;
    const small = Object.assign(document.createElement("canvas"), { width: 8, height: 8 }).getContext("2d", { willReadFrequently: true })!;
    // after the drawing of this frame, which is what the browser is about to show
    new ResizeObserver(() => queueMicrotask(() => {
      small.clearRect(0, 0, 8, 8);
      small.drawImage(canvas, 0, 0, 8, 8);
      seen.push(small.getImageData(0, 0, 8, 8).data.filter((_, i) => i % 4 !== 3).reduce((a, b) => a + b, 0));
    })).observe(document.querySelector(".scene")!);
  });
  for (let i = 1; i <= 8; i++) {
    await page.setViewportSize({ width: 1440 - i * 20, height: 900 });
    await page.waitForTimeout(80);
  }
  const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
  expect(seen.length).toBeGreaterThan(5);
  // The first entry only says that the watching began. A resting canvas cannot be read then.
  expect(seen.slice(1).filter((light) => light === 0)).toEqual([]);
  await page.close();
});

test("a picture that is being read stays sharp while the pointer moves", async ({ browser }) => {
  const page = await open(browser, 1440, 900);
  await goTo(page, 5.15);
  await sharpened(page);
  await page.waitForTimeout(400);
  const before = await canvasWidth(page);
  const widths = new Set<number>();
  for (let i = 0; i < 12; i++) {
    await page.mouse.move(300 + i * 50, 300 + (i % 3) * 60);
    await page.waitForTimeout(50);
    widths.add(await canvasWidth(page));
  }
  expect([...widths]).toEqual([before]);
  await page.close();
});

test("the record stays sharp while a list changes it", async ({ browser }) => {
  const page = await open(browser, 1440, 900);
  await goTo(page, 5.15);
  await sharpened(page);
  await page.waitForTimeout(400);
  const before = await canvasWidth(page);
  const widths = new Set<number>();
  await page.locator("main select").first().selectOption({ index: 2 });
  for (let i = 0; i < 12; i++) {
    widths.add(await canvasWidth(page));
    await page.waitForTimeout(50);
  }
  expect([...widths]).toEqual([before]);
  await page.close();
});

test("the live scene shows what its stills show", async ({ browser }) => {
  const page = await open(browser, 1440, 900);
  // only the picture, without words, header and lists
  await page.addStyleTag({ content: ".words, header, .scene-names, .scene::after { opacity: 0 !important }" });
  for (const [part, at] of [["word", 1.55], ["claim", 2.95], ["gap", 3.95], ["record", 5.15], ["above", 7.4], ["plan", 10.1]] as const) {
    await goTo(page, at);
    await sharpened(page);
    await page.waitForTimeout(500);
    const grey = async (input: Buffer | string) => {
      const { data } = await sharp(input).resize(48, 30, { fit: "cover" }).greyscale().raw().toBuffer({ resolveWithObject: true });
      const mean = data.reduce((a, b) => a + b, 0) / data.length;
      return [...data].map((v) => v - mean);
    };
    const [live, still] = [await grey(await page.screenshot()), await grey(`public/storm/en-desk-${part}.webp`)];
    const dot = (a: number[], b: number[]) => a.reduce((sum, v, i) => sum + v * b[i]!, 0);
    const likeness = dot(live, still) / Math.sqrt(dot(live, live) * dot(still, still));
    expect(likeness, part).toBeGreaterThan(0.8);
  }
  await page.close();
});

test("after Tab, scrolling with the keys lets the words go as scrolling with the wheel does", async ({ browser }) => {
  const page = await open(browser, 1440, 900);
  await page.getByRole("link", { name: "Explore the live demo" }).first().focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("PageDown");
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(600);
  await expect.poll(() => page.locator('[data-part="hero"] .words').evaluate((el) => Number(getComputedStyle(el).opacity))).toBeLessThan(0.05);
  await page.close();
});

test("a browser that draws 30 times a second is not taken for a slow computer", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 640, height: 600 }, reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    const real = window.requestAnimationFrame.bind(window);
    let id = 0, last = 0, waiting: [number, FrameRequestCallback][] = [];
    window.requestAnimationFrame = (f) => (waiting.push([++id, f]), id);
    window.cancelAnimationFrame = (n) => void (waiting = waiting.filter(([k]) => k !== n));
    real(function tick(t) {
      if (t - last > 31) {
        last = t;
        const now = waiting;
        waiting = [];
        now.forEach(([, f]) => f(t));
      }
      real(tick);
    });
  });
  await page.goto("/en");
  await expect(page.locator("html")).toHaveAttribute("data-scene", "live", { timeout: 40_000 });
  const first = await canvasWidth(page);
  await page.waitForTimeout(3000);
  await expect.poll(() => canvasWidth(page), { timeout: 40_000, intervals: [1000] }).toBeGreaterThan(first * 0.85);
  await page.close();
});
