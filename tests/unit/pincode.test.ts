import { describe, expect, it } from "vitest";
import { addressSchema, pincodeSchema } from "@/lib/validation/common";
import { isKnownPincode, pincodeStateProblem, suggestedStateForPincode } from "@/lib/validation/pincode";

describe("PIN codes", () => {
  it("rejects PIN codes that don't exist", () => {
    for (const pin of ["555555", "999999", "000000", "123", "654321", "900001"]) expect(isKnownPincode(pin)).toBe(false);
    expect(pincodeSchema.safeParse("555555").success).toBe(false);
  });

  it("accepts real PIN codes", () => {
    for (const pin of ["641664", "600001", "110001", "400001", "560001", "682001", "744101", "500001", "795001"]) expect(isKnownPincode(pin)).toBe(true);
  });

  it("checks the PIN code belongs to the chosen state", () => {
    expect(pincodeStateProblem("641664", "Tamil Nadu")).toBeNull();
    expect(pincodeStateProblem("560001", "Tamil Nadu")).toBe("PIN code 560001 is in Karnataka, not Tamil Nadu. Please check the PIN code or state.");
    expect(pincodeStateProblem("605001", "Puducherry")).toBeNull();
    expect(pincodeStateProblem("605001", "Tamil Nadu")).toBeNull();
    expect(pincodeStateProblem("160017", "Chandigarh")).toBeNull();
    expect(pincodeStateProblem("737101", "Sikkim")).toBeNull();
    expect(pincodeStateProblem("248001", "Uttarakhand")).toBeNull();
    expect(pincodeStateProblem("831001", "Jharkhand")).toBeNull();
  });

  it("suggests the state for a PIN code", () => {
    expect(suggestedStateForPincode("641664")).toBe("Tamil Nadu");
    expect(suggestedStateForPincode("560001")).toBe("Karnataka");
    expect(suggestedStateForPincode("555555")).toBeNull();
  });

  it("an address with a PIN code from another state is refused", () => {
    const base = { full_name: "Test Customer", phone: "9876543210", line1: "12 Main Road", city: "Palladam", state: "Tamil Nadu" };
    expect(addressSchema.safeParse({ ...base, pincode: "641664" }).success).toBe(true);
    const bad = addressSchema.safeParse({ ...base, pincode: "555555" });
    expect(bad.success).toBe(false);
    const other = addressSchema.safeParse({ ...base, pincode: "560001" });
    expect(other.success).toBe(false);
    expect(other.error?.issues[0]?.path).toEqual(["pincode"]);
  });
});
