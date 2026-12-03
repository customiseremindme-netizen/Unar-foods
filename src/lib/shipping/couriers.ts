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

/** Finds a courier by its exact name (as saved on a shipment). */
export function findCourier(couriers: Courier[], name: string | null | undefined): Courier | null {
  const n = name?.trim().toLowerCase();
  if (!n) return null;
  return couriers.find((c) => c.name.trim().toLowerCase() === n) ?? null;
}
