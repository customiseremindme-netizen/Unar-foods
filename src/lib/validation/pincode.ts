import type { IndianState } from "./common";

/**
 * Which states each PIN code belongs to, by its first three digits (India
 * Post's sorting districts). Ranges are inclusive and may overlap where
 * states share a prefix (e.g. 160 Chandigarh/Punjab, 737 Sikkim/West Bengal).
 * 90x–99x (Army Postal Service) and unassigned prefixes such as 55x are not
 * valid delivery PIN codes.
 */
const PIN_PREFIXES: Record<IndianState, ReadonlyArray<readonly [number, number]>> = {
  "Andaman and Nicobar Islands": [[744, 744]],
  "Andhra Pradesh": [[515, 535]],
  "Arunachal Pradesh": [[790, 792]],
  Assam: [[781, 788]],
  Bihar: [[800, 855]],
  Chandigarh: [[160, 160]],
  Chhattisgarh: [[490, 497]],
  "Dadra and Nagar Haveli and Daman and Diu": [[362, 362], [396, 396]],
  Delhi: [[110, 110]],
  Goa: [[403, 403]],
  Gujarat: [[360, 396]],
  Haryana: [[121, 136]],
  "Himachal Pradesh": [[171, 177]],
  "Jammu and Kashmir": [[180, 194]],
  Jharkhand: [[813, 835]],
  Karnataka: [[560, 591]],
  Kerala: [[670, 695]],
  Ladakh: [[194, 194]],
  Lakshadweep: [[682, 682]],
  "Madhya Pradesh": [[450, 488]],
  Maharashtra: [[400, 445]],
  Manipur: [[795, 795]],
  Meghalaya: [[793, 794]],
  Mizoram: [[796, 796]],
  Nagaland: [[797, 798]],
  Odisha: [[751, 770]],
  Puducherry: [[533, 533], [605, 605], [607, 607], [609, 609], [673, 673]],
  Punjab: [[140, 160]],
  Rajasthan: [[301, 345]],
  Sikkim: [[737, 737]],
  "Tamil Nadu": [[600, 643]],
  Telangana: [[500, 509]],
  Tripura: [[799, 799]],
  "Uttar Pradesh": [[201, 285]],
  Uttarakhand: [[244, 249], [262, 263]],
  "West Bengal": [[700, 743]],
};

/** The states a PIN code can belong to (empty if the PIN code doesn't exist). */
export function statesForPincode(pin: string): IndianState[] {
  if (!/^[1-9]\d{5}$/.test(pin)) return [];
  const prefix = Number(pin.slice(0, 3));
  return (Object.keys(PIN_PREFIXES) as IndianState[]).filter((s) => PIN_PREFIXES[s].some(([a, b]) => prefix >= a && prefix <= b));
}

export function isKnownPincode(pin: string): boolean {
  return statesForPincode(pin).length > 0;
}

/** null when the PIN code fits the state; otherwise a message for the customer. */
export function pincodeStateProblem(pin: string, state: string | null | undefined): string | null {
  const states = statesForPincode(pin);
  if (states.length === 0) return "This PIN code doesn't exist. Please check it.";
  if (!state || (states as string[]).includes(state)) return null;
  // Prefer the main state when a prefix is shared (e.g. 600xxx is Tamil Nadu, not Puducherry).
  const likely = states.find((s) => PIN_PREFIXES[s].some(([a, b]) => b - a > 0)) ?? states[0];
  return `PIN code ${pin} is in ${likely}, not ${state}. Please check the PIN code or state.`;
}

/** The state to pre-fill for a PIN code, when there is only one sensible answer. */
export function suggestedStateForPincode(pin: string): IndianState | null {
  const states = statesForPincode(pin);
  if (states.length === 1) return states[0];
  const broad = states.filter((s) => PIN_PREFIXES[s].some(([a, b]) => b - a > 0));
  return broad.length === 1 ? broad[0] : null;
}
