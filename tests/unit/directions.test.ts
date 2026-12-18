import { describe, expect, it } from "vitest";
import {
  appleMapsDirectionsUrl,
  detectPlatform,
  getDirectionLinks,
  googleMapsDirectionsUrl,
  pickTravelMode,
} from "@/lib/directions";

const dest = { lat: 27.7154, lng: 85.3123, placeId: "ChIJabc123_-XYZ" };

describe("detectPlatform", () => {
  it("recognises iPhone and Android", () => {
    expect(detectPlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)")).toBe("ios");
    expect(detectPlatform("Mozilla/5.0 (Linux; Android 14; Pixel 7)")).toBe("android");
  });

  it("treats a touch-screen Mac user agent as an iPad", () => {
    const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";
    expect(detectPlatform(mac, 5)).toBe("ios");
    expect(detectPlatform(mac, 0)).toBe("other");
  });
});

describe("pickTravelMode", () => {
  it("walks short trips and drives long ones", () => {
    expect(pickTravelMode(400)).toBe("walking");
    expect(pickTravelMode(1500)).toBe("walking");
    expect(pickTravelMode(1501)).toBe("driving");
  });

  it("defaults to walking when distance is unknown", () => {
    expect(pickTravelMode(null)).toBe("walking");
  });
});

describe("googleMapsDirectionsUrl", () => {
  it("builds the universal link with coordinates, place id and mode", () => {
    expect(googleMapsDirectionsUrl(dest, "walking")).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=27.7154,85.3123&destination_place_id=ChIJabc123_-XYZ&travelmode=walking",
    );
  });

  it("leaves out the origin so Maps uses the live location", () => {
    expect(googleMapsDirectionsUrl(dest, "driving")).not.toContain("origin=");
  });

  it("never sends a demo id to Google", () => {
    const url = googleMapsDirectionsUrl({ ...dest, placeId: "demo_1_277172_853240" }, "walking");
    expect(url).not.toContain("destination_place_id");
  });

  it("trims long floating point coordinates", () => {
    const url = googleMapsDirectionsUrl({ lat: 27.71540000001, lng: 85.31230000002 }, "walking");
    expect(url).toContain("destination=27.7154,85.3123");
  });
});

describe("appleMapsDirectionsUrl", () => {
  it("sets the walking and driving flags", () => {
    expect(appleMapsDirectionsUrl(dest, "walking")).toBe("https://maps.apple.com/?daddr=27.7154,85.3123&dirflg=w");
    expect(appleMapsDirectionsUrl(dest, "driving")).toBe("https://maps.apple.com/?daddr=27.7154,85.3123&dirflg=d");
  });
});

describe("getDirectionLinks", () => {
  it("puts Apple Maps first on iOS with Google as the alternative", () => {
    const links = getDirectionLinks(dest, "ios", 600);
    expect(links.primary.id).toBe("apple");
    expect(links.alternatives.map((l) => l.id)).toEqual(["google"]);
  });

  it.each(["android", "other"] as const)("uses Google Maps on %s", (platform) => {
    const links = getDirectionLinks(dest, platform, 3000);
    expect(links.primary.id).toBe("google");
    expect(links.primary.href).toContain("travelmode=driving");
    expect(links.alternatives).toEqual([]);
  });
});
