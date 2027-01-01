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

// Every page here draws a live scene on the processor, several at a time.
test.setTimeout(90_000);

const PARTS = ["hero", "word", "claim", "gap", "record", "above", "within", "plan", "end"] as const;
const TITLES = {
  hero: "Make privacy readiness visible.",
  word: "Bayyin means clear.",
  claim: "The company says yes.",
  gap: "Its procedure allows 45 days.",
  record: "Change the record",
  above: "See which answers have gaps",
  within: "11 still need work.",
  plan: "Fix the most important gaps first",
  end: "Open the full assessment",
} as const;

/** A browser that says it cannot draw the scene, as one without WebGL does. */
const withoutWebGL = (page: Page) =>
  page.addInitScript(() => {
    window.Worker = class {
      onmessage: ((e: { data: null }) => void) | null = null;
      onerror = null;
      constructor() {
        setTimeout(() => this.onmessage?.({ data: null }), 50);
      }
      terminate() {}
    } as unknown as typeof Worker;
  });
/** What happens to the one file that holds the live scene. Resolves when it is asked for. */
const onSceneCode = (page: Page, act: "refuse" | "hold") =>
  new Promise<void>((asked) => {
    void page.route(/\/_next\/static\/.*\.js/, async (route) => {
      const response = await route.fetch();
      if (!(await response.text()).includes("uCalm")) return route.fulfill({ response });
      asked();
      if (act === "refuse") await route.abort();
    });
  });
const html = (page: Page) => page.locator("html");
const isLive = (page: Page) => expect(html(page)).toHaveAttribute("data-scene", "live", { timeout: 25_000 });
/** The pictures a visitor can see right now, by the part they belong to. */
const stillsOnScreen = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLImageElement>(".still img")]
      .filter((img) => img.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && img.complete && img.naturalWidth > 1)
      .filter((img) => {
        const r = img.getBoundingClientRect();
        return r.bottom > 1 && r.top < innerHeight - 1;
      })
      .map((img) => img.currentSrc.replace(/^.*\/(?:en|ar)-[a-z]+-|\.webp$/g, "")),
  );
const jumpTo = (page: Page, y: number) => page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
/** Where each part comes to rest. */
const places = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll(".part-place")].map((el) => Math.ceil(el.getBoundingClientRect().top + window.scrollY)));
const at = (part: (typeof PARTS)[number]) => PARTS.indexOf(part);

test("reduced motion gives every part of the story one picture, and nothing moves", async ({ browser }) => {
  for (const [width, height] of [[1440, 900], [390, 844], [844, 390]] as const) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
    await page.goto("/en");
    for (const part of PARTS) {
      const box = page.locator(`[data-part="${part}"]`);
      await box.locator(".still").scrollIntoViewIfNeeded();
      await expect.poll(() => box.locator(".still img").evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(500);
      const heading = page.getByRole("heading", { name: TITLES[part] });
      await heading.scrollIntoViewIfNeeded();
      await expect(heading).toBeInViewport({ ratio: 0.98 });
      await expect(box.locator(".words")).toHaveCSS("opacity", "1");
    }
    await expect(page.locator(".scene canvas")).toHaveCount(0);
    await expect(page.locator(".scene")).toBeHidden();
    await expect(page.getByRole("button", { name: /motion/ })).toHaveCount(0);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    await page.close();
  }
});

test("without WebGL each part rests on its own still, and words and picture change at once", async ({ browser }) => {
  for (const [width, height] of [[1440, 900], [390, 844]] as const) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "no-preference" });
    await withoutWebGL(page);
    await page.goto("/en");
    await expect(html(page)).toHaveAttribute("data-scene", "stills");
    const tops = await places(page);
    for (const [i, part] of PARTS.entries()) {
      await jumpTo(page, tops[i]!);
      await expect.poll(() => stillsOnScreen(page)).toEqual([part === "record" ? "record-bare" : part]);
      await expect(page.getByRole("heading", { name: TITLES[part] })).toBeInViewport({ ratio: 0.98 });
    }
    // Between two parts there is still exactly one picture, and its words are either there or not.
    for (let y = 0; y <= tops.at(-1)!; y += Math.round(height / 6)) {
      await jumpTo(page, y);
      const now = await page.evaluate(async () => {
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        return { shown: document.querySelectorAll(".part[data-shown]").length, words: [...document.querySelectorAll(".words")].map((el) => getComputedStyle(el).opacity).sort().join("") };
      });
      expect(now, `at ${y}`).toEqual({ shown: 1, words: "000000001" });
    }
    // They belong to their own part and never lie over another one.
    await jumpTo(page, tops[at("gap")]!);
    await expect(page.locator(".record-pages")).toBeHidden();

    // The three pages answer to the visitor's change as the live scene does.
    await jumpTo(page, tops[at("record")]!);
    const pages = page.locator(".record-pages");
    const drawn = () => pages.locator("canvas").evaluateAll((all) => all.map((c) => (c as HTMLCanvasElement).toDataURL()));
    await expect.poll(async () => (await drawn()).length).toBe(3);
    const first = await drawn();
    await page.getByLabel("Linked document").selectOption("supports");
    await page.getByLabel("Reviewer's conclusion").selectOption("no-gap");
    await expect(pages).toHaveAttribute("data-kind", "full");
    await expect.poll(async () => (await drawn())[2] === first[2]).toBe(false);
    await expect(page.locator(".scene canvas")).toHaveCount(0);
    await page.close();
  }
});

test("scrolling before the scene is ready never shows two pictures or stays dark", async ({ browser }) => {
  for (const [width, height] of [[1440, 900], [390, 844]] as const) {
    const page = await browser.newPage({ reducedMotion: "no-preference", viewport: { width, height } });
    const asked = onSceneCode(page, "hold");
    await page.goto("/en", { waitUntil: "domcontentloaded" });
    await asked;
    await expect(html(page)).toHaveAttribute("data-scene", "loading");
    const end = (await places(page)).at(-1)!;
    const seen = await page.evaluate(async (last) => {
      const out: { y: number; pictures: number; strongest: number }[] = [];
      for (let y = 0; y <= last; y += 60) {
        window.scrollTo({ top: y, behavior: "instant" });
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        const shown = [...document.querySelectorAll<HTMLElement>(".still")].filter((el) => el.checkVisibility({ visibilityProperty: true })).map((el) => Number(getComputedStyle(el).opacity));
        out.push({ y, pictures: shown.length, strongest: Math.max(0, ...shown) });
      }
      return out;
    }, end);
    expect(seen.filter((s) => s.pictures !== 1 || s.strongest < 0.5)).toEqual([]);
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await page.close();
  }
});

test("the second call to action lands on readable words, clear of the page beside them", async ({ page }) => {
  for (const [width, height] of [[390, 844], [360, 640], [720, 450], [768, 1024], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    for (const [lang, title, cta] of [["en", TITLES.claim, "See how it works"], ["ar", "تجيب الشركة بنعم.", "شاهد طريقة العمل"]] as const) {
      await page.goto(`/${lang}`);
      await page.getByRole("link", { name: cta }).click();
      const heading = page.getByRole("heading", { name: title });
      await expect(heading).toBeInViewport({ ratio: 0.98 });
      await expect(page.locator('[data-part="claim"] .words')).toHaveCSS("opacity", "1");
      // In an upright window the page has the upper part of the screen to itself.
      if (width < height) await expect.poll(async () => (await heading.boundingBox())!.y).toBeGreaterThanOrEqual(height * 0.6);
    }
  }
});

test("the live scene takes over from its own first frame, also without a graphics card", async ({ browser }) => {
  // The test browser draws on the processor. That is exactly the visitor the page must not leave with stills.
  const page = await browser.newPage({ viewport: { width: 900, height: 700 }, reducedMotion: "no-preference" });
  await page.goto("/en");
  expect(await stillsOnScreen(page)).toEqual(["hero"]);
  await isLive(page);
  await expect(page.locator(".scene canvas")).toHaveCount(1);
  await expect.poll(() => stillsOnScreen(page)).toEqual([]);
  const tops = await places(page);
  for (const [i, part] of PARTS.entries()) {
    await jumpTo(page, tops[i]!);
    await expect(page.locator(`[data-part="${part}"] .words`)).toHaveCSS("opacity", "1");
    await expect(page.getByRole("heading", { name: TITLES[part] })).toBeInViewport({ ratio: 0.98 });
  }
  await page.close();
});

test("the page stays whole when the scene's code does not arrive", async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: "no-preference" });
  const asked = onSceneCode(page, "refuse");
  await page.goto("/en");
  await asked;
  await expect(html(page)).toHaveAttribute("data-scene", "stills");
  await expect(page.getByRole("heading", { name: TITLES.hero })).toBeVisible();
  await expect(page.locator(".part")).toHaveCount(PARTS.length);
  await expect(page.locator(".scene canvas")).toHaveCount(0);
  expect(await stillsOnScreen(page)).toEqual(["hero"]);
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.close();
});

test("coming back from the demo shows the same place at once", async ({ page }) => {
  for (const [width, height] of [[1440, 900], [390, 844]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/en");
    await jumpTo(page, (await places(page))[at("above")]! + 10);
    const before = await page.evaluate(() => window.scrollY);
    await page.getByRole("link", { name: "See all 20 questions" }).click();
    await expect(page).toHaveURL(/\/demo\/assessment$/);
    await expect(page.locator("[data-part]")).toHaveCount(0);
    await page.evaluate(() => {
      const seen: number[] = [];
      Object.assign(window, { seen });
      const look = () => {
        if (document.querySelector("[data-part]")) seen.push(window.scrollY);
        requestAnimationFrame(look);
      };
      look();
    });
    await page.goBack();
    await expect(page.locator("[data-part]")).toHaveCount(PARTS.length);
    await expect(page.locator('[data-part="above"] .words')).toHaveCSS("opacity", "1");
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
      await expect(page.getByRole("heading", { name: TITLES.claim })).toBeInViewport({ ratio: 0.98 });
      if (byLink) await expect(page).toHaveURL(/\/en$/);
      await jumpTo(page, (await places(page))[at("above")]! + 10);
      await expect(page).toHaveURL(/\/en$/);
      const before = await page.evaluate(() => window.scrollY);
      await page.getByRole("link", { name: "See all 20 questions" }).click();
      await expect(page).toHaveURL(/\/demo\/assessment$/);
      await expect(page.locator("[data-part]")).toHaveCount(0);
      await page.goBack();
      await expect(page.locator("[data-part]")).toHaveCount(PARTS.length);
      await page.waitForTimeout(500);
      expect(Math.abs((await page.evaluate(() => window.scrollY)) - before), `${width}, by link: ${byLink}`).toBeLessThanOrEqual(2);
    }
});

test("a changed list does not keep the old words over the picture", async ({ browser }) => {
  for (const [width, height] of [[390, 844], [768, 1024]] as const) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, reducedMotion: "no-preference" });
    await page.goto("/en");
    const tops = await places(page);
    await jumpTo(page, tops[at("record")]! + 5);
    const words = page.locator('[data-part="record"] .words');
    await expect(words).toHaveCSS("opacity", "1");
    const list = page.getByLabel("Linked document");
    await list.tap();
    await list.selectOption("partial");
    await expect(list).toBeFocused();
    await jumpTo(page, tops[at("above")]!);
    await expect(words).toHaveCSS("opacity", "0");
    await expect(page.locator('[data-part="above"] .words')).toHaveCSS("opacity", "1");
    await page.close();
  }
});

for (const [width, height] of [[360, 640], [390, 844], [768, 1024], [834, 1194], [1024, 768], [1440, 900]] as const)
  for (const lang of ["en", "ar"])
    test(`the lists show their whole value and stay in place while the result changes, ${lang} at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto(`/${lang}#example`);
    const lists = page.locator('[data-part="record"] select');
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
    });

test("resizing a window or turning a tablet keeps the part being read", async ({ page }) => {
  await withoutWebGL(page);
  for (const [from, to] of [[[768, 1024], [1024, 768]], [[1280, 720], [1920, 1080]], [[1440, 900], [1440, 700]]] as const) {
    await page.setViewportSize({ width: from[0], height: from[1] });
    await page.goto("/en");
    for (const [i, part] of PARTS.entries()) {
      const [there, back] = [{ width: to[0], height: to[1] }, { width: from[0], height: from[1] }];
      await jumpTo(page, (await places(page))[i]! + 10);
      await page.waitForTimeout(100);
      const before = await page.evaluate(() => window.scrollY);
      await page.setViewportSize(there);
      await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - (await places(page))[i]!), { message: `${from} to ${to}, ${part}` }).toBeLessThan(25);
      await page.setViewportSize(back);
      await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThanOrEqual(2);
    }
  }
});

test("turning a phone keeps the part being read, and turning it back the exact place", async ({ page }) => {
  await withoutWebGL(page);
  for (const lang of ["en", "ar"])
    for (const part of ["word", "gap", "record", "above", "plan"] as const) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`/${lang}`);
      await jumpTo(page, (await places(page))[at(part)]! + 15);
      await page.waitForTimeout(100);
      const before = await page.evaluate(() => window.scrollY);
      await page.setViewportSize({ width: 844, height: 390 });
      await expect(page.locator(`[data-part="${part}"] h2`)).toBeInViewport({ ratio: 0.98 });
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
  await expect(page.getByRole("heading", { name: TITLES.record })).toBeInViewport({ ratio: 0.98 });
});

test("losing the graphics card brings the stills back, and a returned one the scene", async ({ browser }) => {
  for (const returns of [true, false]) {
    const page = await browser.newPage({ viewport: { width: 900, height: 700 }, reducedMotion: "no-preference" });
    await page.goto("/en");
    await isLive(page);
    await page.locator(".scene canvas").evaluate((c: HTMLCanvasElement) => {
      const card = c.getContext("webgl2")!.getExtension("WEBGL_lose_context")!;
      Object.assign(window, { card });
      card.loseContext();
    });
    await expect.poll(() => stillsOnScreen(page)).toEqual(["hero"]);
    if (returns) {
      await page.evaluate(() => (window as unknown as { card: WEBGL_lose_context }).card.restoreContext());
      await isLive(page);
      await expect.poll(() => stillsOnScreen(page)).toEqual([]);
    } else {
      await expect(html(page)).toHaveAttribute("data-scene", "stills", { timeout: 10_000 });
      await jumpTo(page, (await places(page))[at("plan")]!);
      await expect.poll(() => stillsOnScreen(page)).toEqual(["plan"]);
    }
    await page.close();
  }
});

test("the landing page prints as dark text on white paper", async ({ page }) => {
  for (const lang of ["en", "ar"]) {
    await page.emulateMedia({ media: "screen" });
    await page.goto(`/${lang}`);
    const scene = page.locator(".scene");
    await expect(scene).toBeVisible();
    await page.emulateMedia({ media: "print" });
    await expect(scene).toBeHidden();
    await expect(page.locator(".still, .record-pages").filter({ visible: true })).toHaveCount(0);
    await expect(page.locator('a[href="#main"]')).toBeHidden();
    // Parts that are off screen are faded out, but paper shows them all.
    expect(await page.locator(".words").evaluateAll((all) => all.map((el) => getComputedStyle(el).opacity))).toEqual(Array(PARTS.length).fill("1"));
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
  const panel = page.locator('[data-part="record"]');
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
  const key = page.locator('[data-part="above"] .story-key li');
  await expect(key.filter({ hasText: "Confirmed gap" })).toHaveText(/^4\s*Confirmed gap$/);
  await expect(key.filter({ hasText: "Supported by evidence" })).toHaveText(/^4\s*Supported by evidence$/);

  // The same with the keyboard, which is also how the way back is found.
  await answer.focus();
  await page.keyboard.press("ArrowDown");
  await expect(answer).toHaveValue("partial");
  // The reviewer concluded on another answer, so the changed one is open again.
  await expect(found).toHaveValue("pending");
  await expect(result).toContainText("No document is linked to this answer.");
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
    for (const [width, height] of [[2560, 800], [1440, 800], [1024, 800], [768, 800], [360, 800], [1280, 624], [1100, 620]] as const) {
      await page.setViewportSize({ width, height });
      await page.goto(`/${lang}`);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${lang} at ${width}px`).toBeLessThanOrEqual(0);
      // Words keep inside their screen, and none of them is smaller than 12 pixels.
      const faults = await page.locator(".part").evaluateAll((parts) => parts.flatMap((part) => {
        const box = part.querySelector(".part-box")!.getBoundingClientRect();
        return [...part.querySelectorAll<HTMLElement>(".words :is(h1, h2, p, li, a, button, select, label)")]
          .filter((el) => !el.closest(".sr-only") && el.getBoundingClientRect().width > 2)
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return r.top < box.top - 1 || r.bottom > box.bottom + 1 || r.left < -1 || r.right > innerWidth + 1 || parseFloat(getComputedStyle(el).fontSize) < 12;
          })
          .map((el) => `${part.getAttribute("data-part")}: ${el.textContent?.slice(0, 40)}`);
      }));
      expect(faults, `${lang} at ${width}px`).toEqual([]);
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
  for (const title of Object.values(TITLES)) await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(page.locator(".still").filter({ visible: true })).toHaveCount(PARTS.length);
  await expect(page.locator(".scene")).toBeHidden();
  // Lists that cannot do anything are not offered, and nothing lies over the picture of the record.
  await expect(page.getByLabel("Company's answer")).toBeHidden();
  await expect(page.locator('[data-part="record"] .question-fixed')).toBeVisible();
  for (const [width, height] of [[3440, 1000], [1280, 720], [320, 640]] as const) {
    await page.setViewportSize({ width, height });
    const [picture, title] = await Promise.all([page.locator('[data-part="record"] .still').boundingBox(), page.getByRole("heading", { name: TITLES.record }).boundingBox()]);
    expect(title!.y, `${width}x${height}`).toBeGreaterThanOrEqual(picture!.y + picture!.height - 1);
  }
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
      await expect(focused).toBeInViewport({ ratio: 0.98 });
      await expect(focused).toBeVisible();
      await expect.poll(() => focused.evaluate((el) => {
        const copy = el.closest<HTMLElement>(".words");
        return !copy || getComputedStyle(copy).opacity === "1";
      })).toBe(true);
      passed.push(await focused.evaluate((el) => el.closest("[data-part]")?.querySelector("h1, h2")?.textContent ?? ""));
      if (await last.evaluate((el) => el === document.activeElement)) break;
    }
    await expect(last).toBeFocused();
    for (const part of ["hero", "record", "above", "end"] as const) expect(passed).toContain(TITLES[part]);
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
