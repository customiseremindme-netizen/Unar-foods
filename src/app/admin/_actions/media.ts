"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { processAndStoreImage, type UploadedImage } from "@/lib/admin/media";
import { check, runAdminAction, type ActionResult } from "@/lib/admin/action";
import { logAdminAction } from "@/lib/audit";
import { BUNDLED_MEDIA } from "@/lib/admin/bundled-media";
import { getMediaUsage, getUsageFor } from "@/lib/admin/media-usage";
import { getPool } from "@/lib/db/pool";
import { revalidateStorefront } from "@/lib/cache";

/** Uploads an image to the media library (used by every image field in the dashboard). */
export async function uploadMediaAction(formData: FormData): Promise<ActionResult<UploadedImage>> {
  return runAdminAction(["media.write", "products.write"], async ({ user }) => {
    const file = formData.get("file");
    const folder = String(formData.get("folder") ?? "uploads");
    const alt = String(formData.get("alt") ?? "").slice(0, 200);
    const allowSvg = formData.get("allowSvg") === "1";
    const uploaded = await processAndStoreImage(file as File, folder, { allowSvg, alt, uploadedBy: user.id });
    await logAdminAction({ action: "media.upload", entityType: "media", entityId: uploaded.id, summary: `Uploaded image ${uploaded.storagePath}` });
    revalidatePath("/admin/content/media");
    return { ok: true, message: "Image uploaded.", data: uploaded };
  });
}

export async function listMediaAction(): Promise<ActionResult<{ id: string; url: string; alt: string; width: number | null; height: number | null }[]>> {
  return runAdminAction(["media.write", "products.write"], async ({ db }) => {
    const { data } = check(
      await db.from("media_assets").select("id, url, alt, width, height").order("created_at", { ascending: false }).limit(200),
    );
    // Built-in images (shipped with the site) are listed after uploads.
    const bundled = BUNDLED_MEDIA.map((b) => ({ id: `bundled:${b.url}`, url: b.url, alt: b.alt, width: b.width, height: b.height }));
    return { ok: true, message: null, data: [...(data ?? []), ...bundled] };
  });
}

/**
 * Saves an image's description (alt text). The same description is also given to
 * product photos, banners, Instagram tiles and page covers that use this image,
 * where their description is still empty, the old one, or just the product name —
 * so one edit fixes it everywhere without overwriting text written by hand.
 */
export async function updateMediaAltAction(id: string, alt: string): Promise<ActionResult> {
  return runAdminAction("media.write", async ({ db }) => {
    z.uuid().parse(id);
    const next = alt.trim().slice(0, 200);
    const { data } = check(await db.from("media_assets").select("url, alt").eq("id", id).single());
    check(await db.from("media_assets").update({ alt: next }).eq("id", id));
    const pool = getPool();
    let spread = 0;
    if (pool && next) {
      const url = data!.url as string;
      const old = String(data!.alt ?? "");
      const [a] = await pool.query(
        "UPDATE product_images pi JOIN products p ON p.id = pi.product_id SET pi.alt = ? WHERE pi.url = ? AND (pi.alt = '' OR pi.alt = ? OR pi.alt = p.title)",
        [next, url, old],
      );
      const [b] = await pool.query("UPDATE banners SET image_alt = ? WHERE image_url = ? AND (image_alt IS NULL OR image_alt = '' OR image_alt = ?)", [next, url, old]);
      const [c] = await pool.query("UPDATE instagram_posts SET image_alt = ? WHERE image_url = ? AND (image_alt = '' OR image_alt = ?)", [next, url, old]);
      const [d] = await pool.query("UPDATE cms_pages SET cover_image_alt = ? WHERE cover_image_url = ? AND (cover_image_alt IS NULL OR cover_image_alt = '' OR cover_image_alt = ?)", [next, url, old]);
      spread = [a, b, c, d].reduce((n, r) => n + Number((r as { affectedRows?: number }).affectedRows ?? 0), 0);
    }
    if (spread) revalidateStorefront();
    revalidatePath("/admin/content/media");
    return { ok: true, message: spread ? `Saved — also updated on ${spread} place${spread === 1 ? "" : "s"} that use this image.` : "Saved." };
  });
}

/** Deletes one image, but only if nothing on the site still uses it. */
export async function deleteMediaAction(id: string): Promise<ActionResult> {
  return runAdminAction("media.write", async ({ db }) => {
    z.uuid().parse(id);
    const { data } = check(await db.from("media_assets").select("storage_path, url").eq("id", id).single());
    const usedIn = await getUsageFor(data!.url as string);
    if (usedIn.length) {
      return { ok: false, message: `This image is still used (${usedIn.slice(0, 3).join("; ")}${usedIn.length > 3 ? "…" : ""}). Replace it there first.` };
    }
    check(await db.from("media_assets").delete().eq("id", id));
    await logAdminAction({ action: "media.delete", entityType: "media", entityId: id, summary: `Deleted image ${data!.storage_path}` });
    revalidatePath("/admin/content/media");
    return { ok: true, message: "Image deleted." };
  });
}

/** Deletes every uploaded image that nothing on the site uses (past orders count as use). */
export async function deleteUnusedMediaAction(): Promise<ActionResult> {
  return runAdminAction("media.write", async ({ db }) => {
    const { data } = check(await db.from("media_assets").select("id, url, storage_path").limit(2000));
    const usage = await getMediaUsage();
    const unused = (data ?? []).filter((m) => !usage.has(m.url as string));
    if (!unused.length) return { ok: true, message: "Every uploaded image is in use — nothing to remove." };
    for (const m of unused) check(await db.from("media_assets").delete().eq("id", m.id as string));
    await logAdminAction({
      action: "media.delete_unused",
      entityType: "media",
      entityId: "library",
      summary: `Deleted ${unused.length} unused image(s): ${unused.map((m) => m.storage_path).join(", ").slice(0, 900)}`,
    });
    revalidatePath("/admin/content/media");
    return { ok: true, message: `Removed ${unused.length} unused image${unused.length === 1 ? "" : "s"}.` };
  });
}
