"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Photo } from "@/components/ui/photo";
import { THUMB_WIDTH } from "@/lib/photos/address";
import { cn } from "@/lib/utils";

export type GalleryImage = { id: string; url: string; alt: string; kind: string; width: number | null; height: number | null };

export const lessMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The strip itself; each photo in it is a STRIP_SLIDE. Its focus outline is drawn inside, where it isn't cut off. */
export const STRIP = "flex size-full snap-x snap-mandatory overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden rounded-[inherit] focus-visible:[outline-offset:-6px]";
export const STRIP_SLIDE = "relative size-full shrink-0 snap-center snap-always overflow-hidden";

/**
 * A sideways strip of photos moved by the browser's own scrolling: it follows the finger
 * even while scripts are busy or still loading, and always settles on one photo.
 */
export function useStrip(count: number, start = 0) {
  const ref = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(start);
  /** Where a button is taking the strip, so the counter doesn't run through the photos in between. */
  const heading = useRef<number | null>(null);
  const width = useRef(0);

  /** Takes over the photo the strip is on. */
  const follow = (arrived: boolean) => {
    const strip = ref.current;
    if (!strip?.clientWidth) return;
    const at = strip.scrollLeft / strip.clientWidth;
    if (heading.current !== null && !arrived && Math.abs(at - heading.current) > 0.01) return;
    heading.current = null;
    setIndex(Math.min(count - 1, Math.max(0, Math.round(at))));
  };

  // Opens on the right photo, and stays on it when the phone is turned.
  const settle = useEffectEvent(() => {
    const strip = ref.current;
    if (!strip || strip.clientWidth === width.current) return;
    const opening = width.current === 0;
    width.current = strip.clientWidth;
    // Someone may have swiped before this script was ready: then that photo stays.
    if (opening && start === 0) follow(true);
    else strip.scrollTo({ left: index * strip.clientWidth, behavior: "instant" });
  });
  useEffect(() => {
    if (!ref.current) return;
    const watch = new ResizeObserver(() => settle());
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);

  /** Slides to the photo next door; jumps to one further away. */
  const show = (next: number) => {
    const strip = ref.current;
    if (!strip || next === index) return;
    heading.current = next;
    setIndex(next);
    strip.scrollTo({ left: next * strip.clientWidth, behavior: Math.abs(next - index) === 1 && !lessMotion() ? "smooth" : "instant" });
  };

  return {
    ref,
    index,
    show,
    go: (delta: number) => show((index + delta + count) % count),
    handlers: {
      onScroll: () => follow(false),
      onScrollEnd: () => follow(true),
      // A finger takes over from the buttons.
      onPointerDownCapture: () => {
        heading.current = null;
      },
    },
  };
}

const isHere = (img: HTMLImageElement | null) => Boolean(img?.complete && img.naturalWidth);

/**
 * A photo that is there at once: a small copy shows until the sharp one has arrived, so
 * nobody looks at an empty box.
 */
export function InstantPhoto({
  src,
  alt,
  sizes,
  meanwhile,
  load,
  priority,
  dark,
  onReady,
}: {
  src: string;
  alt: string;
  sizes: string;
  /** Address of a larger copy that is already here; otherwise the small one is used. */
  meanwhile?: string;
  /** Fetch the sharp photo now. */
  load: boolean;
  priority?: boolean;
  dark?: boolean;
  /** Called with the address of the sharp photo once it can be shown. */
  onReady?: (address: string) => void;
}) {
  const small = useRef<HTMLImageElement>(null);
  const sharp = useRef<HTMLImageElement>(null);
  /** "" until this script runs; most photos are here by then, so the page shows no loading effect before that. */
  const [here, setHere] = useState<"" | "nothing" | "small" | "sharp">("");

  const smallArrived = () => setHere((h) => (h === "sharp" ? h : "small"));
  const sharpArrived = (img: HTMLImageElement) => {
    // decode() waits until it can be drawn, so the small copy never leaves too early.
    void img
      .decode()
      .catch(() => undefined)
      .then(() => {
        setHere("sharp");
        onReady?.(img.currentSrc);
      });
  };

  // Photos that arrived before this script ran have already sent their "load" event.
  const catchUp = useEffectEvent(() => {
    if (isHere(small.current)) smallArrived();
    else setHere((h) => h || "nothing");
    if (isHere(sharp.current)) sharpArrived(sharp.current!);
  });
  useEffect(() => catchUp(), [load]);

  return (
    <>
      {here === "nothing" ? (
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 animate-shimmer bg-[length:200%_100%]",
            dark
              ? "bg-[linear-gradient(110deg,transparent_30%,rgb(255_255_255/0.08)_50%,transparent_70%)]"
              : "bg-[linear-gradient(110deg,transparent_30%,rgb(255_255_255/0.55)_50%,transparent_70%)]",
          )}
        />
      ) : null}
      {here !== "sharp" ? (
        <Photo
          ref={small}
          src={meanwhile ?? src}
          only={THUMB_WIDTH}
          alt=""
          aria-hidden="true"
          fill
          priority={priority}
          loading="eager"
          fetchPriority="low"
          className="object-contain"
          draggable={false}
          onLoad={smallArrived}
        />
      ) : null}
      {load ? (
        <Photo
          ref={sharp}
          src={src}
          sizes={sizes}
          alt={alt}
          fill
          priority={priority}
          loading="eager"
          className="object-contain"
          draggable={false}
          onLoad={(e) => sharpArrived(e.currentTarget)}
        />
      ) : null}
    </>
  );
}
