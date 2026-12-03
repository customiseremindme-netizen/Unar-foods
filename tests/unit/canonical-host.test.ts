import { describe, expect, it } from "vitest";
import { canonicalRedirect } from "@/proxy";

describe("one address for the shop", () => {
  const site = "https://unarfoods.com";
  it("sends www and the temporary Hostinger address to the main domain", () => {
    expect(canonicalRedirect("www.unarfoods.com", site)).toBe("unarfoods.com");
    expect(canonicalRedirect("coral-seahorse-181020.hostingersite.com", site)).toBe("unarfoods.com");
  });
  it("leaves the main domain, other hosts and unset settings alone", () => {
    expect(canonicalRedirect("unarfoods.com", site)).toBeNull();
    expect(canonicalRedirect("localhost:3000", site)).toBeNull();
    expect(canonicalRedirect("unarfoods.com", undefined)).toBeNull();
    expect(canonicalRedirect("unarfoods.com", "none")).toBeNull();
    expect(canonicalRedirect("unarfoods.com", "https://www.unarfoods.com")).toBe("www.unarfoods.com");
  });
});
