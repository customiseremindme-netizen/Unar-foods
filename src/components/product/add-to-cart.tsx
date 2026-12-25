"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QuantityStepper } from "@/components/ui/quantity";
import { useCart } from "@/components/cart/cart-context";
import { cn } from "@/lib/utils";

export function AddToCartButton({
  variantId,
  disabled,
  disabledLabel = "Sold out",
  quantity = 1,
  size = "md",
  className,
  label = "Add to cart",
  productName,
}: {
  variantId: string | null;
  disabled?: boolean;
  disabledLabel?: string;
  quantity?: number;
  size?: "sm" | "md" | "lg";
  className?: string;
  label?: string;
  productName: string;
}) {
  const { add, pending } = useCart();
  const [added, setAdded] = useState(false);
  /** The label only moves after a click, not when the page opens. */
  const [used, setUsed] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!variantId || disabled) {
    return (
      <Button size={size} variant="secondary" disabled className={className}>
        {disabledLabel}
      </Button>
    );
  }

  return (
    <Button
      size={size}
      className={cn("overflow-hidden", className)}
      loading={busy}
      disabled={pending && !busy}
      aria-label={`${label}: ${productName}`}
      onClick={async () => {
        setBusy(true);
        const ok = await add(variantId, quantity);
        setBusy(false);
        if (ok) {
          setAdded(true);
          setUsed(true);
          window.setTimeout(() => setAdded(false), 1800);
        }
      }}
    >
      {added ? (
        <span key="added" className="inline-flex animate-swap items-center gap-2">
          <Check className="size-4" aria-hidden="true" /> Added
        </span>
      ) : (
        <span key="add" className={cn("inline-flex items-center gap-2", used && "animate-swap")}>
          {!busy ? <ShoppingBag className="size-4" aria-hidden="true" /> : null}
          {label}
        </span>
      )}
    </Button>
  );
}

/** Quantity + Add to cart + Buy now, used on the product page. */
export function BuyBox({
  variantId,
  maxQuantity,
  productName,
  soldOut,
}: {
  variantId: string | null;
  maxQuantity: number;
  productName: string;
  soldOut: boolean;
}) {
  const [quantity, setQuantity] = useState(1);
  const { add, pending } = useCart();
  const router = useRouter();
  const [buying, setBuying] = useState(false);

  if (!variantId || soldOut || maxQuantity < 1) {
    return (
      <div className="space-y-3">
        <Button size="lg" variant="secondary" disabled className="w-full">
          Sold out
        </Button>
        <p className="text-[0.85rem] text-muted">This product is currently out of stock. Please check back soon.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <QuantityStepper value={quantity} min={1} max={maxQuantity} onChange={setQuantity} label="Quantity" />
        <AddToCartButton variantId={variantId} quantity={quantity} size="lg" className="flex-1" productName={productName} />
      </div>
      <Button
        size="lg"
        variant="accent"
        className="w-full"
        loading={buying}
        disabled={pending && !buying}
        onClick={async () => {
          setBuying(true);
          const ok = await add(variantId, quantity, { openDrawer: false });
          if (ok) router.push("/checkout");
          else setBuying(false);
        }}
      >
        Buy now
      </Button>
    </div>
  );
}
