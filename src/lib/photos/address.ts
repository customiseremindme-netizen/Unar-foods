/**
 * Addresses of the ready-made photo sizes.
 *
 * Every photo is kept in a few fixed widths, each at its own plain address
 * (/photo/<width>/…), so browsers and the CDN can keep it. The sizes are made once
 * and stored (see store.ts): nothing is converted while a visitor waits.
 */
export const PHOTO_WIDTHS = [96, 256, 384, 640, 828, 1200, 1920] as const;
export type PhotoWidth = (typeof PHOTO_WIDTHS)[number];

/** The small copy used for thumbnails, and as the first glimpse of a photo that is still loading. */
export const THUMB_WIDTH: PhotoWidth = 256;

/**
 * Photos on phones are about 90% of the screen wide. Asking for a little less makes phones
 * take the 828 px file: still over two dots per pixel, for 40% less data than the next size up.
 */
export const ON_PHONES = "68vw";

/**
 * How wide a product photo is on screen. Cards, the product page and the quick view share
 * this, so they ask for the same file: a photo seen on one page is already there on the next.
 */
export const PRODUCT_PHOTO_SIZES = `(min-width: 1024px) 42vw, (min-width: 640px) 50vw, ${ON_PHONES}`;

/** Uploaded in the dashboard: /media/<id>.webp */
const UPLOAD = /^\/media\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.webp$/i;
/** Shipped with the site: /images/… and /brand/…. Plain names only, so an address can't point anywhere else. */
const BUNDLED = /^\/(?:images|brand)(?:\/[a-z0-9-]+)+\.webp$/i;

/** The id of an uploaded photo, or null for any other address. */
export function uploadId(photo: string): string | null {
  return UPLOAD.exec(photo)?.[1].toLowerCase() ?? null;
}

export function isBundledPhoto(photo: string): boolean {
  return BUNDLED.test(photo);
}

/** Address of one size of a photo. Anything without ready-made sizes (SVG, review photos, previews) stays as it is. */
export function photoUrl(photo: string, width: PhotoWidth): string {
  const id = uploadId(photo);
  if (id) return `/photo/${width}/${id}.webp`;
  return isBundledPhoto(photo) ? `/photo/${width}${photo}` : photo;
}

/** Reads /photo/<width>/<path> back into the photo it belongs to, or null if there is no such size. */
export function parsePhotoAddress(width: string, path: string[]): { photo: string; width: PhotoWidth } | null {
  const size = PHOTO_WIDTHS.find((w) => String(w) === width);
  if (!size) return null;
  const photo = path.length === 1 ? `/media/${path[0]}` : `/${path.join("/")}`;
  if (path.length === 1 ? uploadId(photo) : isBundledPhoto(photo)) return { photo, width: size };
  return null;
}

/** The sizes worth offering for a photo shown at `sizes` (an <img sizes> value), or null if it has none. */
export function photoSrcSet(photo: string, sizes: string): string | null {
  if (!uploadId(photo) && !isBundledPhoto(photo)) return null;
  // Smallest and largest number of pixels any phone or computer could need.
  const shown = [...sizes.replace(/\([^)]*\)/g, "").matchAll(/([\d.]+)(px|rem|vw)/g)].map(([, n, unit]) => ({ n: Number(n) * (unit === "rem" ? 16 : 1), vw: unit === "vw" }));
  const least = Math.min(...shown.map((s) => (s.vw ? s.n * 3.2 : s.n)));
  const most = Math.max(...shown.map((s) => (s.vw ? s.n * 28.8 : s.n * 3)));
  const largest = PHOTO_WIDTHS.find((w) => w >= most) ?? PHOTO_WIDTHS[PHOTO_WIDTHS.length - 1];
  return PHOTO_WIDTHS.filter((w) => w >= least && w <= largest)
    .map((w) => `${photoUrl(photo, w)} ${w}w`)
    .join(", ");
}
