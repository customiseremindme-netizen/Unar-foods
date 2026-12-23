import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import { getPool } from "@/lib/db/pool";

/**
 * Where an uploaded image (/media/<id>.<ext>) is used on the site.
 *
 * Every place that can hold an image address is checked: products and their
 * photos, categories, homepage sections (draft and live), pages and journal
 * posts, banners, Instagram tiles, store settings (logo, share image) and past
 * orders (each order keeps the photo it was bought with, so those images are
 * never "unused" while the order exists).
 */
export type MediaUsage = Map<string, string[]>;

type Source = { label: (row: RowDataPacket) => string; sql: string };

const SOURCES: Source[] = [
  { sql: "SELECT pi.url AS text, p.title AS name FROM product_images pi LEFT JOIN products p ON p.id = pi.product_id", label: (r) => `Product photo: ${r.name ?? "a product"}` },
  { sql: "SELECT CONCAT_WS(' ', og_image_url, description_md) AS text, title AS name FROM products", label: (r) => `Product: ${r.name}` },
  { sql: "SELECT CONCAT_WS(' ', image_url, description) AS text, name FROM categories", label: (r) => `Category: ${r.name}` },
  { sql: "SELECT CAST(content AS CHAR) AS text, type AS name, state FROM cms_sections", label: (r) => `Homepage section (${r.state === "draft" ? "draft" : "live"}): ${r.name}` },
  { sql: "SELECT CONCAT_WS(' ', cover_image_url, body_md) AS text, title AS name, state FROM cms_pages", label: (r) => `Page${r.state === "draft" ? " (draft)" : ""}: ${r.name}` },
  { sql: "SELECT CONCAT_WS(' ', image_url, body) AS text, title AS name FROM banners", label: (r) => `Banner: ${r.name ?? "untitled"}` },
  { sql: "SELECT image_url AS text, caption AS name FROM instagram_posts", label: () => "Instagram tile" },
  { sql: "SELECT CAST(value AS CHAR) AS text, `key` AS name FROM settings", label: (r) => `Settings: ${r.name}` },
  { sql: "SELECT DISTINCT image_url AS text, '' AS name FROM order_items WHERE image_url LIKE '%/media/%'", label: () => "Past orders" },
];

/** Finds "/media/<file>" addresses in a piece of text. */
function mediaRefs(text: string): string[] {
  return text.match(/\/media\/[A-Za-z0-9._-]+/g) ?? [];
}

/** Returns, for each uploaded image URL that is used anywhere, the places that use it. */
export async function getMediaUsage(): Promise<MediaUsage> {
  const pool = getPool();
  const usage: MediaUsage = new Map();
  if (!pool) return usage;
  for (const source of SOURCES) {
    let rows: RowDataPacket[] = [];
    try {
      [rows] = await pool.query<RowDataPacket[]>(source.sql);
    } catch (error) {
      // A table or column that doesn't exist on an older database just has no images.
      // Any other failure must stop here: guessing "unused" could delete images still on the site.
      const code = (error as { code?: string }).code;
      if (code === "ER_NO_SUCH_TABLE" || code === "ER_BAD_FIELD_ERROR") continue;
      throw error;
    }
    for (const row of rows) {
      const refs = new Set(mediaRefs(String(row.text ?? "")));
      if (!refs.size) continue;
      const label = source.label(row);
      for (const url of refs) {
        const list = usage.get(url) ?? [];
        if (!list.includes(label)) list.push(label);
        usage.set(url, list);
      }
    }
  }
  return usage;
}

/** The places that use one image ([] when unused). */
export async function getUsageFor(url: string): Promise<string[]> {
  return (await getMediaUsage()).get(url) ?? [];
}
