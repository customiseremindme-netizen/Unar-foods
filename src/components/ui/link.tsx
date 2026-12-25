"use client";

import NextLink from "next/link";
import { useState, type ComponentProps } from "react";

/** Always opened fresh, never fetched ahead: personal pages, the dashboard, and addresses that do something. */
const ALWAYS_FRESH = /^\/(admin|account|api|auth|cart|checkout|invoice|login|orders|register|track-order|wishlist)(\/|\?|$)/;

/**
 * The site's link. Pages are built when someone asks for them, so the framework's own
 * preloading can't fetch them: it only sent empty requests for every visible link and
 * kept the server busy. Here:
 * - with `prefetch` (the few links visitors are most likely to follow) the whole page is
 *   fetched once the link is on screen, so a tap opens it at once;
 * - any other public page is fetched when a mouse points at its link.
 */
export default function Link({ prefetch, onPointerEnter, ...props }: ComponentProps<typeof NextLink>) {
  const [pointedAt, setPointedAt] = useState(false);
  const href = typeof props.href === "string" ? props.href : (props.href.pathname ?? "");
  const mayFetch = prefetch !== false && href.startsWith("/") && !ALWAYS_FRESH.test(href);
  return (
    <NextLink
      {...props}
      prefetch={mayFetch && (Boolean(prefetch) || pointedAt)}
      onPointerEnter={(e) => {
        onPointerEnter?.(e);
        if (mayFetch && e.pointerType === "mouse") setPointedAt(true);
      }}
    />
  );
}
