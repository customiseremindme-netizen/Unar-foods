import { expect, test, type Page } from "@playwright/test";
import { addProductToCart, autoConfirm, fillCheckout, loginAsAdmin, priceOf, resetRateLimits } from "./support/helpers";

const mailpit = process.env.E2E_MAILPIT_URL;

async function confirmLink(to: string): Promise<string> {
  for (let i = 0; i < 30; i++) {
    const res = await fetch(`${mailpit}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`);
    const { messages } = (await res.json()) as { messages: { ID: string; Subject: string }[] };
    const msg = messages.find((m) => /confirm/i.test(m.Subject));
    if (msg) {
      const full = (await (await fetch(`${mailpit}/api/v1/message/${msg.ID}`)).json()) as { Text: string };
      const url = /(https?:\/\/\S+\/auth\/confirm\?\S+)/.exec(full.Text)?.[1];
      if (url) return url;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`No confirmation email for ${to}`);
}

async function placeCodOrder(page: Page, email?: string): Promise<{ orderNumber: string; url: string }> {
  await addProductToCart(page);
  await fillCheckout(page, { method: "cod", email });
  await page.getByRole("button", { name: /Place order/i }).click();
  await page.waitForURL(/\/orders\/UNAR-\d+/);
  const orderNumber = /UNAR-\d+/.exec(page.url())![0];
  return { orderNumber, url: page.url() };
}

test.beforeEach(async () => {
  await resetRateLimits();
});

test.describe("customer care", () => {
  test("customers can change quantities and remove items on the checkout page", async ({ page }) => {
    await addProductToCart(page);
    await page.goto("/checkout");
    const summary = page.locator("aside");
    const stepper = summary.getByRole("group", { name: /Quantity of/ }).first();
    await expect(stepper.locator("output")).toHaveText("1");
    const lineTotal = summary.locator("li").first().locator(".tabular-nums").first();
    const single = priceOf((await lineTotal.textContent()) ?? "");
    await stepper.getByRole("button", { name: /Increase/ }).click();
    await expect(stepper.locator("output")).toHaveText("2");
    await expect.poll(async () => priceOf((await lineTotal.textContent()) ?? "")).toBe(single * 2);
    await stepper.getByRole("button", { name: /Decrease/ }).click();
    await expect(stepper.locator("output")).toHaveText("1");
    await summary.getByRole("button", { name: /^Remove / }).first().click();
    await expect(summary).toContainText("Your cart is empty");
    await expect(page.locator("main form button[type=submit]").last()).toBeDisabled();
  });

  test("a cancelled order shows in red for the customer; staff confirm in the site's own popup", async ({ page, browser }) => {
    const { orderNumber, url } = await placeCodOrder(page);
    const admin = await loginAsAdmin(browser);
    const ap = await admin.newPage();
    let nativeDialog = false;
    ap.on("dialog", (d) => {
      nativeDialog = true;
      void d.dismiss();
    });
    await ap.goto(`/admin/orders?q=${orderNumber}`);
    await ap.getByRole("link", { name: orderNumber }).click();
    await ap.fill("#cancel-reason", "Customer asked to cancel");
    await ap.getByRole("button", { name: "Cancel order" }).click();
    const box = ap.locator("dialog[open]:has(#confirm-title)");
    await expect(box).toBeVisible();
    await expect(box.locator("#confirm-title")).toHaveText("Cancel this order?");
    // "Keep order" closes it without cancelling.
    await box.getByRole("button", { name: "Keep order" }).click();
    await expect(box).toBeHidden();
    await ap.getByRole("button", { name: "Cancel order" }).click();
    await box.getByRole("button", { name: "Cancel order" }).click();
    await expect(ap.locator("main")).toContainText(/Cancelled/);
    expect(nativeDialog).toBe(false);
    await admin.close();

    await page.goto(url);
    const banner = page.getByTestId("order-cancelled");
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("Customer asked to cancel");
    expect(await banner.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
    await expect(banner).toHaveClass(/bg-danger-soft/);
  });

  test("staff can send ready-written WhatsApp messages from an order", async ({ page, browser }) => {
    const { orderNumber } = await placeCodOrder(page);
    const admin = await loginAsAdmin(browser);
    const ap = await admin.newPage();
    await ap.goto(`/admin/orders?q=${orderNumber}`);
    await ap.getByRole("link", { name: orderNumber }).click();
    await ap.getByRole("button", { name: "Message on WhatsApp" }).click();
    const box = ap.getByRole("dialog", { name: "Send on WhatsApp" });
    await expect(box).toBeVisible();
    // A new cash on delivery order suggests the COD confirmation.
    await expect(box.getByRole("radio", { name: "Confirm cash on delivery order" })).toHaveAttribute("aria-checked", "true");
    await box.getByRole("radio", { name: "Shipped + tracking" }).click();
    await expect(box.locator("textarea")).toHaveValue(new RegExp(`${orderNumber} has been shipped`));
    await box.locator("textarea").fill(`Hello about ${orderNumber}`);
    const href = await box.getByRole("link", { name: "Open WhatsApp" }).getAttribute("href");
    expect(href).toBe(`https://wa.me/919876543210?text=${encodeURIComponent(`Hello about ${orderNumber}`)}`);
    await ap.keyboard.press("Escape");

    // Each box has its own WhatsApp button; a shipment's message carries its tracking number.
    await expect(ap.getByRole("button", { name: "Send update on WhatsApp" })).toBeVisible();
    await expect(ap.getByRole("button", { name: "WhatsApp", exact: true })).not.toHaveCount(0);
    await ap.getByRole("button", { name: "Add tracking manually" }).click();
    await ap.selectOption("#carrier-new", "India Post");
    await ap.fill("#awb-new", "EM123456789IN");
    await ap.getByRole("button", { name: "Add shipment" }).click();
    await expect(ap.locator("main")).toContainText("EM123456789IN");
    await ap.getByRole("button", { name: "Send on WhatsApp" }).click();
    const shipBox = ap.getByRole("dialog", { name: "Send on WhatsApp" });
    await expect(shipBox.getByRole("radio", { name: "Shipped + tracking" })).toHaveAttribute("aria-checked", "true");
    await expect(shipBox.locator("textarea")).toHaveValue(/Courier: India Post\nTracking number: EM123456789IN/);
    await admin.close();
  });

  test("wrong PIN codes are refused and the state fills in from the PIN code", async ({ page }) => {
    await addProductToCart(page);
    // Cart shipping estimate (the case from the screenshot).
    await page.goto("/cart");
    await page.fill("#estimate-pin", "555555");
    await page.selectOption("#estimate-state", "Tamil Nadu");
    await page.getByRole("button", { name: "Check" }).click();
    await expect(page.locator("main")).toContainText("This PIN code doesn't exist");

    await page.goto("/checkout");
    await page.fill("#shipping-pincode", "641664");
    await expect(page.locator("#shipping-state")).toHaveValue("Tamil Nadu");
    await page.fill("#shipping-pincode", "560001");
    await expect(page.locator("#shipping-pincode-error")).toContainText("PIN code 560001 is in Karnataka, not Tamil Nadu");
    await page.fill("#shipping-pincode", "555555");
    await expect(page.locator("#shipping-pincode-error")).toContainText("This PIN code doesn't exist");

    // The server refuses it too.
    await fillCheckout(page, { method: "cod" });
    await page.fill("#shipping-pincode", "555555");
    await page.getByRole("button", { name: /Place order/i }).click();
    await expect(page.locator("#shipping-pincode-error")).toContainText("doesn't exist");
    await expect(page).toHaveURL(/\/checkout/);
  });

  test("customers can choose the pack size, and each size has its own price", async ({ page }) => {
    await page.goto("/shop");
    await expect(page.getByRole("link", { name: "+ 1 more size" })).toBeVisible();
    await page.goto("/products/banana-chewy-dry-fruits-seeds");
    const sizes = page.getByRole("group", { name: "Choose size" });
    await expect(sizes.getByRole("listitem")).toHaveCount(2);
    await expect(sizes.getByRole("listitem", { name: /^100 g/ })).toHaveAttribute("aria-current", "true");
    const price = page.locator("#product-title ~ div").first().locator("> *").first();
    await expect(price).toContainText("₹169");
    await expect(price).toContainText("₹199");
    await sizes.getByRole("listitem", { name: /^200 g/ }).click();
    await expect(page).toHaveURL(/\?size=UNAR-BC-NUTS-200/);
    await expect(price).toContainText("₹309");
    await expect(price).toContainText("₹399");
    await expect(page.locator("main")).toContainText("UNAR-BC-NUTS-200");
    await page.getByRole("button", { name: /Add to cart: /i }).first().click();
    const drawer = page.getByRole("dialog");
    await expect(drawer.getByText("Your cart")).toBeVisible();
    await expect(drawer).toContainText("200 g");
    await expect(drawer).toContainText("₹309");
  });

  test.describe("guest orders", () => {
    test.skip(!mailpit, "Set E2E_MAILPIT_URL to run the email tests");

    test("orders placed as a guest appear in the account once the same email is confirmed", async ({ page }) => {
      const email = `guest+${Date.now()}@example.com`;
      const { orderNumber } = await placeCodOrder(page, email);
      await page.context().clearCookies();

      await page.goto("/register");
      await page.fill("#full_name", "Guest Buyer");
      await page.fill("#email", email);
      await page.fill("#password", "GoodPass123");
      await page.fill("#confirm", "GoodPass123");
      await page.getByRole("button", { name: /create account/i }).click();
      await expect(page.getByText(/sent a confirmation link/i)).toBeVisible();
      await page.goto(await confirmLink(email));
      await page.getByRole("button", { name: /confirm my email/i }).click();
      await page.waitForURL((u) => u.pathname.startsWith("/account"));

      await page.goto("/account/orders");
      await expect(page.locator("main")).toContainText(orderNumber);
      await page.getByRole("link", { name: new RegExp(orderNumber) }).first().click();
      await expect(page.locator("main")).toContainText(`Order ${orderNumber}`);
    });

    test("an unconfirmed sign-up with someone else's email does not see their orders", async ({ page }) => {
      const email = `victim+${Date.now()}@example.com`;
      const { orderNumber } = await placeCodOrder(page, email);
      await page.context().clearCookies();
      await page.goto("/register");
      await page.fill("#full_name", "Not The Owner");
      await page.fill("#email", email);
      await page.fill("#password", "GoodPass123");
      await page.fill("#confirm", "GoodPass123");
      await page.getByRole("button", { name: /create account/i }).click();
      await expect(page.getByText(/sent a confirmation link/i)).toBeVisible();
      // Without clicking the email link they can't sign in, so the order stays private.
      await page.goto("/login");
      await page.fill("#email", email);
      await page.fill("#password", "GoodPass123");
      await page.getByRole("button", { name: /^sign in$/i }).click();
      await expect(page).not.toHaveURL(/\/account/);
      const res = await page.goto(`/account/orders/${orderNumber}`);
      expect(page.url()).toContain("/login");
      expect(res?.status()).toBeLessThan(500);
    });
  });
});
