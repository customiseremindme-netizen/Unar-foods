import type { Metadata } from "next";
import { Building2, Gift, PackageCheck, Store } from "lucide-react";
import { getPublishedProducts } from "@/lib/data/catalog";
import { getPublicSettings } from "@/lib/settings";
import { B2bEnquiryForm } from "@/components/b2b/enquiry-form";
import { Breadcrumbs } from "@/components/ui/misc";
import { LeafSprig } from "@/components/brand/botanical";
import { Reveal } from "@/components/motion/motion";
import { JsonLd, webPageJsonLd } from "@/lib/seo/jsonld";
import { getRequestSiteUrl } from "@/lib/site-url";

export const metadata: Metadata = {
  title: "Wholesale & bulk orders",
  description: "Stock UNAR Banana Chewy in your shop, café or gym, or order in bulk for corporate gifts and events. Send an enquiry for prices and terms.",
  alternates: { canonical: "/wholesale" },
};

const WHO = [
  { icon: Store, title: "Retailers & distributors", text: "Supermarkets, organic and health-food stores, and distributors who want to stock UNAR." },
  { icon: Building2, title: "Cafés, gyms & offices", text: "A wholesome snack for your counter, members or office pantry." },
  { icon: Gift, title: "Corporate gifting & events", text: "Festive hampers, employee gifts, weddings and events." },
  { icon: PackageCheck, title: "Regular supply", text: "Tell us how often you need stock and we'll work out a plan together." },
];

export default async function WholesalePage() {
  const [products, settings, site] = await Promise.all([getPublishedProducts(), getPublicSettings(), getRequestSiteUrl()]);
  const names = products.map((p) => p.title);
  const { store } = settings;
  return (
    <>
      <JsonLd
        data={webPageJsonLd({ site, path: "/wholesale", type: "WebPage", name: "Wholesale & bulk orders — UNAR", description: "Wholesale and bulk enquiries for UNAR Banana Chewy." })}
      />
      <header className="paper relative overflow-hidden border-b border-line">
        <LeafSprig className="absolute -right-2 top-4 hidden h-48 w-32 text-sage sm:block" />
        <div className="container-site relative py-12 lg:py-16">
          <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Wholesale", href: "/wholesale" }]} />
          <h1 className="mt-6 text-[2.4rem] sm:text-[3.2rem]">Wholesale &amp; bulk orders</h1>
          <p className="mt-4 max-w-2xl text-muted">
            Want to stock UNAR Banana Chewy, or order in bulk for gifts and events? Tell us a little about your business and we&apos;ll get back
            to you with prices and terms.
          </p>
        </div>
      </header>
      <div className="container-site grid gap-12 py-12 lg:grid-cols-12 lg:py-16">
        <aside className="space-y-4 lg:col-span-4" aria-label="Who we work with">
          {WHO.map((w, i) => (
            <Reveal key={w.title} delay={i * 0.06}>
              <div className="flex gap-4 rounded-[1.5rem] border border-line bg-paper p-5">
                <w.icon className="mt-1 size-5 shrink-0 text-olive" aria-hidden="true" />
                <div>
                  <h2 className="font-sans text-[1rem] font-semibold tracking-normal text-forest">{w.title}</h2>
                  <p className="mt-1 text-[0.88rem] text-muted">{w.text}</p>
                </div>
              </div>
            </Reveal>
          ))}
          {store.email ? (
            <p className="px-1 text-[0.85rem] text-muted">
              Prefer email? Write to{" "}
              <a href={`mailto:${store.email}?subject=${encodeURIComponent("Wholesale enquiry")}`} className="text-forest underline">
                {store.email}
              </a>
              .
            </p>
          ) : null}
        </aside>
        <section className="rounded-[2rem] border border-line bg-paper p-6 shadow-soft sm:p-8 lg:col-span-8" aria-labelledby="b2b-form-title">
          <h2 id="b2b-form-title" className="text-[1.6rem]">
            Send an enquiry
          </h2>
          <div className="mt-6">
            <B2bEnquiryForm products={names.length ? names : ["Banana Chewy"]} />
          </div>
        </section>
      </div>
    </>
  );
}
