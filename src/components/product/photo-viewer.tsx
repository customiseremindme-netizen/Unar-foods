"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight, Minus, Plus, X } from "lucide-react";
import { Photo } from "@/components/ui/photo";
import { ON_PHONES, THUMB_WIDTH, photoUrl } from "@/lib/photos/address";
import { cn } from "@/lib/utils";
import { InstantPhoto, STRIP, STRIP_SLIDE, lessMotion, useStrip, type GalleryImage } from "./photo-strip";

/** On phones the same as in the gallery, so the photo a visitor taps is already here. */
const VIEWER_SIZES = `(min-width: 1024px) 60vw, (min-width: 640px) 100vw, ${ON_PHONES}`;
/** What phones show at normal size; only photos with more detail than this are fetched again when zooming in. */
const SHARP_ENOUGH = 828;
/** Small print stays readable at 4x in this size, for about half the data of the original. */
const DETAIL_WIDTH = 1920;
const ZOOM_STEPS = [1, 2, 4];
const MAX_ZOOM = 4;
/** A press that moves less than this is a tap. */
const TAP_PX = 8;
const SWIPE_PX = 45;

type Point = { x: number; y: number };
const MIDDLE: Point = { x: 0, y: 0 };
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/**
 * Full-screen viewer on the native <dialog> (focus stays inside, Escape closes).
 * Swipe or use the arrow keys to move between photos. Zoom by pinching, with a double tap
 * or click, the mouse wheel or the +/− buttons; drag to look around a zoomed photo.
 */
export function PhotoViewer({
  images,
  start,
  title,
  ready = {},
  onClose,
}: {
  images: GalleryImage[];
  start: number;
  title: string;
  /** Photos the page has already loaded: id → address. Shown at once while a larger one arrives. */
  ready?: Readonly<Record<string, string>>;
  onClose: (index: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { ref: strip, index, show, handlers } = useStrip(images.length, start);
  const count = images.length;
  const current = images[index]!;

  /** The first photo is sharp: now fetch the others, ready for the next swipe. */
  const [settled, setSettled] = useState(false);
  const [zoomed, setZoomed] = useState<"no" | "some" | "max">("no");
  /** Photos that were zoomed into: these get the largest size. */
  const [detailed, setDetailed] = useState<readonly string[]>([]);

  const layers = useRef<(HTMLDivElement | null)[]>([]);
  const view = useRef({ zoom: 1, x: 0, y: 0 });
  const fingers = useRef(new Map<number, Point>());
  const press = useRef<(Point & { moved: boolean }) | null>(null);
  const lastTap = useRef(0);

  // Before the first paint, so the viewer never flashes in late.
  useLayoutEffect(() => {
    dialog.current?.showModal();
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  }, []);

  /** Zooms and moves the photo on show. Written straight to the element, so it keeps up with the fingers. */
  const draw = (next: { zoom: number; x: number; y: number }, glide: boolean) => {
    const layer = layers.current[index];
    if (!layer) return;
    const zoom = clamp(next.zoom, 1, MAX_ZOOM);
    // Never further than the photo's own edge.
    const roomX = ((zoom - 1) * layer.clientWidth) / 2;
    const roomY = ((zoom - 1) * layer.clientHeight) / 2;
    view.current = { zoom, x: clamp(next.x, -roomX, roomX), y: clamp(next.y, -roomY, roomY) };
    layer.style.transition = glide && !lessMotion() ? "transform 0.22s ease-out" : "none";
    layer.style.transform = `translate3d(${view.current.x}px, ${view.current.y}px, 0) scale(${zoom})`;
    setZoomed(zoom === 1 ? "no" : zoom === MAX_ZOOM ? "max" : "some");
    if (zoom > 1 && !detailed.includes(current.id) && (current.width ?? Infinity) > SHARP_ENOUGH) setDetailed([...detailed, current.id]);
  };

  /** Zooms while the point `at` stays where it is; `slide` moves the photo along with the fingers. */
  const zoomTo = (zoom: number, at: Point, glide: boolean, slide: Point = MIDDLE) => {
    const from = view.current;
    const to = clamp(zoom, 1, MAX_ZOOM);
    const k = to / from.zoom;
    draw({ zoom: to, x: at.x - (at.x - from.x) * k + slide.x, y: at.y - (at.y - from.y) * k + slide.y }, glide);
  };
  const stepZoom = (direction: 1 | -1) => {
    const { zoom } = view.current;
    const next = direction > 0 ? ZOOM_STEPS.find((z) => z > zoom + 0.05) : ZOOM_STEPS.findLast((z) => z < zoom - 0.05);
    zoomTo(next ?? zoom, MIDDLE, true);
  };
  const turnTo = (next: number) => {
    if (view.current.zoom > 1) draw({ zoom: 1, ...MIDDLE }, false);
    show(next);
  };
  const turn = (delta: number) => turnTo((index + delta + count) % count);

  /** A spot on the screen, measured from the middle of the photo area. */
  const spot = (e: { clientX: number; clientY: number }): Point => {
    const box = strip.current!.getBoundingClientRect();
    return { x: e.clientX - box.left - box.width / 2, y: e.clientY - box.top - box.height / 2 };
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const step = 60;
    const moves: Record<string, Point> = { ArrowLeft: { x: step, y: 0 }, ArrowRight: { x: -step, y: 0 }, ArrowUp: { x: 0, y: step }, ArrowDown: { x: 0, y: -step } };
    const move = moves[e.key];
    if (move && view.current.zoom > 1) {
      e.preventDefault();
      draw({ zoom: view.current.zoom, x: view.current.x + move.x, y: view.current.y + move.y }, true);
    } else if (count > 1 && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
      e.preventDefault();
      turn(e.key === "ArrowRight" ? 1 : -1);
    } else if (e.key === "+" || e.key === "=") stepZoom(1);
    else if (e.key === "-") stepZoom(-1);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    fingers.current.set(e.pointerId, spot(e));
    press.current = { ...spot(e), moved: fingers.current.size > 1 };
    if (e.pointerType === "mouse") e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent) => {
    const before = fingers.current.get(e.pointerId);
    if (!before) return;
    const now = spot(e);
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    fingers.current.set(e.pointerId, now);
    if (press.current && Math.hypot(now.x - press.current.x, now.y - press.current.y) > TAP_PX) press.current.moved = true;
    if (other) {
      // Pinch: the photo grows between the fingers and moves with them.
      const spread = Math.hypot(now.x - other.x, now.y - other.y) / Math.max(1, Math.hypot(before.x - other.x, before.y - other.y));
      const between = { x: (before.x + other.x) / 2, y: (before.y + other.y) / 2 };
      zoomTo(view.current.zoom * spread, between, false, { x: (now.x - before.x) / 2, y: (now.y - before.y) / 2 });
    } else if (view.current.zoom > 1) {
      draw({ zoom: view.current.zoom, x: view.current.x + now.x - before.x, y: view.current.y + now.y - before.y }, false);
    }
  };
  const onPointerEnd = (e: PointerEvent, cancelled: boolean) => {
    if (!fingers.current.delete(e.pointerId) || fingers.current.size) return;
    const from = press.current;
    press.current = null;
    // Almost back to normal size: let it settle there.
    if (view.current.zoom > 1 && view.current.zoom < 1.08) return draw({ zoom: 1, ...MIDDLE }, true);
    if (cancelled || !from) return;
    const at = spot(e);
    if (from.moved) {
      // Touch swipes are the browser's own scrolling; a mouse can drag to the next photo.
      if (e.pointerType === "mouse" && view.current.zoom === 1 && count > 1 && Math.abs(at.x - from.x) > SWIPE_PX) turn(at.x < from.x ? 1 : -1);
      return;
    }
    // A click (mouse) or a double tap (touch) zooms in on that spot, and back out.
    const twice = e.timeStamp - lastTap.current < 320;
    lastTap.current = twice ? 0 : e.timeStamp;
    if (e.pointerType === "mouse" || twice) zoomTo(view.current.zoom > 1 ? 1 : 2, at, true);
  };

  // These two have to be able to stop the browser's own reaction, which React's handlers can't.
  const onWheel = useEffectEvent((e: WheelEvent) => {
    if (!e.ctrlKey && view.current.zoom === 1 && Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // sideways: the strip scrolls
    e.preventDefault();
    zoomTo(view.current.zoom * Math.exp(-e.deltaY / (e.ctrlKey ? 90 : 260)), spot(e), false);
  });
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => onWheel(e);
    // Two fingers are always a pinch, never a swipe.
    const touch = (e: TouchEvent) => {
      if (e.touches.length > 1 && e.cancelable) e.preventDefault();
    };
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("touchstart", touch, { passive: false });
    el.addEventListener("touchmove", touch, { passive: false });
    return () => {
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("touchstart", touch);
      el.removeEventListener("touchmove", touch);
    };
  }, [strip]);

  const ctl = "grid size-11 place-items-center rounded-full bg-paper/10 text-cream ring-1 ring-cream/25 transition-colors hover:bg-paper/20 disabled:opacity-40";
  /** Darker than the other buttons: these sit on top of the photo, which may be light. */
  const arrow = cn(ctl, "absolute top-1/2 -translate-y-1/2 bg-forest-deep/65 hover:bg-forest-deep/85");

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onKeyDown={onKeyDown}
      onClose={() => onClose(index)}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-forest-deep p-0 text-cream backdrop:bg-forest-deep/60 [&_:focus-visible]:outline-cream"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <p className="min-w-0 truncate text-[0.9rem] font-semibold">
            <span className="tabular-nums">
              {index + 1} / {count}
            </span>{" "}
            · {title}
          </p>
          <div className="flex items-center gap-2">
            <button type="button" className={ctl} onClick={() => stepZoom(-1)} disabled={zoomed === "no"} aria-label="Zoom out">
              <Minus className="size-5" aria-hidden="true" />
            </button>
            <button type="button" className={ctl} onClick={() => stepZoom(1)} disabled={zoomed === "max"} aria-label="Zoom in">
              <Plus className="size-5" aria-hidden="true" />
            </button>
            <button type="button" className={ctl} onClick={() => dialog.current?.close()} aria-label="Close full-screen view" autoFocus>
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="relative min-h-0 flex-1">
          <div
            ref={strip}
            {...handlers}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={(e) => onPointerEnd(e, false)}
            onPointerCancel={(e) => onPointerEnd(e, true)}
            role="group"
            aria-roledescription="carousel"
            aria-label="Photos"
            tabIndex={0}
            className={cn(STRIP, "select-none", zoomed === "no" ? "cursor-zoom-in touch-pan-x overflow-x-auto" : "cursor-grab touch-none overflow-x-hidden active:cursor-grabbing")}
          >
            {images.map((img, i) => (
              <div key={img.id} aria-hidden={i !== index} className={STRIP_SLIDE}>
                <div
                  ref={(el) => {
                    layers.current[i] = el;
                  }}
                  className="absolute inset-3 sm:inset-6"
                >
                  <InstantPhoto
                    src={img.url}
                    alt={img.alt || title}
                    sizes={VIEWER_SIZES}
                    meanwhile={ready[img.id]}
                    load={i === index || settled}
                    dark
                    onReady={() => setSettled(true)}
                  />
                  {detailed.includes(img.id) ? (
                    // For reading small print.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photoUrl(img.url, DETAIL_WIDTH)} alt="" aria-hidden="true" decoding="async" draggable={false} className="absolute inset-0 size-full object-contain" />
                  ) : null}
                </div>
              </div>
            ))}
          </div>
          {count > 1 ? (
            <>
              <button type="button" onClick={() => turn(-1)} className={cn(arrow, "left-3 sm:left-6")} aria-label="Previous image">
                <ChevronLeft className="size-6" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => turn(1)} className={cn(arrow, "right-3 sm:right-6")} aria-label="Next image">
                <ChevronRight className="size-6" aria-hidden="true" />
              </button>
            </>
          ) : null}
        </div>

        <p className="px-4 pt-2 text-center text-[0.8rem] text-cream/80">{current.alt}</p>
        {count > 1 ? (
          <div className="flex justify-center gap-2 overflow-x-auto px-4 py-3" role="group" aria-label="Choose an image">
            {images.map((img, i) => (
              <button
                key={img.id}
                type="button"
                onClick={() => turnTo(i)}
                aria-current={i === index ? "true" : undefined}
                aria-label={`Image ${i + 1}: ${img.alt || title}`}
                className={cn("relative size-14 shrink-0 overflow-hidden rounded-lg bg-paper ring-2 transition", i === index ? "ring-banana" : "ring-transparent opacity-60 hover:opacity-100")}
              >
                <Photo src={img.url} alt="" fill only={THUMB_WIDTH} className="object-contain" />
              </button>
            ))}
          </div>
        ) : (
          <div className="h-4" />
        )}
      </div>
    </dialog>
  );
}
