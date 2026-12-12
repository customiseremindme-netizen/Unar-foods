import type { Metadata, Viewport } from "next";
import { Fraunces, Great_Vibes, Montserrat } from "next/font/google";
import { getPublicSettings } from "@/lib/settings";
import { getRequestSiteUrl } from "@/lib/site-url";
import "./globals.css";
import { ConfirmHost } from "@/components/ui/confirm-dialog";

/** Pages read the live database, so they are rendered when visitors open them (not while building). */
export const dynamic = "force-dynamic";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  axes: ["opsz", "SOFT"],
  display: "swap",
});

const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
  display: "swap",
});

const greatVibes = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-great-vibes",
  display: "swap",
  preload: false,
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
  themeColor: "#F2F1E6",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" data-scroll-behavior="smooth" className={`${fraunces.variable} ${montserrat.variable} ${greatVibes.variable}`}>
      <body className="min-h-dvh">
        {children}
        <ConfirmHost />
      </body>
    </html>
  );
}
