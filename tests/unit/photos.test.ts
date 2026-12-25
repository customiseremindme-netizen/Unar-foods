import { describe, expect, it } from "vitest";
import { PHOTO_WIDTHS, PRODUCT_PHOTO_SIZES, parsePhotoAddress, photoSrcSet, photoUrl } from "@/lib/photos/address";

const UPLOAD = "/media/08252fa1-a2fb-40f6-b117-12778bafb065.webp";
const BUNDLED = "/images/products/dry-fruits-seeds/01-main-hero-pouch.webp";

describe("photo addresses", () => {
  it("gives every photo a plain address per size, and reads it back", () => {
    expect(photoUrl(UPLOAD, 256)).toBe("/photo/256/08252fa1-a2fb-40f6-b117-12778bafb065.webp");
    expect(photoUrl(BUNDLED, 1200)).toBe(`/photo/1200${BUNDLED}`);
    for (const photo of [UPLOAD, BUNDLED, "/brand/unar-logo-transparent.webp"]) {
      for (const width of PHOTO_WIDTHS) {
        const [, , size, ...path] = photoUrl(photo, width).split("/");
        expect(parsePhotoAddress(size!, path)).toEqual({ photo, width });
      }
    }
  });

  it("leaves anything without ready-made sizes alone", () => {
    for (const other of ["/brand/logo.svg", "/review-media/08252fa1-a2fb-40f6-b117-12778bafb065.webp", "blob:https://unarfoods.com/x", "data:image/png;base64,AA", "https://example.com/images/a.webp", "/media/not-an-id.webp"]) {
      expect(photoUrl(other, 256)).toBe(other);
      expect(photoSrcSet(other, "100vw")).toBeNull();
    }
  });

  it("refuses sizes and addresses that don't exist", () => {
    for (const width of ["0", "255", "300", "0256", "256.0", "2e2", "9999", ""]) expect(parsePhotoAddress(width, ["images", "a.webp"])).toBeNull();
    for (const path of [[], ["..", "package.json"], ["images", "..", "..", "secret.webp"], ["images", "%2e%2e", "secret.webp"], ["images", "a.png"], ["images"], ["api", "x.webp"], ["review-media", "x.webp"], ["a b.webp"], ["images", "", "a.webp"]]) {
      expect(parsePhotoAddress("256", path), path.join("/")).toBeNull();
    }
  });

  it("offers only the sizes a screen could need", () => {
    const widths = (sizes: string) => photoSrcSet(UPLOAD, sizes)!.split(", ").map((s) => Number(s.split(" ")[1]!.slice(0, -1)));
    expect(widths("64px")).toEqual([96, 256]);
    expect(widths("(min-width: 1024px) 190px, 150px")).toEqual([256, 384, 640]);
    expect(widths(PRODUCT_PHOTO_SIZES)).toEqual([256, 384, 640, 828, 1200, 1920]);
  });
});
