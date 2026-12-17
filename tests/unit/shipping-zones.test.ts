import { describe, expect, it } from "vitest";
import { SHIPPING_ZONES } from "@/lib/db/data-migrations";
import { calculateShippingPaise, findShippingZone } from "@/lib/commerce/shipping";
import type { ShippingZone } from "@/lib/commerce/types";
import { INDIAN_STATES } from "@/lib/validation/common";

const zones: ShippingZone[] = SHIPPING_ZONES.map((z, i) => ({
  id: z.id,
  name: z.name,
  is_active: true,
  sort_order: i,
  match_type: "states",
  states: z.states,
  pincode_prefixes: [],
  rate_type: "flat",
  flat_rate_paise: z.rate,
  base_weight_grams: 500,
  base_rate_paise: 0,
  additional_weight_step_grams: 500,
  additional_rate_paise: 0,
  free_shipping_threshold_paise: z.freeFrom,
  cod_available: true,
  delivery_estimate: null,
}));

function charge(state: string, subtotalRupees: number) {
  const zone = findShippingZone(zones, { state, pincode: "600001" })!;
  return { zone: zone.name, rupees: calculateShippingPaise(zone, { weightGrams: 100, subtotalAfterDiscountPaise: subtotalRupees * 100, freeShipping: false }).paise / 100 };
}

describe("the owner's delivery zones", () => {
  it("put every state and UT in exactly one zone", () => {
    for (const state of INDIAN_STATES) expect(SHIPPING_ZONES.filter((z) => z.states.includes(state)), state).toHaveLength(1);
    expect(SHIPPING_ZONES.flatMap((z) => z.states).sort()).toEqual([...INDIAN_STATES].sort());
  });

  it("Tamil Nadu & Puducherry: ₹60, free from ₹600", () => {
    expect(charge("Tamil Nadu", 599)).toEqual({ zone: "Tamil Nadu & Puducherry", rupees: 60 });
    expect(charge("Puducherry", 169)).toEqual({ zone: "Tamil Nadu & Puducherry", rupees: 60 });
    expect(charge("Tamil Nadu", 600).rupees).toBe(0);
  });

  it("South India: ₹70, free from ₹900", () => {
    for (const s of ["Kerala", "Karnataka", "Andhra Pradesh", "Telangana"]) expect(charge(s, 899)).toEqual({ zone: "South India", rupees: 70 });
    expect(charge("Karnataka", 900).rupees).toBe(0);
  });

  it("North / Rest of India: ₹210, free from ₹1,499", () => {
    for (const s of ["Maharashtra", "Delhi", "West Bengal", "Assam", "Lakshadweep", "Ladakh"]) expect(charge(s, 1498)).toEqual({ zone: "North / Rest of India", rupees: 210 });
    expect(charge("Delhi", 1499).rupees).toBe(0);
  });
});
