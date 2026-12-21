import { describe, expect, it } from "vitest";
import { SHOP_DAYS } from "@/lib/constants";
import { computeShopCompleteness } from "@/lib/shopCompleteness";

const validHours = SHOP_DAYS.map((day) => ({
  day,
  closed: false,
  opens: "06:00",
  closes: "20:00",
  closesNextDay: false,
}));

const completeShop = () => ({
  name: "Patan Brass Kettle",
  type: "tea_shop",
  area: 1,
  latitude: 27.6728,
  longitude: 85.325,
  googleMapsLink: "https://maps.app.goo.gl/patan",
  openingHours: validHours,
  photos: [{ id: 10 }],
  tags: [{ tag: "masala" }],
  description: "Fresh masala tea boiled over flame.",
  permanentlyClosed: false,
  _status: "published",
});

describe("computeShopCompleteness", () => {
  it("scores 7 of 7 when every check passes", () => {
    const res = computeShopCompleteness(completeShop());
    expect(res.score).toBe(7);
    expect(res.plate).toBe("7 of 7");
    expect(res.missing).toEqual([]);
    expect(res.summary).toBe("Ready for the app");
    expect(res.attentionAction).toBeNull();
    expect(res.stepDone).toEqual({
      basics: true,
      location: true,
      hours: true,
      photos: true,
      status: true,
    });
  });

  it("reports each missing check individually", () => {
    expect(computeShopCompleteness({ ...completeShop(), name: "  " }).missing.map((m) => m.key)).toEqual(["name"]);
    expect(computeShopCompleteness({ ...completeShop(), area: null }).missing.map((m) => m.key)).toEqual(["location"]);
    expect(computeShopCompleteness({ ...completeShop(), latitude: 10 }).missing.map((m) => m.key)).toEqual(["location"]);
    expect(computeShopCompleteness({ ...completeShop(), googleMapsLink: "https://evil.com/maps" }).missing.map((m) => m.key)).toEqual(["googleMapsLink"]);
    expect(computeShopCompleteness({ ...completeShop(), openingHours: [] }).missing.map((m) => m.key)).toEqual(["openingHours"]);
    expect(computeShopCompleteness({ ...completeShop(), photos: [] }).missing.map((m) => m.key)).toEqual(["photos"]);
    expect(computeShopCompleteness({ ...completeShop(), tags: [] }).missing.map((m) => m.key)).toEqual(["tags"]);
    expect(computeShopCompleteness({ ...completeShop(), description: "" }).missing.map((m) => m.key)).toEqual(["description"]);
  });

  it("summarises the first two missing items and suggests the right deep-link action", () => {
    const noPhotoOrTags = computeShopCompleteness({ ...completeShop(), photos: [], tags: [] });
    expect(noPhotoOrTags.score).toBe(5);
    expect(noPhotoOrTags.plate).toBe("5 of 7");
    expect(noPhotoOrTags.summary).toBe("No photo, no tags");
    expect(noPhotoOrTags.attentionAction).toEqual({ label: "Add photo", tab: "photos" });

    const draftShop = computeShopCompleteness({ ...completeShop(), _status: "draft" });
    expect(draftShop.published).toBe(false);
    expect(draftShop.attentionAction).toEqual({ label: "Finish and publish", tab: "status" });
  });

  it("marks closed-for-good shops with 'Shown as closed, never in Open now' and excludes them from attention queue", () => {
    const closed = computeShopCompleteness({ ...completeShop(), permanentlyClosed: true, photos: [] });
    expect(closed.permanentlyClosed).toBe(true);
    expect(closed.summary).toBe("Shown as closed, never in Open now");
    expect(closed.attentionAction).toBeNull();
    expect(closed.attentionSentence).toBeNull();
  });
});
