import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const ROUTES = ["", "/methodology", "/demo", "/demo/organization", "/demo/assessment", "/demo/evidence", "/demo/findings", "/demo/remediation", "/demo/report", "/demo/methodology"];

for (const lang of ["en", "ar"])
  for (const route of ROUTES)
    test(`${lang}${route || "/"} is accessible and fits every width`, async ({ page }) => {
      const problems: string[] = [];
      page.on("pageerror", (e) => problems.push(e.message));
      page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
      await page.emulateMedia({ reducedMotion: "reduce" });
      const response = await page.goto(`/${lang}${route}`);
      expect(response?.status()).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("dir", lang === "ar" ? "rtl" : "ltr");
      await expect(page.locator("h1")).toHaveCount(1);
      for (const width of [1440, 1024, 768, 360]) {
        await page.setViewportSize({ width, height: 800 });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(0);
        if (width === 1440 || width === 360) {
          const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
          expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`), `axe at ${width}px`).toEqual([]);
        }
      }
      expect(problems).toEqual([]);
    });

test("reduced motion and missing WebGL both keep the drawn scene", async ({ browser }) => {
  for (const reduced of [true, false]) {
    const page = await browser.newPage({ reducedMotion: reduced ? "reduce" : "no-preference" });
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        return type.startsWith("webgl") ? null : (original as (...a: unknown[]) => unknown).call(this, type, ...rest);
      } as typeof original;
    });
    await page.goto("/en");
    await page.waitForTimeout(2000);
    await expect(page.locator('section:has([data-stage]) canvas')).toHaveCount(0);
    const scene = page.getByRole("img", { name: /Twenty glass slabs/ });
    await expect(scene.locator("[data-slab]")).toHaveCount(20);
    const amber = () => scene.locator('[data-slab="open"]').count();
    expect(await amber()).toBe(0);
    await page.getByRole("heading", { name: "Gaps stop hiding." }).scrollIntoViewIfNeeded();
    await expect.poll(amber).toBeGreaterThan(0);
    await page.getByRole("heading", { name: "Then every requirement" }).scrollIntoViewIfNeeded();
    await expect.poll(() => scene.locator("[data-sheet]").count()).toBeGreaterThan(5);
    await page.close();
  }
});

test("the second call to action lands on readable copy, not behind the hall", async ({ page }) => {
  for (const [width, height] of [[390, 844], [720, 450], [768, 1024], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    for (const [lang, title, cta] of [["en", "It starts scattered.", "See how it works"], ["ar", "البداية معلومات متفرقة.", "شاهد طريقة العمل"]] as const) {
      await page.goto(`/${lang}`);
      await page.getByRole("link", { name: cta }).click();
      const covered = width < 1024 ? height * 0.52 : 0;
      await expect.poll(async () => (await page.getByRole("heading", { name: title }).boundingBox())!.y).toBeGreaterThanOrEqual(covered);
      await expect(page.getByRole("heading", { name: title })).toBeInViewport({ ratio: 1 });
    }
  }
});

/** The test browser draws in software, which the page declines. This gives it a graphics card's name. */
const pretendGpu = (page: Page) =>
  page.addInitScript(() => {
    const original = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function (name: number) {
      return name === 0x9246 ? "Test GPU" : original.call(this, name);
    };
  });

test("the scene runs on a graphics card and stays a drawing without one", async ({ browser }) => {
  for (const gpu of [true, false]) {
    const page = await browser.newPage();
    if (gpu) await pretendGpu(page);
    await page.goto("/en");
    // The drawing fades out only once the first real frame is up.
    if (gpu) await expect(page.locator(".film-still")).toHaveCSS("opacity", "0", { timeout: 20_000 });
    else {
      // Longer than the page waits before it would start the scene.
      await page.waitForTimeout(2500);
      await expect(page.locator('section:has([data-stage]) canvas')).toHaveCount(0);
      await expect(page.locator("[data-slab]")).toHaveCount(20);
    }
    await page.close();
  }
});

test("the landing page prints as dark text on white paper", async ({ page }) => {
  for (const lang of ["en", "ar"]) {
    await page.emulateMedia({ media: "screen" });
    await page.goto(`/${lang}`);
    const scene = page.locator(".film-still");
    await expect(scene).toBeVisible();
    await page.emulateMedia({ media: "print" });
    await expect(scene).toBeHidden();
    await expect(page.locator('a[href="#main"]')).toBeHidden();
    const pale = await page.evaluate(() => {
      const seen = document.createRange();
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      const out: string[] = [];
      while (walk.nextNode()) {
        const node = walk.currentNode;
        seen.selectNodeContents(node);
        if (!node.textContent?.trim() || !seen.getClientRects().length) continue;
        c.fillStyle = getComputedStyle(node.parentElement!).color;
        c.fillRect(0, 0, 1, 1);
        const [r, g, b] = c.getImageData(0, 0, 1, 1).data;
        if (r! + g! + b! > 300) out.push(node.textContent.trim());
      }
      return out;
    });
    expect(pale).toEqual([]);
  }
});

test("one button stops everything that moves by itself, and is remembered", async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: "no-preference" });
  await page.goto("/en");
  const pause = page.getByRole("button", { name: "Pause motion" });
  await expect(pause).toBeVisible();
  const running = () => page.evaluate(() => document.getAnimations().filter((a) => a instanceof CSSAnimation && a.playState === "running").length);
  await page.locator("#product h2").first().scrollIntoViewIfNeeded();
  await expect.poll(running).toBeGreaterThan(0);
  await pause.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Play motion" })).toBeFocused();
  await expect.poll(running).toBe(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Play motion" })).toBeVisible();
  await page.close();

  const calm = await browser.newPage({ reducedMotion: "reduce" });
  await calm.goto("/en");
  await expect(calm.getByRole("button", { name: /motion/ })).toHaveCount(0);
  await calm.locator("#product").scrollIntoViewIfNeeded();
  expect(await calm.evaluate(() => document.getAnimations().filter((a) => a instanceof CSSAnimation && a.effect?.getComputedTiming().iterations === Infinity).length)).toBe(0);
  await calm.close();
});

test("on the bench, the best answers still stop at an unverified legal mapping", async ({ page }) => {
  await page.goto("/en");
  const bench = page.locator("#product");
  await bench.getByRole("radio", { name: /register in the National Register/ }).check();
  await expect(bench.locator(".bench-trial")).toBeHidden();
  await bench.getByRole("radio", { name: "Yes", exact: true }).check();
  await bench.getByRole("radio", { name: "Supports the answer" }).check();
  await bench.getByRole("radio", { name: "No gap" }).check();
  await expect(bench.locator("[aria-live]")).toContainText("Needs legal verification");
  await expect(bench.getByText("The light passes all three.")).toHaveCount(0);
  await expect(bench.locator(".bench-trial")).toBeVisible();
  // Trying things here never touches the demo's own data.
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k !== "bayyin-motion"))).toEqual([]);
  await bench.getByRole("button", { name: "Put the record back" }).click();
  await expect(bench.locator('input[name="bench-2"]:checked')).toBeFocused();
  await expect(bench.locator(".bench-trial")).toBeHidden();
});

test("the moving landing page fits every width in both languages", async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: "no-preference" });
  for (const lang of ["en", "ar"])
    for (const width of [2560, 1440, 1024, 768, 360]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`/${lang}`);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${lang} at ${width}px`).toBeLessThanOrEqual(0);
    }
  await page.close();
});

test("the whole landing page can be reached by native scrolling", async ({ page }) => {
  await page.goto("/en");
  await page.keyboard.press("End");
  await expect(page.getByRole("link", { name: "Open the Namaa Commerce demo" })).toBeInViewport();
});

test("language switch keeps the page and the question", async ({ page }) => {
  await page.goto("/en/demo/assessment?q=VEN-01");
  await page.getByRole("link", { name: /العربية/ }).click();
  await expect(page).toHaveURL(/\/ar\/demo\/assessment\?q=VEN-01$/);
});

test("unknown addresses return 404", async ({ page }) => {
  for (const path of ["/nothing", "/en/nothing"]) {
    expect((await page.goto(path))?.status()).toBe(404);
    await expect(page.getByRole("link", { name: "Go to the landing page" })).toBeVisible();
  }
});

test("dialogs trap focus, close with Escape and return focus", async ({ page }) => {
  await page.goto("/en/demo");
  const trigger = page.getByRole("button", { name: "Demo data" });
  await trigger.click();
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(trigger).toBeFocused();

  await page.goto("/en/demo/findings");
  const add = page.getByRole("button", { name: "New finding" });
  await add.press("Enter");
  await expect(page.getByRole("dialog", { name: "New finding" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(add).toBeFocused();
});
