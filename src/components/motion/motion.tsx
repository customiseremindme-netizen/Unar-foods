import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/*
 * Scroll effects, written in CSS (see "Scroll effects" in globals.css). The browser ties
 * them to the scroll position by itself, so there is no script to download, nothing is
 * hidden while the page loads, and scrolling stays smooth on slow phones. Browsers without
 * scroll animations, and visitors who prefer less motion, simply see the content.
 */

/** Soft fade-and-rise as the element comes into view. `late` holds it back a little (1, 2, …) so neighbours follow each other. */
export function Reveal({ children, late = 0, className, as: Tag = "div" }: { children: ReactNode; late?: number; className?: string; as?: "div" | "section" | "li" | "article" }) {
  return (
    <Tag data-reveal className={cn("reveal", className)} style={late ? ({ "--late": late } as CSSProperties) : undefined}>
      {children}
    </Tag>
  );
}

/** Its <StaggerItem>s appear one after another. */
export function Stagger({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("stagger", className)}>{children}</div>;
}

export function StaggerItem({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div data-reveal className={cn("reveal", className)}>
      {children}
    </div>
  );
}

/** Decorative layers that move a little slower than the page (large screens only). */
export function Parallax({ children, distance = 60, className }: { children: ReactNode; distance?: number; className?: string }) {
  return (
    <div className={cn("drift", className)} style={{ "--drift": `${distance}px` } as CSSProperties}>
      {children}
    </div>
  );
}

/** Opens a picture from a soft mask as it scrolls in (large screens; phones get the lighter fade). */
export function MaskReveal({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div data-reveal className={cn("reveal unmask", className)}>
      {children}
    </div>
  );
}

/** A small "pop" for icons. */
export function IconPop({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("icon-pop", className)}>{children}</span>;
}
