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

const PANELS = [
  ["top", "Make privacy readiness visible."],
  ["how", "The company says yes. Its procedure allows 45 days."],
  ["example", "Change the record"],
  ["all", "See which answers have gaps"],
  ["", "Fix the most important gaps first"],
  ["", "Open the full assessment"],
] as const;

/**
 * The page asks a worker whether there is a real graphics card. The test browser draws in software,
 * so the true answer here is no. This answers for the worker instead.
 */
const answerForGraphics = (page: Page, answer: boolean) =>
  page.addInitScript((data) => {
    window.Worker = class {
      onmessage: ((e: { data: boolean }) => void) | null = null;
      constructor() {
        setTimeout(() => this.onmessage?.({ data }), 50);
      }
      terminate() {}
    } as unknown as typeof Worker;
  }, answer);

const live = (page: Page) => page.locator('.scene[data-phase="film"]');
/** The pictures a visitor can see right now, by file name. */
const stillsOnScreen = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLImageElement>(".scene-still:not([data-off]) img, .flow-still")]
      .filter((img) => img.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && img.complete && img.naturalWidth > 1)
      .filter((img) => {
        const r = img.getBoundingClientRect();
        return r.bottom > 0 && r.top < innerHeight;
      })
      .map((img) => img.currentSrc.replace(/^.*\/(?:en|ar)-(?:wide|mid|pad|tall)-|\.webp$/g, "")),
  );
const jumpTo = (page: Page, y: number) => page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
const panelTops = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll(".panel-place")].map((el) => Math.ceil(el.getBoundingClientRect().top + window.scrollY)));

test("reduced motion gives every part of the story its own picture", async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  await answerForGraphics(page, true);
  await page.goto("/en");
  for (const [, title] of PANELS) {
    const heading = page.getByRole("heading", { name: title });
    await heading.scrollIntoViewIfNeeded();
    await expect(heading).toBeInViewport();
    const picture = page.locator(".panel", { has: heading }).locator(".flow-still");
    await picture.scrollIntoViewIfNeeded();
    await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBe(1080);
  }
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.locator(".scene")).toBeHidden();
  await expect(page.getByRole("button", { name: /motion/ })).toHaveCount(0);
  expect(await page.evaluate(() => document.getAnimations().filter((x) => x.effect?.getComputedTiming().iterations === Infinity).length)).toBe(0);
  await page.close();
});

test("without a graphics card each part rests on its own still", async ({ browser }) => {
  // The first browser really has none. In the second, asking for one is not possible at all.
  for (const canAsk of [true, false]) {
    const page = await browser.newPage({ reducedMotion: "no-preference" });
    if (!canAsk) await page.addInitScript(() => Reflect.deleteProperty(window, "OffscreenCanvas"));
    await page.goto("/en");
    const tops = await panelTops(page);
    for (const [i, still] of ["hall", "question-gap", "question-gap", "twenty", "steps", "door"].entries()) {
      await jumpTo(page, tops[i]!);
      await expect.poll(() => stillsOnScreen(page)).toEqual([still]);
      await expect(page.getByRole("heading", { name: PANELS[i]![1] })).toBeInViewport({ ratio: 1 });
    }
    // The stills answer to the visitor's change as the live scene does.
    await jumpTo(page, tops[2]!);
    for (const [conclusion, still] of [["needs-clarification", "question-open"], ["confirmed-gap", "question-gap"]] as const) {
      await page.getByLabel("Reviewer's conclusion").selectOption(conclusion);
      await expect.poll(() => stillsOnScreen(page)).toEqual([still]);
    }
    // Without a document, none hangs on the glass.
    await page.getByLabel("Linked document").selectOption("none");
    await expect.poll(() => stillsOnScreen(page)).toEqual(["question-gap-bare"]);
    await page.getByLabel("Linked document").selectOption("supports");
    await page.getByLabel("Reviewer's conclusion").selectOption("pending");
    await expect.poll(() => stillsOnScreen(page)).toEqual(["question-fading"]);
    await page.getByLabel("Reviewer's conclusion").selectOption("no-gap");
    await expect.poll(() => stillsOnScreen(page)).toEqual(["question-full"]);
    await expect(page.locator("canvas")).toHaveCount(0);
    await page.close();
  }
});

test("scrolling before the scene is ready never shows two pictures or stays dark", async ({ browser }) => {
  for (const [width, height] of [[1440, 900], [390, 844]] as const) {
    const page = await browser.newPage({ reducedMotion: "no-preference", viewport: { width, height } });
    await answerForGraphics(page, false);
    await page.goto("/en", { waitUntil: "networkidle" });
    const end = (await panelTops(page)).at(-1)!;
    const seen = await page.evaluate(async (last) => {
      const out: { y: number; pictures: number; strongest: number; words: boolean }[] = [];
      for (let y = 0; y <= last; y += 45) {
        window.scrollTo({ top: y, behavior: "instant" });
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        const shown = [...document.querySelectorAll<HTMLElement>(".scene-stills > div")].map((el) => Number(getComputedStyle(el).opacity)).filter((o) => o > 0);
        const words = [...document.querySelectorAll<HTMLElement>(".panel-copy")].some((el) => {
          const r = el.getBoundingClientRect();
          return Number(getComputedStyle(el).opacity) > 0.5 && !el.style.maskImage && r.top < innerHeight - 40 && r.bottom > 40;
        });
        out.push({ y, pictures: shown.length, strongest: Math.max(0, ...shown), words });
      }
      return out;
    }, end);
    expect(seen.filter((s) => s.pictures > 1)).toEqual([]);
    // One picture leaves into the dark before the next one comes. That moment is shorter than two steps of this loop.
    const dark = seen.map((s) => s.strongest < 0.1 && !s.words);
    expect(seen.filter((_, i) => dark[i] && dark[i + 1])).toEqual([]);
    await page.close();
  }
});

test("the second call to action lands on readable copy, not behind the picture", async ({ page }) => {
  for (const [width, height] of [[390, 844], [720, 450], [768, 1024], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    for (const [lang, title, cta] of [["en", PANELS[1][1], "See how it works"], ["ar", "تجيب الشركة بنعم، لكن إجراءها يتيح 45 يومًا", "شاهد طريقة العمل"]] as const) {
      await page.goto(`/${lang}`);
      await page.getByRole("link", { name: cta }).click();
      const heading = page.getByRole("heading", { name: title });
      await expect(heading).toBeInViewport({ ratio: 1 });
      await expect(page.locator(".panel:has(#how) .panel-copy")).toHaveCSS("opacity", "1");
      // On stacked layouts the picture has the upper part of the screen to itself.
      const picture = width < 1024 && height >= 600 ? height * 0.44 : 0;
      await expect.poll(async () => (await heading.boundingBox())!.y).toBeGreaterThanOrEqual(picture);
    }
  }
});

test("the live scene takes over on a graphics card, and only there", async ({ browser }) => {
  for (const card of [true, false]) {
    const page = await browser.newPage({ viewport: { width: 900, height: 700 }, reducedMotion: "no-preference" });
    if (card) await answerForGraphics(page, true);
    await page.goto("/en");
    if (card) {
      await expect(live(page)).toBeVisible({ timeout: 25_000 });
      await expect(page.locator(".scene canvas")).toHaveCount(1);
      await expect(page.locator(".scene-still")).toHaveCount(0);
    } else {
      // Longer than the page takes to find out and start.
      await page.waitForTimeout(2500);
      await expect(page.locator("canvas")).toHaveCount(0);
      expect(await stillsOnScreen(page)).toEqual(["hall"]);
    }
    await page.close();
  }
});

test("the page stays whole when the scene's code does not arrive", async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: "no-preference" });
  await answerForGraphics(page, true);
  let refused = 0;
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    const response = await route.fetch();
    if (!(await response.text()).includes("The scene could not be compiled")) return route.fulfill({ response });
    refused++;
    return route.abort();
  });
  await page.goto("/en");
  await expect.poll(() => refused, { timeout: 15_000 }).toBeGreaterThan(0);
  await page.waitForTimeout(500);
  await expect(page.getByRole("heading", { name: PANELS[0][1] })).toBeVisible();
  await expect(page.locator("[data-pose]")).toHaveCount(6);
  await expect(page.locator("canvas")).toHaveCount(0);
  expect(await stillsOnScreen(page)).toEqual(["hall"]);
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.close();
});

test("coming back from the demo shows the same place at once", async ({ page }) => {
  for (const [width, height] of [[1440, 900], [390, 844]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/en");
    await jumpTo(page, (await panelTops(page))[3]! + 10);
    const before = await page.evaluate(() => window.scrollY);
    await page.getByRole("link", { name: "See all 20 questions" }).click();
    await expect(page).toHaveURL(/\/demo\/assessment$/);
    await expect(page.locator("[data-pose]")).toHaveCount(0);
    await page.evaluate(() => {
      const seen: number[] = [];
      Object.assign(window, { seen });
      const look = () => {
        if (document.querySelector("[data-pose]")) seen.push(window.scrollY);
        requestAnimationFrame(look);
      };
      look();
    });
    await page.goBack();
    await expect(page.locator("[data-pose]")).toHaveCount(6);
    await page.waitForTimeout(500);
    const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
    expect(seen.length).toBeGreaterThan(5);
    expect(seen.filter((y) => Math.abs(y - before) > 2)).toEqual([]);
  }
});

test("coming back finds the place even after a link within the page was used", async ({ page }) => {
  for (const [width, height] of [[1440, 900], [390, 844]] as const)
    for (const byLink of [true, false]) {
      await page.setViewportSize({ width, height });
      await page.goto(byLink ? "/en" : "/en#how");
      if (byLink) await page.getByRole("link", { name: "See how it works" }).click();
      await expect(page.getByRole("heading", { name: PANELS[1][1] })).toBeInViewport({ ratio: 1 });
      if (byLink) await expect(page).toHaveURL(/\/en$/);
      await jumpTo(page, (await panelTops(page))[3]! + 10);
      await expect(page).toHaveURL(/\/en$/);
      const before = await page.evaluate(() => window.scrollY);
      await page.getByRole("link", { name: "See all 20 questions" }).click();
      await expect(page).toHaveURL(/\/demo\/assessment$/);
      await expect(page.locator("[data-pose]")).toHaveCount(0);
      await page.goBack();
      await expect(page.locator("[data-pose]")).toHaveCount(6);
      await page.waitForTimeout(500);
      expect(Math.abs((await page.evaluate(() => window.scrollY)) - before), `${width}, by link: ${byLink}`).toBeLessThanOrEqual(2);
    }
});

test("a changed list does not keep the old words over the picture", async ({ browser }) => {
  for (const [width, height] of [[390, 844], [768, 1024]] as const) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, reducedMotion: "no-preference" });
    await page.goto("/en");
    const tops = await panelTops(page);
    await jumpTo(page, tops[2]! + 5);
    const list = page.getByLabel("Linked document");
    await list.tap();
    await list.selectOption("partial");
    await expect(list).toBeFocused();
    const copy = page.locator(".panel:has(#example) .panel-copy");
    await jumpTo(page, tops[2]! + (tops[3]! - tops[2]!) * 0.75);
    await expect.poll(() => copy.evaluate((el) => el.style.maskImage)).toContain("linear-gradient");
    await jumpTo(page, tops[3]!);
    await expect(copy).toHaveCSS("opacity", "0");
    await page.close();
  }
});

test("the lists show their whole value and stay in place while the result changes", async ({ page }) => {
  for (const [width, height] of [[360, 640], [390, 844], [768, 1024], [834, 1194], [1024, 768], [1440, 900]] as const)
    for (const lang of ["en", "ar"]) {
      await page.setViewportSize({ width, height });
      await page.goto(`/${lang}#example`);
      const lists = page.locator(".panel:has(#example) select");
      const cut = await lists.evaluateAll((all) => all.flatMap((list) => {
        const pen = document.createElement("canvas").getContext("2d")!;
        const s = getComputedStyle(list);
        pen.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
        const room = list.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
        return [...(list as HTMLSelectElement).options].map((o) => o.text).filter((text) => pen.measureText(text).width > room);
      }));
      expect(cut, `${lang} at ${width}px`).toEqual([]);
      const top = () => lists.nth(1).evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
      const first = await top();
      for (const conclusion of ["confirmed-gap", "pending"])
        for (const shown of ["not-reviewed", "partial", "supports", "does-not-support", "none"]) {
          await lists.nth(1).selectOption(shown);
          await lists.nth(2).selectOption(conclusion);
          expect(Math.abs((await top()) - first), `${lang} at ${width}px, ${shown}, ${conclusion}`).toBeLessThan(1);
        }
    }
});

test("resizing a window or turning a tablet keeps the part being read", async ({ page }) => {
  for (const [from, to] of [[[768, 1024], [1024, 768]], [[1280, 720], [1920, 1080]], [[1440, 900], [1440, 700]]] as const) {
    await page.setViewportSize({ width: from[0], height: from[1] });
    await page.goto("/en");
    for (let i = 0; i < PANELS.length; i++) {
      const [there, back] = [{ width: to[0], height: to[1] }, { width: from[0], height: from[1] }];
      await jumpTo(page, (await panelTops(page))[i]! + 10);
      await page.waitForTimeout(100);
      const before = await page.evaluate(() => window.scrollY);
      await page.setViewportSize(there);
      await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - (await panelTops(page))[i]!), { message: `${from} to ${to}, part ${i}` }).toBeLessThan(25);
      await page.setViewportSize(back);
      await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThanOrEqual(2);
    }
  }
});

test("turning a phone keeps the part being read, and turning it back the exact place", async ({ page }) => {
  for (const lang of ["en", "ar"])
    for (const i of [1, 2, 3, 4]) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`/${lang}`);
      await jumpTo(page, (await panelTops(page))[i]! + 15);
      await page.waitForTimeout(100);
      const before = await page.evaluate(() => window.scrollY);
      await page.setViewportSize({ width: 844, height: 390 });
      await expect(page.locator(".panel h1, .panel h2").nth(i)).toBeInViewport({ ratio: 1 });
      await page.setViewportSize({ width: 390, height: 844 });
      await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThanOrEqual(2);
    }
});

test("the menu closes after a link on the same page, and with Escape", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en");
  const menu = page.locator("header details");
  const summary = menu.locator("summary");
  await summary.click();
  await page.keyboard.press("Escape");
  await expect(menu).not.toHaveAttribute("open");
  await expect(summary).toBeFocused();
  await summary.click();
  await menu.getByRole("link", { name: "Product" }).click();
  await expect(menu).not.toHaveAttribute("open");
  await expect(page.getByRole("heading", { name: PANELS[2][1] })).toBeInViewport({ ratio: 1 });
});

test("losing the graphics card brings the stills back", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 900, height: 700 }, reducedMotion: "no-preference" });
  await answerForGraphics(page, true);
  await page.goto("/en");
  await expect(live(page)).toBeVisible({ timeout: 25_000 });
  await page.locator(".scene canvas").evaluate((c: HTMLCanvasElement) => c.getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext());
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect.poll(() => stillsOnScreen(page)).toEqual(["hall"]);
  await page.close();
});

test("the landing page prints as dark text on white paper", async ({ page }) => {
  for (const lang of ["en", "ar"]) {
    await page.emulateMedia({ media: "screen" });
    await page.goto(`/${lang}`);
    const scene = page.locator(".scene");
    await expect(scene).toBeVisible();
    await page.emulateMedia({ media: "print" });
    await expect(scene).toBeHidden();
    await expect(page.locator(".flow-still").filter({ visible: true })).toHaveCount(0);
    await expect(page.locator('a[href="#main"]')).toBeHidden();
    // Panels that are off screen are faded out, but paper shows them all.
    expect(await page.locator(".panel-copy").evaluateAll((all) => all.map((el) => getComputedStyle(el).opacity))).toEqual(Array(6).fill("1"));
    expect(await page.locator(".panel-copy").evaluateAll((all) => all.map((el) => getComputedStyle(el).maskImage))).toEqual(Array(6).fill("none"));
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
  const page = await browser.newPage({ viewport: { width: 900, height: 700 }, reducedMotion: "no-preference" });
  await answerForGraphics(page, true);
  await page.goto("/en");
  const pause = page.getByRole("button", { name: "Pause motion" });
  await expect(pause).toBeVisible({ timeout: 25_000 });
  const frame = async () => (await page.locator(".scene canvas").screenshot()).toString("base64");
  // The scene comes alive slowly, so the first difference may take a moment.
  const first = await frame();
  await expect.poll(async () => (await frame()) !== first, { timeout: 15_000 }).toBe(true);
  await pause.focus();
  await page.keyboard.press("Enter");
  const play = page.getByRole("button", { name: "Play motion" });
  await expect(play).toBeFocused();
  // It slows to a stop instead of freezing.
  await expect.poll(async () => { const now = await frame(); await page.waitForTimeout(500); return now === (await frame()); }, { timeout: 15_000 }).toBe(true);
  const still = await frame();
  await page.waitForTimeout(2000);
  expect(await frame()).toBe(still);
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations === Infinity).length)).toBe(0);
  await page.reload();
  await expect(play).toBeVisible({ timeout: 25_000 });
  await page.close();
});

test("the visitor's change to the record follows the rules and is never saved", async ({ page }) => {
  await page.goto("/en#example");
  const panel = page.locator(".panel:has(#example)");
  await expect(panel).toContainText("Do you verify, log and answer individuals' requests within 30 days?");
  const [answer, shown, found] = [panel.getByLabel("Company's answer"), panel.getByLabel("Linked document"), panel.getByLabel("Reviewer's conclusion")];
  const result = panel.locator("[aria-live]").first();
  const reset = panel.getByRole("button", { name: "Put the record back" });
  await expect(result).toHaveText("Confirmed gapThe answer is yes, but the document does not support it.");
  await expect(reset).toHaveCount(0);

  await shown.selectOption("supports");
  await found.selectOption("no-gap");
  await expect(result).toHaveText("Supported by evidenceThe answer, the document and the reviewer agree.");
  await found.selectOption("pending");
  await expect(result).toHaveText("Awaiting reviewThe document supports the answer, but the reviewer has not concluded.");
  // Without a document the reviewer can no longer clear the answer.
  await found.selectOption("no-gap");
  await shown.selectOption("none");
  await expect(found).toHaveValue("pending");
  await expect(found.locator('option[value="no-gap"]')).toHaveCount(0);
  await expect(result).toHaveText("No supporting evidenceNo document is linked to this answer.");
  await found.selectOption("confirmed-gap");
  await expect(result).toHaveText("Confirmed gapThe reviewer recorded a confirmed gap.");

  // Seen from above, the company's own record has not moved.
  await expect(page.locator(".panel:has(#all)")).toContainText("Confirmed gap: 4");
  await expect(page.locator(".panel:has(#all)")).toContainText("Supported by evidence: 4");

  // The same with the keyboard, which is also how the way back is found.
  await answer.focus();
  await page.keyboard.press("ArrowDown");
  await expect(answer).toHaveValue("partial");
  await expect(result).toContainText("The reviewer recorded a confirmed gap.");
  await reset.focus();
  await page.keyboard.press("Enter");
  await expect(answer).toBeFocused();
  await expect(answer).toHaveValue("yes");
  await expect(result).toContainText("Confirmed gap");
  await expect(reset).toHaveCount(0);
  expect(await page.evaluate(async () => [Object.keys(localStorage), Object.keys(sessionStorage), (await indexedDB.databases()).map((d) => d.name), document.cookie])).toEqual([[], [], [], ""]);
});

test("the moving landing page is accessible and fits every width in both languages", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "no-preference" });
  const page = await context.newPage();
  for (const lang of ["en", "ar"])
    for (const width of [2560, 1440, 1024, 768, 360]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`/${lang}`);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${lang} at ${width}px`).toBeLessThanOrEqual(0);
      const clipped = await page.locator(".panel-box").evaluateAll((boxes) =>
        boxes.filter((box) => box.getBoundingClientRect().height > innerHeight + 1 || box.firstElementChild!.getBoundingClientRect().top < box.getBoundingClientRect().top).length);
      expect(clipped, `${lang} panels taller than the screen at ${width}px`).toBe(0);
      if (width !== 1440 && width !== 360) continue;
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      expect(violations.map((v) => v.id), `axe, ${lang} at ${width}px`).toEqual([]);
    }
  await context.close();
});

test("the landing page is complete without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, reducedMotion: "no-preference" });
  const page = await context.newPage();
  await page.goto("/en");
  for (const [, title] of PANELS) await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.locator(".flow-still").filter({ visible: true })).toHaveCount(6);
  await expect(page.locator(".scene")).toBeHidden();
  await context.close();
});

test("scrolling past either end shows ink behind the landing page, and paper behind the demo", async ({ page }) => {
  const behind = () => page.evaluate(() => {
    const [root, body] = [document.documentElement, document.body].map((el) => getComputedStyle(el).backgroundColor);
    return root === "rgba(0, 0, 0, 0)" ? body : root;
  });
  await page.goto("/en");
  expect(await behind()).toBe("rgb(14, 26, 31)");
  await page.goto("/en/demo");
  expect(await behind()).not.toBe("rgb(14, 26, 31)");
});

test("the whole landing page can be reached by native scrolling", async ({ page }) => {
  await page.goto("/en");
  await page.keyboard.press("End");
  await expect(page.getByRole("link", { name: "Source on GitHub" })).toBeInViewport();
});

test("the keyboard reaches everything on the landing page, and the focus is always visible", async ({ browser }) => {
  for (const [width, height] of [[1440, 900], [390, 844]] as const) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "no-preference" });
    await page.goto("/en");
    const last = page.getByRole("contentinfo").getByRole("link").last();
    const passed: string[] = [];
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press("Tab");
      const focused = page.locator(":focus");
      await expect(focused).toBeInViewport({ ratio: 1 });
      await expect(focused).toBeVisible();
      await expect.poll(() => focused.evaluate((el) => {
        const copy = el.closest<HTMLElement>(".panel-copy");
        return !copy || (getComputedStyle(copy).opacity === "1" && !copy.style.maskImage);
      })).toBe(true);
      passed.push(await focused.evaluate((el) => el.closest("[data-pose]")?.querySelector("h1, h2")?.textContent ?? ""));
      if (await last.evaluate((el) => el === document.activeElement)) break;
    }
    await expect(last).toBeFocused();
    for (const i of [0, 2, 3, 5]) expect(passed).toContain(PANELS[i]![1]);
    await page.close();
  }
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
