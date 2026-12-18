import { afterEach, describe, expect, it } from "vitest";
import { computeOpeningHours, getShopTimezone, type OpeningHoursRow } from "@/lib/opening-hours";

const WEEK: OpeningHoursRow[] = [
  { day: "monday", closed: false, opens: "06:00", closes: "20:00", closesNextDay: false },
  { day: "tuesday", closed: false, opens: "06:00", closes: "20:00", closesNextDay: false },
  { day: "wednesday", closed: false, opens: "18:00", closes: "02:00", closesNextDay: true },
  { day: "thursday", closed: true, opens: null, closes: null, closesNextDay: false },
  { day: "friday", closed: false, opens: "07:30", closes: "19:30", closesNextDay: false },
  { day: "saturday", closed: false, opens: "00:00", closes: "23:59", closesNextDay: false },
  { day: "sunday", closed: true, opens: null, closes: null, closesNextDay: false },
];

describe("computeOpeningHours", () => {
  afterEach(() => {
    delete process.env.SHOP_TIMEZONE;
  });

  it("evaluates normal daytime hours in Asia/Kathmandu (+05:45)", () => {
    // 2026-12-14 is Monday. 00:14 UTC = 05:59 NPT (before 06:00 open)
    const beforeOpen = computeOpeningHours(WEEK, "Asia/Kathmandu", new Date("2026-12-14T00:14:00Z"));
    expect(beforeOpen.openNow).toBe(false);
    expect(beforeOpen.todayHours).toBe("6:00 AM – 8:00 PM");

    // 00:15 UTC = 06:00 NPT (exactly open)
    const atOpen = computeOpeningHours(WEEK, "Asia/Kathmandu", new Date("2026-12-14T00:15:00Z"));
    expect(atOpen.openNow).toBe(true);

    // 14:14 UTC = 19:59 NPT (still open)
    const beforeClose = computeOpeningHours(WEEK, "Asia/Kathmandu", new Date("2026-12-14T14:14:00Z"));
    expect(beforeClose.openNow).toBe(true);

    // 14:15 UTC = 20:00 NPT (closed at exact close minute)
    const atClose = computeOpeningHours(WEEK, "Asia/Kathmandu", new Date("2026-12-14T14:15:00Z"));
    expect(atClose.openNow).toBe(false);
  });

  it("handles closesNextDay past midnight, including when the next day is closed", () => {
    // Wednesday 2026-12-16 23:30 NPT = 17:45 UTC -> open
    const wedNight = computeOpeningHours(WEEK, "Asia/Kathmandu", new Date("2026-12-16T17:45:00Z"));
    expect(wedNight.openNow).toBe(true);
    expect(wedNight.todayHours).toBe("6:00 PM – 2:00 AM (next day)");

    // Thursday 2026-12-17 01:59 NPT = 2026-12-16 20:14 UTC -> still open from Wednesday's shift
    const thuEarly = computeOpeningHours(WEEK, "Asia/Kathmandu", new Date("2026-12-16T20:14:00Z"));
    expect(thuEarly.openNow).toBe(true);
    expect(thuEarly.todayHours).toBe("Closed");

    // Thursday 2026-12-17 02:00 NPT = 2026-12-16 20:15 UTC -> closed now
    const thuAfter = computeOpeningHours(WEEK, "Asia/Kathmandu", new Date("2026-12-16T20:15:00Z"));
    expect(thuAfter.openNow).toBe(false);
  });

  it("orders weekdayHours Monday-first regardless of input row order", () => {
    const shuffled = [...WEEK].reverse();
    const sat = computeOpeningHours(shuffled, "Asia/Kathmandu", new Date("2026-12-19T06:15:00Z"));
    expect(sat.openNow).toBe(true);
    expect(sat.weekdayHours).toEqual([
      "Monday: 6:00 AM – 8:00 PM",
      "Tuesday: 6:00 AM – 8:00 PM",
      "Wednesday: 6:00 PM – 2:00 AM (next day)",
      "Thursday: Closed",
      "Friday: 7:30 AM – 7:30 PM",
      "Saturday: 12:00 AM – 11:59 PM",
      "Sunday: Closed",
    ]);
  });

  it("returns null openNow/todayHours when hours are absent", () => {
    expect(computeOpeningHours([])).toEqual({ openNow: null, todayHours: null, weekdayHours: [] });
  });

  it("reads SHOP_TIMEZONE from env and falls back to Asia/Kathmandu if invalid", () => {
    expect(getShopTimezone()).toBe("Asia/Kathmandu");
    process.env.SHOP_TIMEZONE = "UTC";
    expect(getShopTimezone()).toBe("UTC");
    process.env.SHOP_TIMEZONE = "Not/A_Zone";
    expect(getShopTimezone()).toBe("Asia/Kathmandu");
  });
});
