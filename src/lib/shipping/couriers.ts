import { z } from "zod";

/**
 * Courier partners the shop uses for manual shipments. Managed in
 * Dashboard → Shipping → Courier partners; picked on each order's shipment.
 *
 * `tracking_url` is the courier's tracking page. If the courier's site can
 * open a parcel directly from its address, put {awb} where the tracking
 * number goes and the customer's link opens their parcel straight away;
 * without {awb}, customers get the courier's tracking page and their number.
 */
export const courierSchema = z.object({
  id: z.string().trim().regex(/^[a-z0-9-]{1,40}$/),
  name: z.string().trim().min(1).max(60),
  tracking_url: z
    .string()
    .trim()
    .max(400)
    .refine((v) => v === "" || /^https:\/\/[^\s]+$/i.test(v), "Use a link that starts with https://")
    .default(""),
  active: z.boolean().default(true),
});

export type Courier = z.infer<typeof courierSchema>;

/**
 * Starting list. Links are each courier's own public tracking page; check
 * them once in the dashboard (the "Try link" button) — couriers change their
 * websites from time to time.
 */
export const DEFAULT_COURIERS: Courier[] = [
  { id: "india-post", name: "India Post", tracking_url: "https://www.indiapost.gov.in/", active: true },
  { id: "dtdc", name: "DTDC Courier", tracking_url: "https://www.dtdc.in/", active: true },
  { id: "blue-dart", name: "Blue Dart", tracking_url: "https://www.bluedart.com/tracking", active: true },
  { id: "st-courier", name: "ST Courier", tracking_url: "https://stcourier.com/", active: true },
  { id: "professional-courier", name: "The Professional Couriers", tracking_url: "https://www.tpcindia.com/", active: true },
];

export const couriersSchema = z.array(courierSchema).max(30).catch(DEFAULT_COURIERS).default(DEFAULT_COURIERS);

/** The customer's tracking link for a parcel, or null when the courier has no link. */
export function courierTrackingUrl(courier: Pick<Courier, "tracking_url"> | null | undefined, trackingNumber: string | null | undefined): string | null {
  const template = courier?.tracking_url?.trim();
  if (!template) return null;
  if (template.includes("{awb}")) {
    if (!trackingNumber?.trim()) return null;
    return template.replaceAll("{awb}", encodeURIComponent(trackingNumber.trim()));
  }
  return template;
}

function normaliseLink(url: string): string {
  return url.trim().replace(/\/+$/, "").toLowerCase();
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * True when a saved link is simply one of the courier partners' own links
 * (filled in automatically), not a link someone typed in by hand. Such links
 * are worked out again from the courier and tracking number on every save, so
 * switching the courier also switches the link.
 */
export function isCourierLink(url: string | null | undefined, couriers: Pick<Courier, "tracking_url">[]): boolean {
  const saved = url?.trim() ? normaliseLink(url) : "";
  if (!saved) return false;
  return couriers.some((c) => {
    const template = c.tracking_url?.trim();
    if (!template) return false;
    if (!template.includes("{awb}")) return normaliseLink(template) === saved;
    const pattern = escapeRegex(normaliseLink(template)).replaceAll(escapeRegex("{awb}"), "[^/?#&]+");
    return new RegExp(`^${pattern}$`).test(saved);
  });
}

/**
 * The tracking link to save for a shipment: a link typed in by hand is kept;
 * otherwise it comes from the chosen courier partner and the tracking number.
 */
export function shipmentTrackingUrl(input: {
  typedUrl: string | null | undefined;
  carrier: string | null | undefined;
  trackingNumber: string | null | undefined;
  couriers: Courier[];
}): string | null {
  const typed = input.typedUrl?.trim() || "";
  if (typed && !isCourierLink(typed, input.couriers)) return typed;
  return courierTrackingUrl(findCourier(input.couriers, input.carrier), input.trackingNumber);
}

/** Finds a courier by its exact name (as saved on a shipment). */
export function findCourier(couriers: Courier[], name: string | null | undefined): Courier | null {
  const n = name?.trim().toLowerCase();
  if (!n) return null;
  return couriers.find((c) => c.name.trim().toLowerCase() === n) ?? null;
}
