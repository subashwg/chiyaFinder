import { describe, expect, it } from "vitest";
import { extractLatLngFromGoogleMapsUrl } from "@/lib/google-maps-url";

describe("extractLatLngFromGoogleMapsUrl", () => {
  it("extracts @lat,lng from a standard Google Maps URL", () => {
    const url = "https://www.google.com/maps/place/Masala+Cup/@27.7154,85.3123,17z";
    expect(extractLatLngFromGoogleMapsUrl(url)).toEqual({ lat: 27.7154, lng: 85.3123 });
  });

  it("prefers !3dLAT!4dLNG (exact pin) over @lat,lng (viewport center)", () => {
    const url =
      "https://www.google.com/maps/place/Chiya/@27.7100,85.3100,16z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d27.7154!4d85.3123!16s%2Fg";
    expect(extractLatLngFromGoogleMapsUrl(url)).toEqual({ lat: 27.7154, lng: 85.3123 });
  });

  it("returns null for short URLs or invalid coordinates", () => {
    expect(extractLatLngFromGoogleMapsUrl("https://maps.app.goo.gl/abc123")).toBeNull();
    expect(extractLatLngFromGoogleMapsUrl("https://www.google.com/maps/@99.5,200.0,15z")).toBeNull();
  });
});
