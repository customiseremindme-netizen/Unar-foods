/** Choices shown on the wholesale (B2B) enquiry form and in the dashboard. */
export const BUSINESS_TYPES = [
  { value: "retailer", label: "Retail shop / supermarket" },
  { value: "distributor", label: "Distributor / wholesaler" },
  { value: "corporate_gifting", label: "Corporate gifting" },
  { value: "cafe_hotel", label: "Café, hotel or restaurant" },
  { value: "gym_wellness", label: "Gym, wellness or health store" },
  { value: "event", label: "Event or wedding" },
  { value: "export", label: "Export" },
  { value: "other", label: "Other" },
] as const;

export const QUANTITY_RANGES = [
  { value: "under_50", label: "Under 50 packs" },
  { value: "50_200", label: "50 – 200 packs" },
  { value: "200_1000", label: "200 – 1,000 packs" },
  { value: "over_1000", label: "Over 1,000 packs" },
  { value: "monthly", label: "Regular monthly supply" },
] as const;

export const B2B_STATUSES = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "quoted", label: "Quote sent" },
  { value: "won", label: "Won" },
  { value: "lost", label: "Closed" },
] as const;

export type B2bStatus = (typeof B2B_STATUSES)[number]["value"];

export const labelOf = (list: readonly { value: string; label: string }[], value: string) => list.find((o) => o.value === value)?.label ?? value;
