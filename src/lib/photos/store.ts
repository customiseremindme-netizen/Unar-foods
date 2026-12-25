import "server-only";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import type { RowDataPacket } from "mysql2/promise";
import sharp from "sharp";
import { getReadyPool } from "@/lib/db/install";
import { logError, logInfo } from "@/lib/monitoring";
import { PHOTO_WIDTHS, isBundledPhoto, uploadId, type PhotoWidth } from "./address";

/**
 * Makes each photo size once and keeps it in the database (table photo_sizes), so it
 * survives deploys. Uploads are prepared right after they are saved; anything still
 * missing is prepared in the background when the server starts. If a visitor asks for
 * a size before that, it is made on the spot and kept.
 */

/** MySQL's "that row doesn't exist": the photo a size belongs to is gone. */
const ER_NO_REFERENCED_ROW = 1452;

/** Change this when the settings in makeSize() change: every size is then made again. */
const RECIPE = "1";

// One processor core per photo, so preparing photos never slows down the pages.
sharp.concurrency(1);

const PUBLIC_DIR = path.join(process.cwd(), "public");

/** Work in progress, shared by everything on this server that asks for the same size. */
const shared = globalThis as unknown as { __unarPhotoJobs?: Map<string, Promise<Buffer | null>>; __unarPhotoVersions?: Map<string, string> };
const jobs = (shared.__unarPhotoJobs ??= new Map());
const versions = (shared.__unarPhotoVersions ??= new Map());

/**
 * Tells copies of an older photo apart from the current one. Uploads never change
 * (a new upload gets a new id); photos shipped with the site can change with a deploy.
 */
async function versionOf(photo: string): Promise<string | null> {
  if (uploadId(photo)) return RECIPE;
  if (!isBundledPhoto(photo)) return null;
  const known = versions.get(photo);
  if (known) return known;
  const file = await readFile(path.join(PUBLIC_DIR, photo)).catch(() => null);
  if (!file) return null;
  const version = `${RECIPE}-${createHash("sha256").update(file).digest("hex").slice(0, 16)}`;
  versions.set(photo, version);
  return version;
}

async function readOriginal(photo: string): Promise<Buffer | null> {
  const id = uploadId(photo);
  if (!id) return readFile(path.join(PUBLIC_DIR, photo)).catch(() => null);
  const pool = await getReadyPool();
  const [rows] = await pool.query<RowDataPacket[]>("SELECT data FROM media_assets WHERE id = ? AND mime_type <> 'image/svg+xml'", [id]);
  return (rows[0]?.data as Buffer | undefined) ?? null;
}

async function makeSize(original: Buffer, width: PhotoWidth): Promise<Buffer> {
  const image = sharp(original, { failOn: "error", limitInputPixels: 60_000_000 });
  const { hasAlpha } = await image.metadata();
  return image
    .resize({ width, withoutEnlargement: true })
    // See-through artwork (the logo) keeps crisper edges; smartSubsample keeps small red pack text clean.
    // Effort 4 is as small as 6 within a few percent, and many times faster for see-through images.
    .webp(hasAlpha ? { quality: 90, alphaQuality: 100, effort: 4 } : { quality: 75, effort: 4, smartSubsample: true })
    .toBuffer();
}

async function makeAndKeep(photo: string, width: PhotoWidth, version: string): Promise<Buffer | null> {
  const original = await readOriginal(photo);
  if (!original) return null;
  const data = await makeSize(original, width);
  try {
    const pool = await getReadyPool();
    await pool.execute(
      `INSERT INTO photo_sizes (photo, width, version, media_id, size_bytes, data) VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE version = VALUES(version), size_bytes = VALUES(size_bytes), data = VALUES(data)`,
      [photo, width, version, uploadId(photo), data.length, data],
    );
  } catch (error) {
    // Deleted in the media library while this was being made.
    if ((error as { errno?: number }).errno === ER_NO_REFERENCED_ROW) return null;
    // The visitor still gets the photo; keeping it is tried again next time.
    logError("photos.keep", error, { photo, width });
  }
  return data;
}

/** One size of a photo, or null if the photo doesn't exist. */
export async function getPhotoSize(photo: string, width: PhotoWidth): Promise<{ data: Buffer; version: string } | null> {
  const version = await versionOf(photo);
  if (!version) return null;
  const pool = await getReadyPool();
  const [rows] = await pool.query<RowDataPacket[]>("SELECT data FROM photo_sizes WHERE photo = ? AND width = ? AND version = ?", [photo, width, version]);
  if (rows[0]) return { data: rows[0].data as Buffer, version };
  const key = `${width}${photo}`;
  let job = jobs.get(key);
  if (!job) {
    job = makeAndKeep(photo, width, version).finally(() => jobs.delete(key));
    jobs.set(key, job);
  }
  const data = await job;
  return data ? { data, version } : null;
}

/** Makes every size of a newly uploaded photo in the background. */
export function preparePhoto(photo: string): void {
  void (async () => {
    for (const width of PHOTO_WIDTHS) await getPhotoSize(photo, width);
  })().catch((error) => logError("photos.prepare", error, { photo }));
}

async function bundledPhotos(): Promise<string[]> {
  const found = await Promise.all(
    ["images", "brand"].map(async (dir) => {
      const files = await readdir(path.join(PUBLIC_DIR, dir), { recursive: true }).catch(() => [] as string[]);
      return files.map((f) => `/${dir}/${f.split(path.sep).join("/")}`);
    }),
  );
  return found.flat().filter(isBundledPhoto).sort();
}

/**
 * Makes every photo size that is still missing, one at a time with a short rest in
 * between. Only one server process does this at once. Returns how many were made.
 */
export async function prepareAllPhotos(restMs = 150): Promise<number> {
  const pool = await getReadyPool();
  const conn = await pool.getConnection();
  const LOCK = "LEFT(CONCAT('unar_photos:', DATABASE()), 64)";
  try {
    const [lock] = await conn.query<RowDataPacket[]>(`SELECT GET_LOCK(${LOCK}, 0) AS ok`);
    if (Number(lock[0]?.ok) !== 1) return 0;
    try {
      const [uploads] = await conn.query<RowDataPacket[]>(
        "SELECT id FROM media_assets WHERE mime_type = 'image/webp' AND data IS NOT NULL ORDER BY created_at DESC",
      );
      const [kept] = await conn.query<RowDataPacket[]>("SELECT photo, width, version FROM photo_sizes");
      const have = new Set(kept.map((r) => `${r.photo}|${r.width}|${r.version}`));
      let made = 0;
      for (const photo of [...uploads.map((r) => `/media/${String(r.id).toLowerCase()}.webp`), ...(await bundledPhotos())]) {
        const version = await versionOf(photo);
        for (const width of PHOTO_WIDTHS) {
          if (!version || have.has(`${photo}|${width}|${version}`)) continue;
          try {
            if (await getPhotoSize(photo, width)) made++;
          } catch (error) {
            // One damaged photo must not stop the others.
            logError("photos.prepare", error, { photo, width });
            break;
          }
          await new Promise((done) => setTimeout(done, restMs));
        }
      }
      if (made) logInfo("photos", `Prepared ${made} photo sizes`);
      return made;
    } finally {
      await conn.query(`SELECT RELEASE_LOCK(${LOCK})`).catch(() => undefined);
    }
  } finally {
    conn.release();
  }
}
