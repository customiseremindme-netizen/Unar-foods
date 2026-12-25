import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { headers } from "next/headers";
import { getPublicSettings } from "@/lib/settings";
import { getRequestSiteUrl } from "@/lib/site-url";
import { SECOND_TRY } from "@/lib/second-try";
import "./globals.css";
import { ConfirmHost } from "@/components/ui/confirm-dialog";

/** Pages read the live database, so they are rendered when visitors open them (not while building). */
export const dynamic = "force-dynamic";

/*
 * Self-hosted, trimmed copies of Fraunces and Montserrat (SIL Open Font License),
 * cut to the Latin letters plus the ₹ sign. Fraunces is fixed at the heading style
 * the site always used (soft 50, optical size 72), so each font is one small file
 * instead of two or three large ones per page.
 */
const fraunces = localFont({
  src: "./fonts/fraunces-unar.woff2",
  variable: "--font-fraunces",
  weight: "300 700",
  display: "swap",
  fallback: ["Iowan Old Style", "Georgia", "serif"],
});

const montserrat = localFont({
  src: "./fonts/montserrat-unar.woff2",
  variable: "--font-montserrat",
  weight: "100 900",
  display: "swap",
  fallback: ["system-ui", "Segoe UI", "Arial", "sans-serif"],
});

export async function generateMetadata(): Promise<Metadata> {
  const { seo, store, brand } = await getPublicSettings();
  return {
    metadataBase: new URL(await getRequestSiteUrl()),
    title: { default: seo.site_title, template: seo.title_template || "%s" },
    description: seo.description,
    applicationName: store.name,
    openGraph: {
      type: "website",
      siteName: store.name,
      locale: "en_IN",
      images: seo.og_image_url ? [{ url: seo.og_image_url }] : undefined,
    },
    twitter: { card: "summary_large_image" },
    robots: seo.allow_indexing ? { index: true, follow: true } : { index: false, follow: false },
    icons: brand.favicon_url ? { icon: brand.favicon_url } : undefined,
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#FAEBDC",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en-IN" data-scroll-behavior="smooth" className={`${fraunces.variable} ${montserrat.variable}`}>
      <head>
        {/* An "async" module runs at once and holds nothing up; a plain script here would wait for the styles. */}
        <script type="module" async nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SECOND_TRY }} />
      </head>
      <body className="min-h-dvh">
        {children}
        <ConfirmHost />
      </body>
    </html>
  );
}
