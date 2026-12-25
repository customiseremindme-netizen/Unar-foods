import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { getSetting } from "@/lib/settings";
import { courierTrackingUrl, findCourier } from "@/lib/shipping/couriers";
import { CopyTrackingNumber } from "@/components/orders/copy-tracking";

export const metadata: Metadata = { title: "Your tracking number", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Opened from the "Copy tracking number" link in the shipped WhatsApp message:
 * shows the number large with a copy button and a button to the courier's
 * tracking page. Only the number from the link is shown — no order details.
 */
export default async function TrackingNumberPage({
  params,
  searchParams,
}: {
  params: Promise<{ number: string }>;
  searchParams: Promise<{ c?: string }>;
}) {
  const [{ number: raw }, { c }] = await Promise.all([params, searchParams]);
  const number = decodeURIComponent(raw).trim();
  if (!/^[A-Za-z0-9-]{4,40}$/.test(number)) notFound();
  const courier = findCourier((await getSetting("shipping")).couriers, typeof c === "string" ? c.slice(0, 60) : null);
  const courierLink = courierTrackingUrl(courier, number);
  const direct = !!courier?.tracking_url.includes("{awb}");

  return (
    <div className="container-site max-w-xl py-12 lg:py-16">
      <p className="eyebrow">Your parcel</p>
      <h1 className="mt-3 text-[2.2rem] sm:text-[2.6rem]">Your tracking number</h1>
      {courier ? <p className="mt-2 text-muted">Courier: {courier.name}</p> : null}
      <div className="mt-8 rounded-[2rem] border border-line bg-paper p-6 sm:p-8">
        <p id="tracking-number" className="select-all break-all font-mono text-[1.8rem] font-semibold tracking-wide text-forest sm:text-[2.1rem]">
          {number}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <CopyTrackingNumber number={number} />
          {courierLink ? (
            <a
              href={courierLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-13 items-center gap-2 rounded-full border border-forest/35 px-8 text-[0.95rem] font-semibold text-forest hover:border-forest"
            >
              Track on {courier?.name ?? "courier"} website <ExternalLink className="size-4" aria-hidden="true" />
            </a>
          ) : null}
        </div>
        {courierLink && !direct ? (
          <p className="mt-4 text-[0.88rem] text-muted">Copy the number first, then paste it on the courier&apos;s tracking page.</p>
        ) : null}
      </div>
      <p className="mt-6 text-[0.9rem] text-muted">
        You can also follow your order on our{" "}
        <Link href="/track-order" className="font-semibold text-forest underline underline-offset-4">
          Track order
        </Link>{" "}
        page.
      </p>
    </div>
  );
}
