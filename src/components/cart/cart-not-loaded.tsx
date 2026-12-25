"use client";

import { Button } from "@/components/ui/button";
import { useCart } from "./cart-context";

/** Shown when the cart couldn't be read, so nobody thinks it has been emptied. */
export function CartNotLoaded() {
  const { refresh } = useCart();
  return (
    <div className="px-6 py-12 text-center" role="alert">
      <p className="font-display text-[1.4rem] text-forest">We couldn&apos;t load your cart</p>
      <p className="mt-2 text-[0.92rem] text-muted">Your items are safe. Please check your connection.</p>
      <Button type="button" className="mt-6" onClick={() => void refresh()}>
        Try again
      </Button>
    </div>
  );
}
