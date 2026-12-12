import { expect, test } from "@playwright/test";
import { addProductToCart, fillCheckout, loginAsAdmin } from "./support/helpers";

test.describe("courier partners, wholesale enquiries and terms", () => {
  test("owner adds a courier with a tracking link; the customer's order shows it", async ({ browser }) => {
    const admin = await loginAsAdmin(browser);
    const page = await admin.newPage();
    await page.goto("/admin/shipping");
    for (const name of ["India Post", "DTDC Courier", "Blue Dart", "ST Courier", "The Professional Couriers"]) {
      await expect(page.locator(`input[value="${name}"]`)).toHaveCount(1);
    }
    await page.getByRole("button", { name: "Add a courier" }).click();
    const rows = page.locator('input[id^="courier-name-"]');
    const last = (await rows.count()) - 1;
    const courier = `Test Express ${Date.now()}`;
    await page.fill(`#courier-name-${last}`, courier);
    await page.fill(`#courier-url-${last}`, "https://track.example.com/parcel?awb={awb}");
    await page.getByRole("button", { name: "Save courier partners" }).click();
    await expect(page.getByText("Courier partners saved.")).toBeVisible();

    const shopper = await browser.newContext();
    const sp = await shopper.newPage();
    await addProductToCart(sp);
    await fillCheckout(sp, { method: "cod" });
    await sp.getByRole("button", { name: /Place order/i }).click();
    await sp.waitForURL(/\/orders\/UNAR-\d+/);
    const orderUrl = sp.url();
    const orderNumber = orderUrl.match(/UNAR-\d+/)![0];

    await page.goto(`/admin/orders?q=${orderNumber}`);
    await page.getByRole("link", { name: orderNumber }).click();
    await page.getByRole("button", { name: "Add tracking manually" }).click();
    await page.selectOption("#carrier-new", courier);
    await page.fill("#awb-new", "TX 123/45");
    await expect(page.getByText("Customers will get: https://track.example.com/parcel?awb=TX%20123%2F45")).toBeVisible();
    await page.getByRole("button", { name: "Add shipment" }).click();
    await expect(page.locator("main")).toContainText("TX 123/45");

    await sp.goto(orderUrl);
    await expect(sp.locator('a[href="https://track.example.com/parcel?awb=TX%20123%2F45"]')).toBeVisible();
    await shopper.close();
    await admin.close();
  });

  test("a business sends a wholesale enquiry and staff track it", async ({ browser, page }) => {
    await page.goto("/wholesale");
    await expect(page.getByRole("heading", { name: "Wholesale & bulk orders" })).toBeVisible();
    await page.getByRole("button", { name: "Send enquiry" }).click();
    await expect(page.getByText("Enter your business name")).toBeVisible();
    const business = `Green Basket ${Date.now()}`;
    await page.fill("#b2b-business", business);
    await page.selectOption("#b2b-type", "retailer");
    await page.fill("#b2b-name", "Priya Kumar");
    await page.fill("#b2b-phone", "98765 43210");
    await page.fill("#b2b-email", "priya@example.com");
    await page.fill("#b2b-city", "Coimbatore");
    await page.selectOption("#b2b-state", "Tamil Nadu");
    await page.locator('input[name="products"]').first().check();
    await page.selectOption("#b2b-qty", "50_200");
    await page.fill("#b2b-message", "Monthly supply for two stores.");
    await page.getByRole("button", { name: "Send enquiry" }).click();
    await expect(page.getByText(/received your enquiry/)).toBeVisible();

    const admin = await loginAsAdmin(browser);
    const ap = await admin.newPage();
    await ap.goto("/admin/b2b");
    const item = ap.locator("details", { hasText: business });
    await expect(item).toContainText("Monthly supply for two stores.");
    await expect(item).toContainText("9876543210");
    await item.locator("select").selectOption("quoted");
    await item.locator("textarea[id^=b2b-notes]").fill("Sent price list");
    await item.getByRole("button", { name: "Save" }).click();
    await expect(ap.getByText("Enquiry saved.")).toBeVisible();
    await ap.goto("/admin/b2b?status=quoted");
    await expect(ap.locator("main")).toContainText(business);
    const csv = await ap.request.get("/admin/export/b2b");
    expect(csv.status()).toBe(200);
    expect(await csv.text()).toContain(business);
    const anon = await browser.newContext();
    expect((await anon.request.get("/admin/export/b2b", { maxRedirects: 0 })).status()).toBe(403);
    await anon.close();
    await admin.close();
  });

  test("terms and conditions are complete, not a template", async ({ page }) => {
    await page.goto("/policies/terms");
    const main = page.locator("main");
    await expect(main).toContainText("Grievance Officer");
    await expect(main).toContainText("Tiruppur");
    await expect(main).toContainText("22426493000447");
    await expect(main).not.toContainText(/template|OWNER REVIEW REQUIRED|\[CITY\]/i);
  });
});
