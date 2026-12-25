import { randomUUID } from "node:crypto";
import type { Pool, RowDataPacket } from "mysql2/promise";
import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import { getReadyPool } from "@/lib/db/install";
import { PHOTO_WIDTHS } from "@/lib/photos/address";

/** Needs TEST_DATABASE_URL (see tests/README.md). */
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("ready-made photo sizes", () => {
  let pool: Pool;
  let store: typeof import("@/lib/photos/store");

  beforeAll(async () => {
    const u = new URL(url!);
    Object.assign(process.env, { DB_HOST: u.hostname, DB_PORT: u.port || "3306", DB_USER: decodeURIComponent(u.username), DB_PASSWORD: decodeURIComponent(u.password), DB_NAME: u.pathname.slice(1) });
    process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL = "true"; // local test databases only
    pool = await getReadyPool();
    store = await import("@/lib/photos/store");
  });

  async function upload(size: number): Promise<{ id: string; photo: string }> {
    const id = randomUUID();
    const data = await sharp({ create: { width: size, height: size, channels: 3, background: "#6b8e23" } }).webp().toBuffer();
    await pool.execute("INSERT INTO media_assets (id, url, storage_path, mime_type, size_bytes, width, height, alt, data) VALUES (?, ?, ?, 'image/webp', ?, ?, ?, '', ?)", [
      id, `/media/${id}.webp`, `${id}.webp`, data.length, size, size, data,
    ]);
    return { id, photo: `/media/${id}.webp` };
  }
  const kept = async (photo: string) => (await pool.query<RowDataPacket[]>("SELECT width, version FROM photo_sizes WHERE photo = ? ORDER BY width", [photo]))[0];

  it("makes a size once, never larger than the photo, and keeps it", async () => {
    const { photo } = await upload(500);
    const [a, b] = await Promise.all([store.getPhotoSize(photo, 256), store.getPhotoSize(photo, 256)]);
    expect((await sharp(a!.data).metadata()).width).toBe(256);
    expect(b!.data.equals(a!.data)).toBe(true);
    expect((await sharp((await store.getPhotoSize(photo, 1200))!.data).metadata()).width).toBe(500);
    expect((await kept(photo)).map((r) => r.width)).toEqual([256, 1200]);

    // From here on it comes from the database, even without the original.
    await pool.execute("UPDATE photo_sizes SET data = 'kept' WHERE photo = ? AND width = 256", [photo]);
    expect((await store.getPhotoSize(photo, 256))!.data.toString()).toBe("kept");
    // A copy made with older settings is replaced.
    await pool.execute("UPDATE photo_sizes SET version = 'old' WHERE photo = ? AND width = 256", [photo]);
    expect((await sharp((await store.getPhotoSize(photo, 256))!.data).metadata()).width).toBe(256);
    expect(await kept(photo)).toHaveLength(2);
  });

  it("deletes the copies together with the photo", async () => {
    const { id, photo } = await upload(300);
    await store.getPhotoSize(photo, 96);
    expect(await kept(photo)).toHaveLength(1);
    await pool.execute("DELETE FROM media_assets WHERE id = ?", [id]);
    expect(await kept(photo)).toHaveLength(0);
    expect(await store.getPhotoSize(photo, 96)).toBeNull();
  });

  it("prepares everything that is missing, and nothing twice", async () => {
    const { photo } = await upload(120);
    const damaged = randomUUID();
    await pool.execute("INSERT INTO media_assets (id, url, storage_path, mime_type, size_bytes, width, height, alt, data) VALUES (?, ?, ?, 'image/webp', 3, 1, 1, '', 'bad')", [damaged, `/media/${damaged}.webp`, `${damaged}.webp`]);
    expect(await store.prepareAllPhotos(0)).toBeGreaterThanOrEqual(PHOTO_WIDTHS.length);
    expect((await kept(photo)).map((r) => r.width)).toEqual([...PHOTO_WIDTHS]);
    expect(await kept("/brand/unar-logo-transparent.webp")).toHaveLength(PHOTO_WIDTHS.length);
    // Only the damaged one is tried again, and it doesn't stop the rest.
    expect(await store.prepareAllPhotos(0)).toBe(0);
    await pool.execute("DELETE FROM media_assets WHERE id = ?", [damaged]);
  }, 120_000);

  it("doesn't know photos that don't exist", async () => {
    expect(await store.getPhotoSize(`/media/${randomUUID()}.webp`, 256)).toBeNull();
    expect(await store.getPhotoSize("/images/nothing-here.webp", 256)).toBeNull();
  });
});
