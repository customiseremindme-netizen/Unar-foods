"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight, Expand, ScanText } from "lucide-react";
import { Photo } from "@/components/ui/photo";
import { PRODUCT_PHOTO_SIZES, THUMB_WIDTH, photoUrl } from "@/lib/photos/address";
import { cn } from "@/lib/utils";
import { InstantPhoto, STRIP, STRIP_SLIDE, useStrip, type GalleryImage } from "./photo-strip";
import { PhotoViewer } from "./photo-viewer";

/** Where the mouse points, for the zoom on hover: written straight to the element, so nothing is redrawn by scripts. */
function lookAt(e: PointerEvent<HTMLElement>) {
  if (e.pointerType !== "mouse") return;
  const box = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--look-x", `${((e.clientX - box.left) / box.width) * 100}%`);
  e.currentTarget.style.setProperty("--look-y", `${((e.clientY - box.top) / box.height) * 100}%`);
}

/**
 * Product gallery: photos slide with the finger, with thumbnails, previous/next, arrow
 * keys, a zoom on hover (computers) and a full-screen viewer. Photos use object-fit:
 * contain, so pouches are never cropped or stretched. Pack-label artwork is kept out of
 * the strip and opens separately ("Read the pack label").
 */
export function ProductGallery({ images, labels = [], productName }: { images: GalleryImage[]; labels?: GalleryImage[]; productName: string }) {
  const { ref: strip, index, show, go, handlers } = useStrip(images.length);
  /** Sharp photos that have arrived: id → address. */
  const [ready, setReady] = useState<Readonly<Record<string, string>>>({});
  const [viewer, setViewer] = useState<{ set: "photos" | "labels"; index: number } | null>(null);
  const thumbs = useRef<(HTMLButtonElement | null)[]>([]);
  const thumbStrip = useRef<HTMLDivElement>(null);
  const count = images.length;
  const current = images[index];
  const currentReady = Boolean(current && ready[current.id]);

  // The photo on show comes first. Once it is here, its neighbours are fetched, so the next swipe finds them ready.
  const nextDoor = (i: number) => i === (index + 1) % count || i === (index - 1 + count) % count;
  const shouldLoad = (i: number) => i === index || Boolean(ready[images[i]!.id]) || (currentReady && nextDoor(i));

  // Then the small copy of the pack label, so that opens at once too.
  useEffect(() => {
    if (currentReady) for (const label of labels) new Image().src = photoUrl(label.url, THUMB_WIDTH);
  }, [currentReady, labels]);

  // Keeps the current thumbnail in sight (sideways only: the page itself never moves).
  useEffect(() => {
    const row = thumbStrip.current;
    const thumb = thumbs.current[index];
    if (row && thumb) row.scrollTo({ left: thumb.offsetLeft - (row.clientWidth - thumb.offsetWidth) / 2, behavior: "smooth" });
  }, [index]);

  // Thumbnails: arrow keys move between them (one tab stop for the whole row).
  const onThumbKey = (e: KeyboardEvent, i: number) => {
    const keys: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    let next: number | null = null;
    if (e.key in keys) next = (i + keys[e.key]! + count) % count;
    if (e.key === "Home") next = 0;
    if (e.key === "End") next = count - 1;
    if (next === null) return;
    e.preventDefault();
    show(next);
    thumbs.current[next]?.focus();
  };

  if (!current) {
    return <div className="aspect-square rounded-[2rem] bg-cream-deep" role="img" aria-label="No product images yet" />;
  }

  const arrow =
    "absolute top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-paper/90 text-forest shadow-soft transition-opacity hover:bg-paper lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100";

  return (
    <div className="flex flex-col gap-4 lg:flex-row-reverse">
      <div className="relative min-w-0 flex-1">
        <div className="group relative aspect-square w-full overflow-hidden rounded-[2rem] bg-paper ring-1 ring-line select-none" onPointerMove={lookAt}>
          <div
            ref={strip}
            {...handlers}
            role="group"
            aria-roledescription="carousel"
            aria-label={`Photos of ${productName}`}
            tabIndex={0}
            onKeyDown={(e) => {
              if (count < 2 || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
              e.preventDefault();
              go(e.key === "ArrowRight" ? 1 : -1);
            }}
            onClick={() => setViewer({ set: "photos", index })}
            className={cn(STRIP, "cursor-zoom-in overflow-x-auto")}
          >
            {images.map((img, i) => (
              <div key={img.id} aria-hidden={i !== index} className={STRIP_SLIDE}>
                <div
                  className={cn(
                    "absolute inset-0 origin-[var(--look-x,50%)_var(--look-y,50%)] transition-transform duration-300 ease-out motion-reduce:transition-none",
                    i === index && "lg:group-hover:scale-[1.6]",
                  )}
                >
                  <InstantPhoto
                    src={img.url}
                    alt={img.alt || productName}
                    sizes={PRODUCT_PHOTO_SIZES}
                    load={shouldLoad(i)}
                    priority={i === 0}
                    onReady={(address) => setReady((r) => (r[img.id] === address ? r : { ...r, [img.id]: address }))}
                  />
                </div>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setViewer({ set: "photos", index })}
            className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-paper/90 px-3 py-1.5 text-[0.75rem] font-semibold text-forest shadow-soft transition-colors hover:bg-paper"
            aria-label={`Open full-screen view of image ${index + 1}: ${current.alt || productName}`}
          >
            <Expand className="size-3.5" aria-hidden="true" /> Full screen
          </button>
          {count > 1 ? (
            <>
              <span className="pointer-events-none absolute bottom-4 left-4 rounded-full bg-paper/90 px-3 py-1.5 text-[0.75rem] font-semibold tabular-nums text-forest shadow-soft">
                {index + 1} / {count}
              </span>
              <button type="button" onClick={() => go(-1)} className={cn(arrow, "left-3")} aria-label="Previous image">
                <ChevronLeft className="size-5" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => go(1)} className={cn(arrow, "right-3")} aria-label="Next image">
                <ChevronRight className="size-5" aria-hidden="true" />
              </button>
            </>
          ) : null}
        </div>
        <p className="sr-only" aria-live="polite">
          {`Image ${index + 1} of ${count}: ${current.alt || productName}`}
        </p>
        {labels.length ? (
          <button
            type="button"
            onClick={() => setViewer({ set: "labels", index: 0 })}
            className="mt-3 inline-flex items-center gap-2 rounded-full border border-line bg-paper px-4 py-2 text-[0.82rem] font-semibold text-forest transition-colors hover:border-forest"
          >
            <ScanText className="size-4" aria-hidden="true" /> Read the pack label
          </button>
        ) : null}
      </div>

      {count > 1 ? (
        <div ref={thumbStrip} role="group" aria-label="Product images" className="relative flex gap-3 overflow-x-auto p-1 lg:w-[5.5rem] lg:flex-col lg:overflow-visible">
          {images.map((img, i) => (
            <button
              key={img.id}
              ref={(el) => {
                thumbs.current[i] = el;
              }}
              type="button"
              tabIndex={i === index ? 0 : -1}
              onClick={() => show(i)}
              onKeyDown={(e) => onThumbKey(e, i)}
              aria-current={i === index ? "true" : undefined}
              aria-label={`Show image ${i + 1} of ${count}: ${img.alt || productName}`}
              className={cn(
                "relative block size-16 shrink-0 overflow-hidden rounded-xl bg-paper ring-1 transition-all duration-300 lg:size-20",
                i === index ? "ring-2 ring-forest" : "ring-line opacity-75 hover:opacity-100",
              )}
            >
              <Photo src={img.url} alt="" fill only={THUMB_WIDTH} className="object-contain" />
            </button>
          ))}
        </div>
      ) : null}

      {viewer ? (
        <PhotoViewer
          images={viewer.set === "labels" ? labels : images}
          start={viewer.index}
          title={viewer.set === "labels" ? `${productName} — pack label` : productName}
          ready={ready}
          onClose={(last) => {
            if (viewer.set === "photos") show(last);
            setViewer(null);
          }}
        />
      ) : null}
    </div>
  );
}

/** Photos and a video attached to an approved review. Photos open full screen. */
export function ReviewMediaStrip({ media, author }: { media: { id: string; kind: "image" | "video"; url: string; width: number | null; height: number | null }[]; author: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const photos = media.filter((m) => m.kind === "image");
  const videos = media.filter((m) => m.kind === "video");
  if (!media.length) return null;
  const images: GalleryImage[] = photos.map((p, i) => ({ id: p.id, url: p.url, alt: `Photo ${i + 1} from ${author}'s review`, kind: "review", width: p.width, height: p.height }));
  return (
    <div className="mt-4 space-y-3">
      {photos.length ? (
        <ul className="flex flex-wrap gap-2" aria-label="Photos from this review">
          {images.map((img, i) => (
            <li key={img.id}>
              <button type="button" onClick={() => setOpen(i)} className="relative block size-20 overflow-hidden rounded-xl bg-cream-deep ring-1 ring-line" aria-label={`Open ${img.alt}`}>
                <Photo src={img.url} alt="" fill sizes="80px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {videos.map((v) => (
        <video key={v.id} src={v.url} controls preload="metadata" playsInline className="aspect-video w-full max-w-md rounded-xl bg-forest-deep" aria-label={`Video from ${author}'s review`} />
      ))}
      {open !== null ? <PhotoViewer images={images} start={open} title={`Photos from ${author}`} onClose={() => setOpen(null)} /> : null}
    </div>
  );
}
