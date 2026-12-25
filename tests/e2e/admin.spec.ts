import { expect, test } from "@playwright/test";
import { addProductToCart, fillCheckout, loginAsAdmin, PRODUCT_PATH, setPaymentMode, stubRazorpayCheckout, autoConfirm } from "./support/helpers";

test.describe("admin dashboard", () => {
  test("price change in the dashboard appears on the product page", async ({ browser, request }) => {
    const admin = await loginAsAdmin(browser);
    const page = await admin.newPage();
    await autoConfirm(page);
    await page.goto("/admin/products");
    await page.getByRole("link", { name: /Dry Fruits/i }).first().click();
    await page.waitForURL(/\/admin\/products\/[0-9a-f-]{36}/);
    const original = await page.inputValue("#v-price-0");
    const changed = String(Number(original) - 1);
    await page.fill("#v-price-0", changed);
    await page.getByRole("button", { name: /^Save$/ }).click();
    await expect(page.getByText(/Saved/).first()).toBeVisible();
    await expect.poll(async () => (await (await request.get(PRODUCT_PATH)).text()).includes(`₹${changed}`)).toBe(true);
    await page.fill("#v-price-0", original);
    await page.getByRole("button", { name: /^Save$/ }).click();
    await expect(page.getByText(/Saved/).first()).toBeVisible();
    await admin.close();
  });

  test("a photo can be shown for one pack size only", async ({ browser, request }) => {
    const admin = await loginAsAdmin(browser);
    const page = await admin.newPage();
    await page.goto("/admin/products");
    await page.getByRole("link", { name: /Dry Fruits/i }).first().click();
    await page.waitForURL(/\/admin\/products\/[0-9a-f-]{36}/);
    const label = async (size: string) => (await (await request.get(`${PRODUCT_PATH}?size=${size}`)).text()).match(/aria-label="Show image \d of \d: [^"]*"/g)?.join("\n") ?? "";
    // Photo 2 (front and back of the pouch) becomes a 100 g-only photo.
    await page.selectOption("#img-size-1", { label: "100 g only" });
    await page.getByRole("button", { name: /^Save$/ }).click();
    await expect(page.getByText(/Saved/).first()).toBeVisible();
    await expect.poll(() => label("unar-bc-nuts-200")).not.toMatch(/Front and back/);
    expect(await label("unar-bc-nuts-100")).toMatch(/Front and back/);
    await page.selectOption("#img-size-1", { label: "All sizes" });
    await page.getByRole("button", { name: /^Save$/ }).click();
    await expect(page.getByText(/Saved/).first()).toBeVisible();
    await expect.poll(() => label("unar-bc-nuts-200")).toMatch(/Front and back/);
    await admin.close();
  });

  test("media library shows where images are used and removes unused ones", async ({ browser }) => {
    const admin = await loginAsAdmin(browser);
    const page = await admin.newPage();
    await autoConfirm(page);
    await page.goto("/admin/content/media");
    await page.setInputFiles('input[aria-label="Upload images"]', "public/images/site/single-banana.webp");
    await expect(page.getByText("Not used anywhere").first()).toBeVisible();
    await page.getByRole("button", { name: /Not used \(/ }).click();
    await page.getByRole("button", { name: /Remove \d+ unused/ }).click();
    await expect(page.getByText(/Removed \d+ unused image/)).toBeVisible();
    await expect(page.getByText(/Every uploaded image is in use\.|No uploads yet\./)).toBeVisible();
    await admin.close();
  });

  test("stock can be adjusted and is logged", async ({ browser }) => {
    const admin = await loginAsAdmin(browser);
    const page = await admin.newPage();
    await page.goto("/admin/inventory");
    await page.getByRole("button", { name: "Update stock" }).first().click();
    await page.locator('input[name="quantity"]').fill("2");
    await page.locator('input[name="note"]').fill("E2E restock");
    await page.getByRole("button", { name: /^Save$/ }).click();
    await expect(page.getByText(/Stock for .* is now/).first()).toBeVisible();
    await page.reload();
    await expect(page.locator("#history")).toContainText("E2E restock");
    await admin.close();
  });

  test("a coupon created in the dashboard discounts the order", async ({ browser }) => {
    const code = `E2E${Date.now().toString().slice(-6)}`;
    const admin = await loginAsAdmin(browser);
    const page = await admin.newPage();
    await page.goto("/admin/marketing/coupons");
    await page.getByRole("button", { name: "Create a coupon" }).click();
    await page.locator("#new-code").fill(code);
    await page.locator("#new-val").fill("10");
    await page.getByRole("button", { name: "Create coupon" }).click();
    await expect(page.getByText(`Coupon ${code} saved.`)).toBeVisible();
    await admin.close();

    const shopper = await browser.newContext();
    await stubRazorpayCheckout(shopper);
    const sp = await shopper.newPage();
    await addProductToCart(sp);
    await fillCheckout(sp, { method: "cod" });
    await expect(sp.locator("body")).toContainText("Shipping");
    await sp.getByPlaceholder("Coupon code").fill(code);
    await sp.getByRole("button", { name: "Apply" }).click();
    // 10% of the ₹169 pack, calculated by the server.
    await expect(sp.locator("body")).toContainText(`Discount (${code})`);
    await expect(sp.locator("body")).toContainText("₹16.90");
    await shopper.close();
  });

  test("homepage edits stay in draft until published", async ({ browser, request }) => {
    const admin = await loginAsAdmin(browser);
    const page = await admin.newPage();
    await page.goto("/admin/content");
    await page.getByRole("button", { name: /^1\. Hero banner/ }).click();
    const headline = page.locator('input[id$="-headline"]').first();
    const original = await headline.inputValue();
    const marker = `E2E-${Date.now()}`;
    await headline.fill(`${original} ${marker}`);
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText(/Draft saved/)).toBeVisible();
    expect(await (await request.get("/")).text()).not.toContain(marker);
    // Confirm in the site's own pop-up and check the draft really went back to the live text,
    // so test markers never pile up in the headline.
    await page.getByRole("button", { name: "Discard draft" }).click();
    await page.getByRole("button", { name: "Discard changes" }).click();
    await expect(page.getByText(/live homepage matches this draft/i)).toBeVisible();
    await admin.close();
  });

  test("order can be marked shipped with tracking", async ({ browser }) => {
    const shopper = await browser.newContext();
    const sp = await shopper.newPage();
    await addProductToCart(sp);
    await fillCheckout(sp, { method: "cod" });
    await sp.getByRole("button", { name: /Place order/i }).click();
    await sp.waitForURL(/\/orders\/UNAR-\d+/);
    const orderNumber = sp.url().match(/UNAR-\d+/)![0];
    await shopper.close();

    const admin = await loginAsAdmin(browser);
    const page = await admin.newPage();
    await page.goto(`/admin/orders?q=${orderNumber}`);
    await page.getByRole("link", { name: orderNumber }).click();
    await page.getByRole("button", { name: "Add tracking manually" }).click();
    await page.selectOption("#carrier-new", "India Post");
    await page.fill("#awb-new", "EM000000001IN");
    await page.getByRole("button", { name: "Add shipment" }).click();
    await expect(page.locator("main")).toContainText("EM000000001IN");
    await page.getByRole("button", { name: "Mark shipped" }).first().click();
    await expect(page.locator("main")).toContainText(/Shipped/i);
    await admin.close();
  });
});

test.describe("sales reports and customer filters", () => {
  test("every report tab, customer filter and CSV export works", async ({ browser }) => {
    // Reports count paid orders, so there has to be one.
    const shopper = await browser.newContext();
    await stubRazorpayCheckout(shopper);
    const sp = await shopper.newPage();
    await addProductToCart(sp);
    await setPaymentMode(sp, "success");
    await fillCheckout(sp, { method: "online" });
    await sp.getByRole("button", { name: /Continue to payment/i }).click();
    await sp.waitForURL(/\/orders\/UNAR-\d+/);
    await shopper.close();

    const admin = await loginAsAdmin(browser);
    const page = await admin.newPage();
    for (const tab of ["daily", "products", "payment", "state", "city", "customers", "coupons", "tax", "refunds"]) {
      const res = await page.goto(`/admin/reports?range=90d&tab=${tab}`);
      expect(res?.status(), tab).toBe(200);
      const csv = await page.request.get(`/admin/export/report?type=${tab}&range=90d`);
      expect(csv.status(), `${tab} csv`).toBe(200);
    }
    await page.goto("/admin/reports?range=90d&tab=payment");
    await expect(page.locator("thead")).toContainText("Payment method");
    for (const qs of ["filter=buyers&sort=spent", "filter=guests&sort=orders", "filter=subscribed&sort=name", "sort=constructor&filter=__proto__"]) {
      expect((await page.goto(`/admin/customers?${qs}`))?.status(), qs).toBe(200);
    }
    expect((await page.goto("/admin/orders?method=cod"))?.status()).toBe(200);
    await admin.close();
  });
});
