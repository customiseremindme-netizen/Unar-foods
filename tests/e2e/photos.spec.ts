import { expect, test, type CDPSession, type Locator, type Page } from "@playwright/test";

/**
 * Photos are there at once: ready-made sizes with plain addresses, a small copy while the
 * sharp one arrives, and neighbours fetched before they are needed.
 */
const DRY = "/products/banana-chewy-dry-fruits-seeds";
const SHARP = /\/photo\/(640|828|1200|1920)\//;

const viewerOf = (page: Page) => page.getByRole("dialog", { name: /Banana Chewy/ });

/** How wide the file of the photo in the middle of the strip is; 0 if there is nothing to see. */
async function photoOnShow(strip: Locator) {
  return strip.evaluate((el) => {
    const middle = el.getBoundingClientRect().left + el.clientWidth / 2;
    const shown = [...el.querySelectorAll("img")].filter((img) => {
      const box = img.getBoundingClientRect();
      return img.complete && img.naturalWidth > 0 && box.width > 200 && box.left < middle && box.right > middle;
    });
    return Math.max(0, ...shown.map((img) => Number(img.currentSrc.match(/\/photo\/(\d+)\//)?.[1])));
  });
}

async function openViewer(page: Page) {
  await page.getByRole("button", { name: /Open full-screen view/ }).click();
  const viewer = viewerOf(page);
  await expect(viewer).toBeVisible();
  return { viewer, strip: viewer.locator("div.snap-x").first() };
}

test("each photo size has a plain address that browsers keep; other addresses are refused", async ({ request }) => {
  const photo = "images/products/dry-fruits-seeds/01-main-hero-pouch.webp";
  const res = await request.get(`/photo/256/${photo}`);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toBe("image/webp");
  expect(res.headers()["cache-control"]).toMatch(/^public, max-age=\d+/);
  expect((await res.body()).length).toBeLessThan(25_000);
  const again = await request.get(`/photo/256/${photo}`, { headers: { "if-none-match": res.headers()["etag"]! } });
  expect(again.status()).toBe(304);
  for (const bad of [`/photo/257/${photo}`, `/photo/0/${photo}`, "/photo/256/images/%2e%2e/secret.webp", "/photo/256/api/x.webp", "/photo/256/00000000-0000-4000-8000-000000000000.webp"]) {
    expect((await request.get(bad)).status(), bad).toBe(404);
  }
});

test("a photo is never an empty box, even while the sharp one is still on its way", async ({ page }) => {
  await page.goto(DRY);
  await expect(page.getByRole("group", { name: "Product images" }).locator("img").last()).toHaveJSProperty("complete", true);
  // From now on every sharp photo takes far too long.
  await page.route(SHARP, async (route) => {
    await new Promise((done) => setTimeout(done, 20_000));
    await route.abort().catch(() => undefined);
  });
  const { viewer, strip } = await openViewer(page);
  for (const n of [4, 3]) {
    await viewer.getByRole("button", { name: new RegExp(`^Image ${n}:`) }).click();
    await expect(viewer).toContainText(`${n} / 5`);
    await expect.poll(() => photoOnShow(strip), { timeout: 1000 }).toBe(256);
  }
});

test("keyboard: the photos on the page can be reached and turned", async ({ page }) => {
  await page.goto(DRY);
  const photos = page.getByRole("group", { name: /^Photos of/ });
  await photos.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("[aria-live=polite]").first()).toContainText("Image 2 of 5");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("[aria-live=polite]").first()).toContainText("Image 5 of 5");
  await expect.poll(() => photos.evaluate((el) => Math.round((el.scrollLeft / el.clientWidth) * 100) / 100)).toBe(4);
});

test("computer: arrows, wheel, click to zoom and dragging in the viewer", async ({ page }) => {
  await page.goto(DRY);
  const { viewer, strip } = await openViewer(page);
  const zoomOf = () => strip.evaluate((el) => Math.max(...[...el.querySelectorAll<HTMLElement>("div[style*='scale']")].map((d) => new DOMMatrix(getComputedStyle(d).transform).a), 1));
  // All photos are fetched ahead once the first is there.
  await expect.poll(() => strip.locator("img[sizes]").evaluateAll((imgs) => imgs.filter((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth).length)).toBe(5);
  await viewer.getByRole("button", { name: "Next image" }).click();
  await expect(viewer).toContainText("2 / 5");
  await expect.poll(() => strip.evaluate((el) => Math.round((el.scrollLeft / el.clientWidth) * 100) / 100)).toBe(1);
  const box = (await strip.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.click(x + 60, y + 40);
  await expect.poll(zoomOf).toBeCloseTo(2, 1);
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -200);
  await expect.poll(zoomOf).toBeGreaterThan(2.5);
  // Dragging moves the photo, not the strip.
  await page.mouse.down();
  await page.mouse.move(x - 120, y, { steps: 5 });
  await page.mouse.up();
  await expect(viewer).toContainText("2 / 5");
  await expect.poll(zoomOf).toBeGreaterThan(2.5);
  // Another photo starts at its normal size; closing leaves the page on the last photo seen.
  await viewer.getByRole("button", { name: "Next image" }).click();
  await expect(viewer).toContainText("3 / 5");
  await expect.poll(zoomOf).toBe(1);
  await page.keyboard.press("Escape");
  await expect(viewer).toHaveCount(0);
  await expect(page.locator("[aria-live=polite]").first()).toContainText("Image 3 of 5");
});

test.describe("phone @mobile", () => {
  type Spot = { x: number; y: number };

  /** Real touch events, so the browser itself does the scrolling, as on a phone. */
  async function fingers(cdp: CDPSession, steps: Spot[][]) {
    for (const [i, spots] of steps.entries()) {
      await cdp.send("Input.dispatchTouchEvent", { type: i ? "touchMove" : "touchStart", touchPoints: spots.map((s, id) => ({ ...s, id })) });
      await new Promise((done) => setTimeout(done, 8));
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }
  const STEPS = [...Array(13).keys()].map((i) => i / 12);
  const swipe = (cdp: CDPSession, at: Spot, distance: number) => fingers(cdp, STEPS.map((t) => [{ x: at.x + distance * t, y: at.y }]));
  /** Two fingers moving apart (or together), `from` and `to` pixels from the middle. */
  const pinch = (cdp: CDPSession, at: Spot, from: number, to: number) =>
    fingers(cdp, STEPS.map((t) => [-1, 1].map((side) => ({ x: at.x + side * (from + (to - from) * t), y: at.y }))));

  test("a swipe made before the scripts have loaded is kept @mobile", async ({ page }) => {
    let release = () => {};
    const ready = new Promise<void>((done) => (release = done));
    await page.route("**/_next/static/chunks/**", async (route) => {
      await ready;
      await route.continue();
    });
    await page.goto(DRY, { waitUntil: "commit" });
    const stage = page.locator("main div.snap-x").first();
    const box = (await stage.boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    await swipe(cdp, { x: Math.round(box.x + box.width * 0.9), y: Math.round(box.y + box.height / 4) }, -270);
    await expect.poll(() => stage.evaluate((el) => Math.round((el.scrollLeft / el.clientWidth) * 100) / 100)).toBe(1);
    release();
    await expect(page.locator("[aria-live=polite]").first()).toContainText("Image 2 of 5");
    await expect.poll(() => stage.evaluate((el) => Math.round((el.scrollLeft / el.clientWidth) * 100) / 100)).toBe(1);
  });

  test("photos follow the finger, and two fingers zoom @mobile", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(DRY);
    const cdp = await page.context().newCDPSession(page);
    const live = page.locator("[aria-live=polite]").first();
    const stage = page.locator("main div.snap-x").first();
    const middleOf = async (l: Locator) => {
      const b = (await l.boundingBox())!;
      return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) };
    };

    // Swipe on the page itself, then tap the photo to open it full screen.
    await expect(live).toContainText("Image 1 of 5");
    await swipe(cdp, await middleOf(stage), -180);
    await expect(live).toContainText("Image 2 of 5");
    await page.waitForTimeout(400);
    await page.touchscreen.tap((await middleOf(stage)).x, (await middleOf(stage)).y);
    const viewer = viewerOf(page);
    const strip = viewer.locator("div.snap-x").first();
    await expect(viewer).toContainText("2 / 5");
    await expect.poll(() => photoOnShow(strip), { timeout: 1000 }).toBeGreaterThanOrEqual(828);

    const at = await middleOf(strip);
    for (const n of [3, 4, 5]) {
      await swipe(cdp, at, -180);
      await expect(viewer).toContainText(`${n} / 5`);
      expect(await photoOnShow(strip)).toBeGreaterThanOrEqual(828);
    }
    await swipe(cdp, at, 180);
    await expect(viewer).toContainText("4 / 5");
    await page.waitForTimeout(400);

    // Pinch: the photo grows. Moving it doesn't change the photo; a double tap goes back to normal.
    const zoomOf = () => strip.evaluate((el) => Math.max(...[...el.querySelectorAll<HTMLElement>("div[style*='scale']")].map((d) => new DOMMatrix(getComputedStyle(d).transform).a), 1));
    await pinch(cdp, at, 50, 110);
    await expect.poll(zoomOf).toBeGreaterThan(1.5);
    await swipe(cdp, at, -200);
    await expect(viewer).toContainText("4 / 5");
    await expect.poll(zoomOf).toBeGreaterThan(1.5);
    await page.touchscreen.tap(at.x, at.y);
    await page.touchscreen.tap(at.x, at.y);
    await expect.poll(zoomOf).toBe(1);
    await swipe(cdp, at, 180);
    await expect(viewer).toContainText("3 / 5");

    await viewer.getByRole("button", { name: "Close full-screen view" }).tap();
    await expect(viewer).toHaveCount(0);
    await expect(live).toContainText("Image 3 of 5");
    expect(errors).toEqual([]);
  });

  test("nothing on the home page waits for scripts, and the next page opens without a new request @mobile", async ({ page, browser }) => {
    const plain = await (await browser.newContext({ javaScriptEnabled: false, viewport: { width: 412, height: 839 } })).newPage();
    await plain.goto("/");
    const card = plain.locator("main article").first();
    await card.scrollIntoViewIfNeeded();
    await expect(card).toHaveCSS("opacity", "1");
    await plain.context().close();

    await page.goto("/");
    const first = page.locator("main article a[href^='/products/']").first();
    const ahead = page.waitForResponse((r) => r.url().includes("/products/") && r.request().headers()["rsc"] === "1" && r.ok());
    await first.scrollIntoViewIfNeeded();
    await (await ahead).finished();
    await page.waitForTimeout(500);
    // Cut the connection to the server: the page is already here.
    await page.route("**/*", (route) => (route.request().headers()["rsc"] ? route.abort() : route.continue()));
    await first.tap();
    await expect(page.locator("#product-title")).toBeVisible({ timeout: 2000 });
  });
});
