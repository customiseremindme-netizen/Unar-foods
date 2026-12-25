import { Photo } from "@/components/ui/photo";
import Link from "@/components/ui/link";
import { cn } from "@/lib/utils";

export type LogoConfig = { url: string; width: number; height: number; alt: string };

/**
 * The official UNAR logo, displayed from the uploaded artwork — never
 * re-typed or redrawn. A replacement (e.g. a transparent SVG) can be uploaded
 * in Admin → Settings → Brand.
 */
export function Logo({
  logo,
  className,
  priority,
  href = "/",
}: {
  logo: LogoConfig;
  className?: string;
  priority?: boolean;
  href?: string | null;
}) {
  const isSvg = logo.url.toLowerCase().endsWith(".svg");
  const img = (
    <Photo
      src={logo.url}
      alt={logo.alt}
      width={logo.width}
      height={logo.height}
      priority={priority}
      sizes="(min-width: 1024px) 190px, (min-width: 640px) 170px, 150px"
      className={cn("h-auto w-full", className)}
    />
  );
  if (!href) return img;
  return (
    <Link href={href} aria-label={`${logo.alt} — home`} className="block">
      {img}
    </Link>
  );
}
