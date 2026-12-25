/**
 * Automatic database setup on a real MySQL / MariaDB server.
 * Skipped unless TEST_DATABASE_URL points at an EMPTY test database:
 *
 *   TEST_DATABASE_URL=mysql://unar:unarpw@127.0.0.1:3306/unar npm run test:db
 */
import mysql, { type Pool, type RowDataPacket } from "mysql2/promise";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { installSchema } from "@/lib/db/install";
import { OLD_POLICY_TEMPLATES, OLD_TERMS_TEMPLATE, REFUND_POLICY_V1 } from "@/lib/db/data-migrations";
import { POLICIES_MD } from "@/lib/db/data/policies";
import { TERMS_MD } from "@/lib/db/data/terms";
import { TABLES } from "@/lib/db/schema";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("automatic database setup", () => {
  let pool: Pool;

  beforeAll(async () => {
    pool = mysql.createPool({ uri: url!, connectionLimit: 4, dateStrings: true, timezone: "Z", allowPublicKeyRetrieval: true /* local test databases only */ });
    // start from an empty database
    const [tables] = await pool.query<RowDataPacket[]>("SELECT TABLE_NAME AS t FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()");
    await pool.query("SET FOREIGN_KEY_CHECKS = 0");
    for (const row of tables) await pool.query(`DROP TABLE \`${row.t}\``);
    await pool.query("SET FOREIGN_KEY_CHECKS = 1");
  });

  afterAll(async () => {
    await pool?.end();
  });

  it("creates every table and the starter content on first start", async () => {
    const first = await installSchema(pool);
    expect(first).toMatchObject({ migrated: true, seeded: true });
    const [tables] = await pool.query<RowDataPacket[]>("SELECT TABLE_NAME AS t FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()");
    expect(tables.map((r) => r.t).sort()).toEqual(Object.keys(TABLES).sort());
    const [products] = await pool.query<RowDataPacket[]>("SELECT slug, title, status FROM products ORDER BY sort_order");
    expect(products.map((p) => [p.title, p.status])).toEqual([
      ["UNAR Dehydrated Banana Chewy — With Dry Fruits & Seeds", "published"],
      ["UNAR Dehydrated Banana Chewy — Fresh Raw Banana", "published"],
    ]);
    const [images] = await pool.query<RowDataPacket[]>(
      "SELECT p.slug, i.url FROM product_images i JOIN products p ON p.id = i.product_id WHERE i.kind NOT LIKE '%label' ORDER BY p.sort_order, i.sort_order",
    );
    for (const slug of ["banana-chewy-dry-fruits-seeds", "banana-chewy-fresh-raw-banana"]) {
      const files = images.filter((i) => i.slug === slug).map((i) => String(i.url).split("/").pop()!.slice(0, 2));
      expect(files).toEqual(["01", "02", "03", "04", "05"]);
    }
    const [variants] = await pool.query<RowDataPacket[]>("SELECT SUM(stock) AS s FROM product_variants");
    expect(Number(variants[0].s)).toBe(0);
  });

  it("does nothing on the next start", async () => {
    expect(await installSchema(pool)).toEqual({ migrated: false, seeded: false, dataFixes: [] });
  });

  it("can run from several servers at the same time", async () => {
    await pool.query("UPDATE schema_meta SET `value` = 'old' WHERE `key` = 'schema_fingerprint'");
    const results = await Promise.all([installSchema(pool), installSchema(pool), installSchema(pool)]);
    expect(results.filter((r) => r.migrated).length).toBe(1);
  });

  it("adds a missing column without touching data", async () => {
    await pool.query("ALTER TABLE products DROP COLUMN og_image_url");
    await pool.query("UPDATE schema_meta SET `value` = 'old' WHERE `key` = 'schema_fingerprint'");
    expect((await installSchema(pool)).migrated).toBe(true);
    const [cols] = await pool.query<RowDataPacket[]>(
      "SELECT COUNT(*) AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products' AND COLUMN_NAME = 'og_image_url'",
    );
    expect(Number(cols[0].n)).toBe(1);
    const [products] = await pool.query<RowDataPacket[]>("SELECT COUNT(*) AS n FROM products");
    expect(Number(products[0].n)).toBe(2);
  });

  it("does not load the starter content again after the owner deletes it", async () => {
    await pool.query("DELETE FROM faqs");
    await pool.query("UPDATE schema_meta SET `value` = 'old' WHERE `key` = 'schema_fingerprint'");
    await installSchema(pool);
    const [faqs] = await pool.query<RowDataPacket[]>("SELECT COUNT(*) AS n FROM faqs");
    expect(Number(faqs[0].n)).toBe(0);
  });

  it("repairs a database set up with the old starter data, without overwriting the owner's edits", async () => {
    const dry = "2b7f3a10-5c1e-4f7e-8a51-6f0d9b1c2e01";
    const raw = "2b7f3a10-5c1e-4f7e-8a51-6f0d9b1c2e02";
    // Put the database back into the state the old starter data left it in…
    await pool.query("UPDATE products SET status = 'draft', published_at = NULL, title = 'Dehydrated Banana Chewy — With Dry Fruits & Seeds', short_title = 'Banana Chewy — Dry Fruits & Seeds' WHERE id = ?", [dry]);
    // …except that the owner renamed the second product and re-ordered its photos.
    await pool.query("UPDATE products SET status = 'draft', published_at = NULL, title = 'My own name' WHERE id = ?", [raw]);
    const oldDry: [string, number, string][] = [
      ["365e5ef8-8f3c-4232-bc87-1db861ca7cf6", 1, "packshot"],
      ["6a9d960f-f015-415c-ad98-d2df72d0e5c2", 3, "packshot"],
      ["edac76bc-f363-46c0-9ebe-d95ecfa694b2", 4, "lifestyle"],
      ["d78f3c3a-6068-4e40-a056-b269de2876c3", 2, "packshot"],
      ["6720d595-1452-4bca-8fd5-e75fa6b79b8d", 5, "lifestyle"],
    ];
    for (const [id, order, kind] of oldDry) await pool.query("UPDATE product_images SET sort_order = ?, kind = ? WHERE id = ?", [order, kind, id]);
    await pool.query("UPDATE product_images SET sort_order = 9 WHERE id = '92b61a62-d7b3-4d51-816b-20e4ca02aaca'");
    await pool.query("DELETE FROM cms_sections WHERE `key` IN ('enjoy', 'benefits')");
    await pool.query("UPDATE cms_sections SET content = JSON_OBJECT('heading', 'Owner heading') WHERE `key` = 'ingredients'");
    // Our Story still shows the old starter picture (published) / the owner's own picture (draft).
    await pool.query("UPDATE cms_sections SET content = JSON_SET(content, '$.image_url', '/images/products/dry-fruits-seeds/05-lifestyle-support-image.webp') WHERE `key` = 'story' AND state = 'published'");
    await pool.query("UPDATE cms_sections SET content = JSON_SET(content, '$.image_url', '/media/owner-photo.webp') WHERE `key` = 'story' AND state = 'draft'");
    // Terms: the published page still has the old template; the owner already rewrote the draft.
    await pool.query("UPDATE cms_pages SET body_md = ?, requires_owner_review = 1 WHERE slug = 'terms' AND state = 'published'", [OLD_TERMS_TEMPLATE]);
    await pool.query("UPDATE cms_pages SET body_md = 'Owner terms', requires_owner_review = 1 WHERE slug = 'terms' AND state = 'draft'");
    // Policies: refund still the template; shipping half-filled (placeholders left); privacy rewritten by the owner.
    await pool.query("UPDATE cms_pages SET body_md = ? WHERE slug = 'refund-policy' AND state = 'published'", [OLD_POLICY_TEMPLATES["refund-policy"]]);
    await pool.query("UPDATE cms_pages SET body_md = ? WHERE slug = 'refund-policy' AND state = 'draft'", [REFUND_POLICY_V1]);
    await pool.query("UPDATE cms_pages SET body_md = 'Dispatch in [NUMBER] days' WHERE slug = 'shipping-policy'");
    await pool.query("UPDATE cms_pages SET body_md = 'Owner privacy' WHERE slug = 'privacy-policy'");
    await pool.query("DELETE FROM schema_meta WHERE `key` LIKE 'data_migration:%'");
    const [before] = await pool.query<RowDataPacket[]>("SELECT COUNT(*) AS n FROM products");

    const results = await Promise.all([installSchema(pool), installSchema(pool)]);
    expect(results.flatMap((r) => r.dataFixes)).toEqual(["2026-11-01-starter-products", "2026-11-01-home-sections", "2026-11-03-payment-methods", "2026-11-05-home-section-images", "2026-11-05-about-cover-and-share-card", "2026-12-03-terms-and-conditions", "2026-12-10-store-policies", "2026-12-10-refund-after-check", "2026-12-12-contact-number", "2026-12-12-pack-prices", "2026-12-17-shipping-zones", "2026-12-23-photo-alt-text", "2026-12-23-seo-text", "2026-12-23-brand-palette", "2026-12-23-label-nutrition", "2026-12-24-delivery-times", "2026-12-24-no-cash-on-delivery", "2026-12-24-official-email", "2026-12-25-both-pack-sizes"]);
    const [story] = await pool.query<RowDataPacket[]>("SELECT state, JSON_UNQUOTE(JSON_EXTRACT(content, '$.image_url')) AS url FROM cms_sections WHERE `key` = 'story' ORDER BY state");
    expect(story.map((r) => `${r.state}:${r.url}`)).toEqual(["draft:/media/owner-photo.webp", "published:/images/site/banana-grove.webp"]);

    const [terms] = await pool.query<RowDataPacket[]>("SELECT state, body_md, requires_owner_review FROM cms_pages WHERE slug = 'terms' ORDER BY state");
    expect(terms.map((t) => [t.state, t.body_md === TERMS_MD, Number(t.requires_owner_review)])).toEqual([
      ["draft", false, 1],
      ["published", true, 0],
    ]);
    expect(terms[0].body_md).toBe("Owner terms");
    const [policies] = await pool.query<RowDataPacket[]>("SELECT DISTINCT slug, body_md FROM cms_pages WHERE slug IN ('refund-policy', 'shipping-policy', 'privacy-policy') ORDER BY slug");
    expect(policies.map((p) => [p.slug, p.body_md === POLICIES_MD[p.slug as keyof typeof POLICIES_MD] ? "new" : p.body_md])).toEqual([
      ["privacy-policy", "Owner privacy"],
      ["refund-policy", "new"],
      ["shipping-policy", "new"],
    ]);

    const [products] = await pool.query<RowDataPacket[]>("SELECT id, title, short_title, status, published_at FROM products ORDER BY sort_order");
    expect(products.length).toBe(Number(before[0].n));
    expect(products[0]).toMatchObject({ title: "UNAR Dehydrated Banana Chewy — With Dry Fruits & Seeds", short_title: "Banana Chewy — With Dry Fruits & Seeds", status: "published" });
    expect(products[0].published_at).not.toBeNull();
    expect(products[1]).toMatchObject({ title: "My own name", status: "published" });
    const [dryImages] = await pool.query<RowDataPacket[]>("SELECT url FROM product_images WHERE product_id = ? AND kind NOT LIKE '%label' ORDER BY sort_order", [dry]);
    expect(dryImages.map((i) => String(i.url).split("/").pop()!.slice(0, 2))).toEqual(["01", "02", "03", "04", "05"]);
    const [moved] = await pool.query<RowDataPacket[]>("SELECT sort_order FROM product_images WHERE id = '92b61a62-d7b3-4d51-816b-20e4ca02aaca'");
    expect(Number(moved[0].sort_order)).toBe(9);

    const [sections] = await pool.query<RowDataPacket[]>("SELECT `key`, state, content FROM cms_sections WHERE `key` IN ('ingredients', 'enjoy', 'benefits') ORDER BY `key`, state");
    expect(sections.map((r) => `${r.key}:${r.state}`)).toEqual(["benefits:draft", "benefits:published", "enjoy:draft", "enjoy:published", "ingredients:draft", "ingredients:published"]);
    const ingredients = sections.find((r) => r.key === "ingredients")!;
    expect(typeof ingredients.content === "string" ? JSON.parse(ingredients.content) : ingredients.content).toEqual({ heading: "Owner heading" });

    // An owner who later archives a product keeps that choice.
    await pool.query("UPDATE products SET status = 'archived' WHERE id = ?", [raw]);
    await pool.query("DELETE FROM schema_meta WHERE `key` LIKE 'data_migration:%'");
    await installSchema(pool);
    const [after] = await pool.query<RowDataPacket[]>("SELECT status FROM products WHERE id = ?", [raw]);
    expect(after[0].status).toBe("archived");
    await pool.query("UPDATE products SET status = 'published', title = 'UNAR Dehydrated Banana Chewy — Fresh Raw Banana' WHERE id = ?", [raw]);
  });

  it("changes the shop's number and sets the owner's prices for each pack size", async () => {
    const dry = "2b7f3a10-5c1e-4f7e-8a51-6f0d9b1c2e01";
    const raw = "2b7f3a10-5c1e-4f7e-8a51-6f0d9b1c2e02";
    await pool.query("UPDATE settings SET value = JSON_SET(value, '$.phone', '9994657693', '$.whatsapp', '+91 99946 57693', '$.email', 'unarfoods@gmail.com') WHERE `key` = 'store'");
    await pool.query("UPDATE settings SET value = JSON_SET(value, '$.whatsapp_number', '9994657693') WHERE `key` = 'social'");
    await pool.query("UPDATE cms_pages SET body_md = 'Call / WhatsApp **+91 99946 57693** or 9994657693.' WHERE slug = 'terms' AND state = 'draft'");
    // The owner's test prices, plus a 200 g size added in the dashboard (not yet available, no weight set).
    await pool.query("UPDATE product_variants SET mrp_paise = 100, price_paise = 100 WHERE product_id IN (?, ?)", [dry, raw]);
    await pool.query(
      "INSERT INTO product_variants (id, product_id, title, sku, weight_grams, mrp_paise, price_paise, stock, is_active, sort_order) VALUES (UUID(), ?, '200 gm', 'UNAR-BC-NUTS-200', 0, 100, 100, 0, 0, 1)",
      [dry],
    );
    await pool.query("DELETE FROM schema_meta WHERE `key` IN ('data_migration:2026-12-12-contact-number', 'data_migration:2026-12-12-pack-prices')");

    const result = await installSchema(pool);
    expect(result.dataFixes).toEqual(["2026-12-12-contact-number", "2026-12-12-pack-prices"]);

    const [settings] = await pool.query<RowDataPacket[]>("SELECT `key`, value FROM settings WHERE `key` IN ('store', 'social') ORDER BY `key`");
    const parse = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v) as Record<string, string>;
    expect(parse(settings[0].value).whatsapp_number).toBe("9080533719");
    expect(parse(settings[1].value)).toMatchObject({ phone: "9080533719", whatsapp: "9080533719", email: "unarfoods@gmail.com" });
    const [terms] = await pool.query<RowDataPacket[]>("SELECT body_md FROM cms_pages WHERE slug = 'terms' AND state = 'draft'");
    expect(terms[0].body_md).toBe("Call / WhatsApp **+91 90805 33719** or 9080533719.");
    const [policies] = await pool.query<RowDataPacket[]>("SELECT COUNT(*) AS n FROM cms_pages WHERE body_md LIKE '%99946%57693%' OR body_md LIKE '%9994657693%'");
    expect(Number(policies[0].n)).toBe(0);

    const [variants] = await pool.query<RowDataPacket[]>("SELECT product_id, title, mrp_paise, price_paise, is_active FROM product_variants WHERE product_id IN (?, ?) ORDER BY product_id, price_paise", [dry, raw]);
    expect(variants.map((v) => [v.product_id === dry ? "dry" : "raw", v.title, Number(v.mrp_paise), Number(v.price_paise), Number(v.is_active)])).toEqual([
      ["dry", "100 g", 19900, 16900, 1],
      ["dry", "200 gm", 39900, 30900, 1],
      ["raw", "100 g", 16900, 12900, 1],
    ]);
    await pool.query("DELETE FROM product_variants WHERE sku = 'UNAR-BC-NUTS-200'");
  });

  it("replaces the delivery zones with the owner's three zones, keeping Cash on Delivery as it was", async () => {
    // The owner's zone in use today: all India, ₹150, free from ₹1,500, COD on.
    await pool.query("UPDATE shipping_zones SET is_active = 0");
    await pool.query("UPDATE shipping_zones SET is_active = 1, flat_rate_paise = 15000, free_shipping_threshold_paise = 150000, cod_available = 1 WHERE id = '222bfb5e-24bf-4c10-86b0-d5c16fe4f80d'");
    await pool.query("DELETE FROM schema_meta WHERE `key` = 'data_migration:2026-12-17-shipping-zones'");
    expect((await installSchema(pool)).dataFixes).toEqual(["2026-12-17-shipping-zones"]);

    const [zones] = await pool.query<RowDataPacket[]>("SELECT name, states, flat_rate_paise, free_shipping_threshold_paise, cod_available, match_type FROM shipping_zones WHERE is_active = 1 ORDER BY sort_order");
    expect(zones.map((z) => [z.name, z.match_type, Number(z.flat_rate_paise), Number(z.free_shipping_threshold_paise), Number(z.cod_available)])).toEqual([
      ["Tamil Nadu & Puducherry", "states", 6000, 60000, 1],
      ["South India", "states", 7000, 90000, 1],
      ["North / Rest of India", "states", 21000, 149900, 1],
    ]);
    const states = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v) as string[];
    expect(states(zones[0].states)).toEqual(["Tamil Nadu", "Puducherry"]);
    expect(zones.flatMap((z) => states(z.states))).toHaveLength(36);
    const [old] = await pool.query<RowDataPacket[]>("SELECT is_active FROM shipping_zones WHERE id = '222bfb5e-24bf-4c10-86b0-d5c16fe4f80d'");
    expect(Number(old[0].is_active)).toBe(0);
  });

  it("describes the uploaded photos and switches to the new colours, keeping text and colours the owner chose", async () => {
    const [prod] = await pool.query<RowDataPacket[]>("SELECT id, title FROM products WHERE slug = 'banana-chewy-dry-fruits-seeds'");
    const front = "/media/98df56e9-e09f-44d4-b53f-e3768db02834.webp";
    const back = "/media/914b8b9f-050c-439a-91be-309a23e4ca1f.webp";
    await pool.query("DELETE FROM product_images WHERE url IN (?, ?)", [front, back]);
    await pool.query("INSERT INTO product_images (id, product_id, url, alt, kind, sort_order) VALUES (UUID(), ?, ?, ?, 'packshot', 90), (UUID(), ?, ?, 'My own words', 'packshot', 91)", [prod[0].id, front, prod[0].title, prod[0].id, back]);
    await pool.query("UPDATE settings SET value = ? WHERE `key` = 'theme'", [JSON.stringify({ forest: "#2E4E36", olive: "#7A8F3D", cream: "#F2F1E6", sage: "#A8B99A", accent: "#123456" })]);
    await pool.query("DELETE FROM schema_meta WHERE `key` IN ('data_migration:2026-12-23-photo-alt-text', 'data_migration:2026-12-23-brand-palette')");
    expect((await installSchema(pool)).dataFixes).toEqual(["2026-12-23-photo-alt-text", "2026-12-23-brand-palette"]);

    const [imgs] = await pool.query<RowDataPacket[]>("SELECT url, alt FROM product_images WHERE url IN (?, ?) ORDER BY sort_order", [front, back]);
    expect(imgs[0].alt).toMatch(/^UNAR Banana Chewy With Dry Fruits & Seeds pouch, front view/);
    expect(imgs[1].alt).toBe("My own words");
    const [theme] = await pool.query<RowDataPacket[]>("SELECT value FROM settings WHERE `key` = 'theme'");
    const value = typeof theme[0].value === "string" ? JSON.parse(theme[0].value) : theme[0].value;
    expect(value).toEqual({ forest: "#104334", olive: "#637C36", cream: "#FAEBDC", sage: "#777862", accent: "#123456" });
    await pool.query("DELETE FROM product_images WHERE url IN (?, ?)", [front, back]);
  });

  it("puts the nutrition tables from the new back labels on both products", async () => {
    await pool.query("DELETE FROM schema_meta WHERE `key` = 'data_migration:2026-12-23-label-nutrition'");
    expect((await installSchema(pool)).dataFixes).toEqual(["2026-12-23-label-nutrition"]);
    const [rows] = await pool.query<RowDataPacket[]>("SELECT slug, nutrition, nutrition_note FROM products WHERE slug IN ('banana-chewy-dry-fruits-seeds', 'banana-chewy-fresh-raw-banana') ORDER BY slug");
    const table = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v) as { nutrient: string; per_100g: string; per_serving: string; rda: string }[];
    const dry = table(rows[0].nutrition);
    const raw = table(rows[1].nutrition);
    expect(dry).toHaveLength(10);
    expect(dry[0]).toEqual({ nutrient: "Energy", per_100g: "344.05 kcal", per_serving: "86.01 kcal", rda: "4.30%" });
    expect(dry.find((n) => n.nutrient === "Dietary Fibre")?.per_100g).toBe("8.65 g");
    expect(raw.find((n) => n.nutrient === "Total Sugars")).toEqual({ nutrient: "Total Sugars", per_100g: "18.75 g", per_serving: "4.69 g", rda: "" });
    expect(rows[0].nutrition_note).toMatch(/8 in the 200 g pack/);
  });

  it("covers the 200 g pack in the texts once it is on sale, keeping the owner's own wording", async () => {
    const rerun = async () => {
      await pool.query("DELETE FROM schema_meta WHERE `key` = 'data_migration:2026-12-25-both-pack-sizes'");
      expect((await installSchema(pool)).dataFixes).toEqual(["2026-12-25-both-pack-sizes"]);
    };
    const texts = async () => {
      const [sections] = await pool.query<RowDataPacket[]>("SELECT `key`, state, content FROM cms_sections WHERE page = 'home' AND `key` IN ('shop', 'promise')");
      const [products] = await pool.query<RowDataPacket[]>("SELECT slug, description_md FROM products");
      const content = (key: string, state: string) => {
        const value = sections.find((s) => s.key === key && s.state === state)!.content;
        return (typeof value === "string" ? JSON.parse(value) : value) as { description: string; items: { body: string }[] };
      };
      const description = (slug: string) => String(products.find((p) => p.slug === slug)!.description_md);
      return {
        shop: content("shop", "published").description,
        shopDraft: content("shop", "draft").description,
        promise: content("promise", "published").items[2].body,
        dry: description("banana-chewy-dry-fruits-seeds"),
        raw: description("banana-chewy-fresh-raw-banana"),
      };
    };
    const [[dry]] = await pool.query<RowDataPacket[]>("SELECT id, title FROM products WHERE slug = 'banana-chewy-dry-fruits-seeds'");
    const back = "/media/40253585-2a54-479b-98f2-19c7c6b885b3.webp";
    const faq = "5a1d0c3e-7b2f-4e61-9c0a-1f2e3d4c5bff";
    await pool.query("UPDATE cms_sections SET content = JSON_SET(content, '$.description', 'My own line') WHERE `key` = 'shop' AND state = 'draft'");
    await pool.query("UPDATE products SET description_md = 'It comes in 100 g and 200 g packs, so a 100 g pack holds about four servings.\n\nMy own words.' WHERE id = ?", [dry.id]);
    await pool.query("INSERT INTO faqs (id, question, answer_md) VALUES (?, 'How much is in a pack?', 'A serving is 25 g — about 4 servings per 100 g.')", [faq]);

    // Without the 200 g pack nothing changes.
    const before = await texts();
    await rerun();
    expect(await texts()).toEqual(before);

    await pool.query(
      "INSERT INTO product_variants (id, product_id, title, sku, weight_grams, mrp_paise, price_paise, stock, is_active, sort_order) VALUES (UUID(), ?, '200g', 'UNAR-BC-NUTS-200', 200, 39900, 30900, 5, 1, 2)",
      [dry.id],
    );
    await pool.query("INSERT INTO product_images (id, product_id, url, alt, kind, sort_order) VALUES (UUID(), ?, ?, ?, 'back_label', 95)", [dry.id, back, dry.title]);
    await rerun();
    expect(await texts()).toEqual({
      shop: "Two ways to enjoy Banana Chewy: Fresh Raw Banana in 100 g packs, and Dry Fruits & Seeds in 100 g and 200 g packs.",
      shopDraft: "My own line",
      promise: "A 100 g pack holds about four 25 g servings, and a 200 g pack about eight — an easy way to make one healthy habit a day.",
      dry: "It comes in 100 g and 200 g packs, so a 100 g pack holds about four servings and a 200 g pack about eight.\n\nMy own words.",
      raw: before.raw,
    });
    expect(before.raw).toContain("Each 100 g pack holds about four 25 g servings.");
    const [faqs] = await pool.query<RowDataPacket[]>("SELECT answer_md FROM faqs WHERE id = ?", [faq]);
    expect(faqs[0].answer_md).toBe("A serving is 25 g — about 4 servings in a 100 g pack and 8 in a 200 g pack.");
    const [sizes] = await pool.query<RowDataPacket[]>("SELECT title FROM product_variants WHERE product_id = ? ORDER BY sort_order", [dry.id]);
    expect(sizes.map((s) => s.title)).toEqual(["100 g", "200 g"]);
    const [photos] = await pool.query<RowDataPacket[]>("SELECT alt FROM product_images WHERE url = ?", [back]);
    expect(photos[0].alt).toMatch(/^Back of the 200 g UNAR Banana Chewy/);

    await pool.query("DELETE FROM product_variants WHERE sku = 'UNAR-BC-NUTS-200'");
    await pool.query("DELETE FROM product_images WHERE url = ?", [back]);
    await pool.query("DELETE FROM faqs WHERE id = ?", [faq]);
  });

  it("adds the delivery time to each zone and the Shipping Policy", async () => {
    const [zones] = await pool.query<RowDataPacket[]>("SELECT name, delivery_estimate FROM shipping_zones WHERE is_active = 1 ORDER BY sort_order");
    expect(zones.map((z) => [z.name, z.delivery_estimate])).toEqual([
      ["Tamil Nadu & Puducherry", "2–3 working days"],
      ["South India", "3–5 working days"],
      ["North / Rest of India", "5–7 working days"],
    ]);
    const [pages] = await pool.query<RowDataPacket[]>("SELECT body_md FROM cms_pages WHERE slug = 'shipping-policy'");
    for (const page of pages) {
      expect(page.body_md).toContain("**South India** (Kerala, Karnataka, Andhra Pradesh, Telangana): 3–5 working days");
      expect(page.body_md).not.toContain("3–7 business days");
    }
  });

  it("switches off Cash on Delivery and takes it out of the policies", async () => {
    await pool.query("UPDATE shipping_zones SET cod_available = 1");
    await pool.query("UPDATE settings SET value = JSON_SET(value, '$.cod_enabled', true) WHERE `key` = 'checkout'");
    await pool.query("DELETE FROM schema_meta WHERE `key` = 'data_migration:2026-12-24-no-cash-on-delivery'");
    expect((await installSchema(pool)).dataFixes).toEqual(["2026-12-24-no-cash-on-delivery"]);
    const [settings] = await pool.query<RowDataPacket[]>("SELECT value FROM settings WHERE `key` = 'checkout'");
    const checkout = typeof settings[0].value === "string" ? JSON.parse(settings[0].value) : settings[0].value;
    expect(checkout.cod_enabled).toBe(false);
    const [zones] = await pool.query<RowDataPacket[]>("SELECT COUNT(*) AS n FROM shipping_zones WHERE cod_available = 1");
    expect(Number(zones[0].n)).toBe(0);
    const [pages] = await pool.query<RowDataPacket[]>("SELECT slug, body_md FROM cms_pages WHERE kind = 'policy' AND body_md LIKE '%Cash on Delivery%'");
    // The only mentions left say that we don't take it.
    for (const page of pages) {
      for (const line of String(page.body_md).split("\n").filter((l) => l.includes("Cash on Delivery"))) expect(line).toMatch(/do not accept Cash on Delivery|don't offer Cash on Delivery/);
    }
  });

  it("lets a database with the old payment rule accept the new payment methods", async () => {
    // Put back the rule an older version of the site created.
    await pool.query("ALTER TABLE orders DROP CONSTRAINT ck_orders_4");
    await pool.query("ALTER TABLE orders ADD CONSTRAINT ck_orders_4 CHECK (`payment_method` IN ('razorpay','cod'))");
    const insert = (method: string) =>
      pool.query(
        "INSERT INTO orders (id, order_number, email, phone, customer_name, shipping_address, tax_breakdown, payment_method, subtotal_paise, total_paise, access_token_hash) VALUES (UUID(), ?, 'a@example.com', '9876543210', 'A', '{}', '{}', ?, 100, 100, 'x')",
        [`UNAR-T${Math.floor(Math.random() * 1e6)}`, method],
      );
    await expect(insert("phonepe")).rejects.toThrow(/check|constraint/i);
    await pool.query("DELETE FROM schema_meta WHERE `key` = 'data_migration:2026-11-03-payment-methods'");
    expect((await installSchema(pool)).dataFixes).toEqual(["2026-11-03-payment-methods"]);
    await insert("phonepe");
    await insert("upi_manual");
    await expect(insert("bitcoin")).rejects.toThrow(/check|constraint/i);
    await pool.query("DELETE FROM orders WHERE order_number LIKE 'UNAR-T%'");
  });

  it("enforces stock and relationship rules in the database", async () => {
    await expect(pool.query("UPDATE product_variants SET stock = -1")).rejects.toThrow();
    await expect(
      pool.query("INSERT INTO cart_items (cart_id, variant_id, quantity) VALUES ('00000000-0000-4000-8000-000000000000', '9c1d2e3f-4a5b-4c6d-8e7f-0a1b2c3d4e01', 1)"),
    ).rejects.toThrow();
  });
});
