import { isBuildPhase } from "@/lib/db/pool";
import { logError } from "@/lib/monitoring";
import { parsePhotoAddress, uploadId } from "@/lib/photos/address";
import { getPhotoSize } from "@/lib/photos/store";

export const dynamic = "force-dynamic";

/** Serves one ready-made size of a photo: /photo/<width>/<id>.webp or /photo/<width>/images/….webp */
export async function GET(request: Request, { params }: { params: Promise<{ width: string; path: string[] }> }) {
  const { width, path } = await params;
  const wanted = parsePhotoAddress(width, path);
  if (!wanted || isBuildPhase()) return new Response("Not found", { status: 404 });
  try {
    const file = await getPhotoSize(wanted.photo, wanted.width);
    if (!file) return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
    const headers: Record<string, string> = {
      // An uploaded photo never changes at its address; a photo shipped with the site may change with a deploy.
      "cache-control": uploadId(wanted.photo) ? "public, max-age=31536000, immutable" : "public, max-age=604800",
      etag: `"${file.version}-${file.data.length}"`,
      "x-content-type-options": "nosniff",
    };
    if (request.headers.get("if-none-match") === headers.etag) return new Response(null, { status: 304, headers });
    return new Response(new Uint8Array(file.data), { headers: { ...headers, "content-type": "image/webp", "content-length": String(file.data.length) } });
  } catch (error) {
    // Better the full photo than none.
    logError("photo.serve", error, wanted);
    return new Response(null, { status: 307, headers: { location: wanted.photo, "cache-control": "no-store" } });
  }
}
