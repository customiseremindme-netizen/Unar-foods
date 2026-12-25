import type { ImgHTMLAttributes, Ref } from "react";
import { photoSrcSet, photoUrl, type PhotoWidth } from "@/lib/photos/address";

type PhotoProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "srcSet" | "sizes" | "alt"> & {
  src: string;
  alt: string;
  /** Fill the (positioned) box around it instead of using width and height. */
  fill?: boolean;
  /** The one photo a visitor sees first: fetched before everything else. Others wait until they come near the screen. */
  priority?: boolean;
  ref?: Ref<HTMLImageElement>;
} & (
    | {
        /** How wide the photo is on screen, e.g. "(min-width: 1024px) 42vw, 90vw". The browser picks the right size. */
        sizes: string;
        only?: never;
      }
    | {
        /** Always this one size. */
        only: PhotoWidth;
        sizes?: never;
      }
  );

const FILL = { position: "absolute", inset: 0, width: "100%", height: "100%" } as const;

/**
 * Every photo on the site. Uses the ready-made sizes from /photo/…, which the CDN keeps,
 * and works in server and client components without any JavaScript of its own.
 */
export function Photo({ src, alt, sizes, only, fill, priority, loading, style, ...rest }: PhotoProps) {
  const srcSet = sizes ? photoSrcSet(src, sizes) : null;
  return (
    // src comes last: Safari starts downloading as soon as it is set.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...rest}
      alt={alt}
      loading={priority ? "eager" : (loading ?? "lazy")}
      fetchPriority={priority ? "high" : rest.fetchPriority}
      decoding="async"
      style={fill ? { ...FILL, ...style } : style}
      sizes={srcSet ? sizes : undefined}
      srcSet={srcSet ?? undefined}
      src={photoUrl(src, only ?? 1200)}
    />
  );
}
