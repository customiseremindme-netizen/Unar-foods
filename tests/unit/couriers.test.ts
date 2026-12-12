import { describe, expect, it } from "vitest";
import { DEFAULT_COURIERS, isCourierLink, shipmentTrackingUrl, type Courier } from "@/lib/shipping/couriers";

const couriers: Courier[] = [
  ...DEFAULT_COURIERS,
  { id: "direct", name: "Direct Courier", tracking_url: "https://direct.example/track?awb={awb}", active: true },
];

describe("courier tracking links", () => {
  it("switching the courier switches a link that came from the old courier", () => {
    expect(
      shipmentTrackingUrl({ typedUrl: "https://www.indiapost.gov.in/", carrier: "DTDC Courier", trackingNumber: "65949494316441", couriers }),
    ).toBe("https://www.dtdc.in/");
  });

  it("keeps a link typed in by hand", () => {
    expect(
      shipmentTrackingUrl({ typedUrl: "https://my.example/parcel/123", carrier: "DTDC Courier", trackingNumber: "123", couriers }),
    ).toBe("https://my.example/parcel/123");
  });

  it("fills in the tracking number for couriers with a direct link", () => {
    expect(shipmentTrackingUrl({ typedUrl: "", carrier: "Direct Courier", trackingNumber: "AB 12", couriers })).toBe(
      "https://direct.example/track?awb=AB%2012",
    );
    // An old direct link with a different number is replaced, not kept.
    expect(
      shipmentTrackingUrl({ typedUrl: "https://direct.example/track?awb=OLD1", carrier: "Direct Courier", trackingNumber: "NEW2", couriers }),
    ).toBe("https://direct.example/track?awb=NEW2");
  });

  it("recognises courier links regardless of a trailing slash or letter case", () => {
    expect(isCourierLink("https://www.IndiaPost.gov.in", couriers)).toBe(true);
    expect(isCourierLink("https://direct.example/track?awb=XYZ", couriers)).toBe(true);
    expect(isCourierLink("https://other.example/", couriers)).toBe(false);
    expect(isCourierLink("", couriers)).toBe(false);
  });

  it("gives no link for a courier that isn't in the list", () => {
    expect(shipmentTrackingUrl({ typedUrl: "https://www.dtdc.in/", carrier: "Unknown Co", trackingNumber: "1", couriers })).toBeNull();
  });
});
