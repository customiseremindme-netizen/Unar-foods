"use client";

import { Photo } from "@/components/ui/photo";
import Link from "@/components/ui/link";
import { useState } from "react";
import { ArrowRight, Eye } from "lucide-react";
import { Sheet } from "@/components/ui/sheet";
import { Price } from "@/components/ui/misc";
import { WishlistButton } from "@/components/wishlist/wishlist";
import { PRODUCT_PHOTO_SIZES } from "@/lib/photos/address";
import { keepUnits } from "@/lib/utils";
import { BuyBox } from "./add-to-cart";
import { SizeOption, sizeOptionClass } from "./size-option";

export type QuickViewProduct = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  shortDescription: string | null;
  image: { url: string; alt: string } | null;
  sizes: { id: string; sku: string; title: string; pricePaise: number; mrpPaise: number; maxQuantity: number }[];
  /** The size chosen when the quick view opens. */
  sizeId: string | null;
};

/** "Quick view" on a product card: the essentials and Add to cart, without leaving the page. */
export function QuickView({ product }: { product: QuickViewProduct }) {
  const [open, setOpen] = useState(false);
  const [sizeId, setSizeId] = useState(product.sizeId);
  const size = product.sizes.find((s) => s.id === sizeId);
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          setOpen(true);
        }}
        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-paper/90 px-3 text-[0.78rem] font-semibold text-forest shadow-soft ring-1 ring-line backdrop-blur transition-colors hover:bg-paper"
        aria-label={`Quick view: ${product.title}`}
      >
        <Eye className="size-4" aria-hidden="true" /> Quick view
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} side="center" title={<span className="font-sans text-[0.95rem] font-semibold">Quick view</span>} labelledBy={`qv-${product.id}`}>
        <div className="grid gap-6 p-5 sm:grid-cols-2 sm:p-6">
          <div className="relative aspect-square overflow-hidden rounded-2xl bg-cream-deep">
            {product.image ? <Photo src={product.image.url} alt={product.image.alt || product.title} fill sizes={PRODUCT_PHOTO_SIZES} className="object-contain" /> : null}
            <WishlistButton productId={product.id} productName={product.title} size="sm" className="absolute right-3 top-3" />
          </div>
          <div className="min-w-0">
            {product.subtitle ? <p className="eyebrow">{product.subtitle}</p> : null}
            <h2 id={`qv-${product.id}`} className="mt-2 text-[1.45rem] leading-snug">
              {product.title}
            </h2>
            {size ? (
              <div className="mt-3">
                <Price pricePaise={size.pricePaise} mrpPaise={size.mrpPaise} />
                {product.sizes.length === 1 ? <p className="text-[0.78rem] text-muted">{size.title}</p> : null}
              </div>
            ) : null}
            {product.sizes.length > 1 ? (
              <fieldset className="mt-4">
                <legend className="mb-2 text-[0.85rem] font-semibold text-forest">Choose size</legend>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((s) => (
                    <button key={s.id} type="button" aria-pressed={s.id === sizeId} onClick={() => setSizeId(s.id)} className={sizeOptionClass(s.id === sizeId)}>
                      <SizeOption title={s.title} pricePaise={s.pricePaise} soldOut={s.maxQuantity < 1} selected={s.id === sizeId} />
                    </button>
                  ))}
                </div>
              </fieldset>
            ) : null}
            {product.shortDescription ? <p className="mt-3 text-[0.9rem] leading-relaxed text-muted">{keepUnits(product.shortDescription)}</p> : null}
            <div className="mt-5">
              <BuyBox key={sizeId} variantId={sizeId} maxQuantity={size?.maxQuantity ?? 0} productName={product.title} soldOut={!size?.maxQuantity} />
            </div>
            <Link href={`/products/${product.slug}${size && size.id !== product.sizeId ? `?size=${encodeURIComponent(size.sku)}` : ""}`} onClick={() => setOpen(false)} className="mt-4 inline-flex items-center gap-1.5 text-[0.85rem] font-semibold text-forest underline underline-offset-4">
              See full details <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </Sheet>
    </>
  );
}
