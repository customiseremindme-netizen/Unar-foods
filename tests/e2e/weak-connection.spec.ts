import { expect, test, type Page, type Request, type Route } from "@playwright/test";
import { PRODUCT_PATH, addProductToCart, fillCheckout, setPaymentMode, stubRazorpayCheckout } from "./support/helpers";

/**
 * Hostinger's CDN now and then answers with its own check page instead of what was asked for, and
 * phones lose their signal. Neither may break a page or lose a cart or what a customer typed
 * (src/lib/second-try.ts and src/lib/ask.ts).
 */
const CHECK_PAGE = { status: 403, contentType: "text/html", body: "<!DOCTYPE html><title>Checking your browser before accessing. Just a moment...</title>" };

/** Shows the CDN's check page for the first `times` requests of each kind. Returns the addresses it refused. */
async function refuse(page: Page, which: (request: Request) => boolean, times = 1) {
  const asked = new Map<string, number>();
  const refused: string[] = [];
  await page.route("**/*", (route) => {
    const request = route.request();
    if (!which(request)) return route.fallback();
    const kind = [request.method(), request.url(), request.headers()["next-action"], request.postData()].join(" ");
    const before = asked.get(kind) ?? 0;
    asked.set(kind, before + 1);
    if (before >= times) return route.fallback();
    refused.push(request.url());
    return route.fulfill(CHECK_PAGE);
  });
  return refused;
}

/** Counts how often the browser opened a whole page. */
function countOpened(page: Page) {
  const opened: string[] = [];
  page.on("request", (r) => void (r.isNavigationRequest() && r.frame() === page.mainFrame() && opened.push(r.url())));
  return opened;
}

const snag = (page: Page) => page.getByRole("heading", { name: /We hit a snag|Something went wrong/ });

/** On a slow phone our small script at the top of the page gets its turn after the first files have failed. */
async function startLate(page: Page) {
  await page.route("**/*", async (route) => {
    if (!route.request().isNavigationRequest()) return route.fallback();
    const response = await route.fetch();
    const html = await response.text();
    const late = html.replace('<script type="module" async=""', '<script type="module"');
    expect(late).not.toBe(html);
    await route.fulfill({ response, body: late });
  });
}

for (const speed of ["fast", "slow"]) {
  test(`a page works even when each of its files is refused the first time (${speed} phone) @mobile`, async ({ page }) => {
    const opened = countOpened(page);
    const refused = await refuse(page, (r) => /\/_next\/static\/.+\.(js|css)$|\/photo\//.test(r.url()));
    if (speed === "slow") await startLate(page);
    await page.goto(PRODUCT_PATH);
    for (const kind of [/webpack-.+\.js$/, /main-app-.+\.js$/, /\.css$/, /\/photo\//]) expect(refused.some((address) => kind.test(address)), String(kind)).toBe(true);
    await expect(page.locator("body")).toHaveCSS("margin-top", "0px");
    const missing = () => page.locator("img").evaluateAll((all) => (all as HTMLImageElement[]).filter((img) => img.complete && !img.naturalWidth).map((img) => img.currentSrc));
    await expect.poll(missing).toEqual([]);
    // A tap does nothing until the scripts have arrived.
    await expect(async () => {
      await page.getByRole("button", { name: /Add to cart: /i }).first().click();
      await expect(page.getByRole("dialog").getByText("Your cart")).toBeVisible({ timeout: 1000 });
    }).toPass();
    await expect(snag(page)).toHaveCount(0);
    expect(opened).toHaveLength(1);
  });
}

test("a page whose script never arrives starts over once, then offers to try again", async ({ page }) => {
  const opened = countOpened(page);
  await refuse(page, (r) => /\/track-order\/page-[^/]+\.js$/.test(r.url()), Infinity);
  await page.goto("/track-order");
  await expect.poll(() => opened.length).toBe(2);
  await expect(snag(page)).toBeVisible();
  await page.waitForTimeout(700);
  expect(opened).toHaveLength(2);
  await page.unrouteAll();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByLabel("Order number")).toBeVisible();
  await expect(snag(page)).toHaveCount(0);
});

test("if the site's first script keeps being refused, the page starts over by itself", async ({ page }) => {
  const opened = countOpened(page);
  await refuse(page, (r) => /\/chunks\/webpack-[^/]+\.js$/.test(r.url()), 4);
  await page.goto("/cart");
  await expect(page.getByRole("main").getByText("Your cart is empty")).toBeVisible();
  expect(opened).toHaveLength(2);
});

test("photos that failed without a signal appear when it is back @mobile", async ({ page, context }) => {
  await page.route("**/photo/**", (route) => route.abort("internetdisconnected"));
  await page.goto(PRODUCT_PATH);
  const photo = page.getByRole("group", { name: "Product images" }).locator("img").first();
  const width = () => photo.evaluate((img: HTMLImageElement) => img.naturalWidth);
  await page.waitForTimeout(7000);
  expect(await width()).toBe(0);
  await context.setOffline(true);
  await page.unrouteAll();
  await context.setOffline(false);
  await expect.poll(width).toBeGreaterThan(0);
});

test("what the site asks the shop is asked again when refused: cart, delivery charge, next page", async ({ page }) => {
  await addProductToCart(page);
  const refused = await refuse(page, (r) => r.method() === "POST" || r.headers()["rsc"] === "1");
  await page.goto("/cart");
  await expect(page.getByRole("region", { name: "Cart items" })).toContainText("Banana Chewy");
  await page.fill("#estimate-pin", "600001");
  await page.selectOption("#estimate-state", "Tamil Nadu");
  await page.getByRole("main").getByRole("button", { name: "Check" }).click();
  await expect(page.getByText(/^Shipping: /)).toBeVisible();
  // Moving to the next page keeps this one open meanwhile, instead of loading the whole site again.
  const opened = countOpened(page);
  await page.getByRole("contentinfo").getByRole("link", { name: "Track your order" }).click();
  await expect(page.getByLabel("Order number")).toBeVisible();
  expect(opened).toHaveLength(0);
  expect(refused.filter((address) => address.endsWith("/cart")).length).toBeGreaterThanOrEqual(2);
  expect(refused.some((address) => address.includes("/track-order"))).toBe(true);
});

test("losing the connection never empties the cart or the checkout form", async ({ page, context }) => {
  await stubRazorpayCheckout(context);
  await addProductToCart(page);
  const lost = (route: Route) => (route.request().method() === "POST" ? route.abort("internetdisconnected") : route.fallback());
  const lose = () => page.route("**/*", lost);
  const back = () => page.unroute("**/*", lost);

  await lose();
  await page.goto("/cart");
  await expect(page.getByRole("main").getByText("We couldn't load your cart")).toBeVisible();
  await expect(page.getByText("Your cart is empty")).toHaveCount(0);
  await back();
  await page.getByRole("main").getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("region", { name: "Cart items" })).toContainText("Banana Chewy");

  await fillCheckout(page, { method: "online" });
  await setPaymentMode(page, "success");
  await expect(page.getByText(/Estimated delivery: /)).toBeVisible();
  await lose();
  await page.fill("#shipping-pincode", "560001");
  await expect(page.getByText("We couldn't work out the delivery charge.")).toBeVisible();
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await expect(page.getByText("We couldn't reach the shop.")).toBeVisible();
  await expect(page.locator("#shipping-line1")).toHaveValue("12 Main Road");
  await expect(page.locator("#shipping-full_name")).toHaveValue("Test Customer");

  await back();
  await page.fill("#shipping-pincode", "641664");
  await page.selectOption("#shipping-state", "Tamil Nadu");
  await expect(page.getByText("We couldn't work out the delivery charge.")).toHaveCount(0);
  await page.getByRole("button", { name: "Continue to payment" }).click();
  await page.waitForURL(/\/orders\//);
});

test("a mistake doesn't empty the order-tracking and PIN-code boxes", async ({ page }) => {
  await page.goto("/track-order");
  await page.getByLabel("Order number").fill("UNAR-000000");
  await page.locator("#contact").fill("nobody@example.com");
  await page.getByRole("button", { name: "Track order" }).click();
  await expect(page.getByText(/couldn't find an order/)).toBeVisible();
  await expect(page.getByLabel("Order number")).toHaveValue("UNAR-000000");
  await expect(page.locator("#contact")).toHaveValue("nobody@example.com");

  await page.goto(PRODUCT_PATH);
  await page.locator("#pdp-pincode").fill("555555");
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.getByText(/PIN code doesn't exist/)).toBeVisible();
  await expect(page.locator("#pdp-pincode")).toHaveValue("555555");
});
