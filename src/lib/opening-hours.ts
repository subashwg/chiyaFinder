import { SHOP_DAYS } from "./constants";
import { parseHHMM } from "./shop-validators";

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
const SHORT_TO_INDEX: Record<string, number> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
};

export const DEFAULT_TIMEZONE = "Asia/Kathmandu";

export interface OpeningHoursRow {
  day?: string | null;
  closed?: boolean | null;
  opens?: string | null;
  closes?: string | null;
  closesNextDay?: boolean | null;
}

export function getShopTimezone(): string {
  const configured = process.env.SHOP_TIMEZONE?.trim();
  if (!configured) return DEFAULT_TIMEZONE;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: configured });
    return configured;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

export function formatTime12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(":");
  const h24 = Number(hStr);
  const m = Number(mStr);
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export function formatEntryRange(entry: OpeningHoursRow): string {
  if (entry.closed) return "Closed";
  const opens = entry.opens?.trim() ?? "";
  const closes = entry.closes?.trim() ?? "";
  if (!opens || !closes) return "Closed";
  const suffix = entry.closesNextDay ? " (next day)" : "";
  return `${formatTime12h(opens)} – ${formatTime12h(closes)}${suffix}`;
}

export function getLocalDayAndMinutes(now: Date, timeZone: string): { dayIndex: number; minutes: number } {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(now);
  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const hourRaw = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  const hour = hourRaw === 24 ? 0 : hourRaw;
  return {
    dayIndex: SHORT_TO_INDEX[weekday] ?? 0,
    minutes: hour * 60 + minute,
  };
}

function orderByMondayFirst(rows: readonly OpeningHoursRow[]): OpeningHoursRow[] {
  if (rows.length !== 7) return [...rows];
  const byDay = new Map<string, OpeningHoursRow>();
  for (const row of rows) {
    if (typeof row.day === "string") byDay.set(row.day.toLowerCase(), row);
  }
  if (byDay.size === 7 && SHOP_DAYS.every((d) => byDay.has(d))) {
    return SHOP_DAYS.map((d) => byDay.get(d)!);
  }
  return [...rows];
}

export interface ComputedOpeningHours {
  openNow: boolean | null;
  todayHours: string | null;
  weekdayHours: string[];
}

/**
 * Computes openNow, todayHours and weekdayHours from 7 structured entries (Monday..Sunday)
 * in the configured shop timezone. Handles closed days and overnight ranges (`closesNextDay`).
 */
export function computeOpeningHours(
  rawHours: readonly OpeningHoursRow[] | undefined | null,
  timeZone: string = getShopTimezone(),
  now: Date = new Date(),
): ComputedOpeningHours {
  if (!rawHours || rawHours.length !== 7) {
    return { openNow: null, todayHours: null, weekdayHours: [] };
  }

  const ordered = orderByMondayFirst(rawHours);
  const weekdayHours = ordered.map((entry, idx) => `${DAYS[idx] ?? ""}: ${formatEntryRange(entry)}`);
  const { dayIndex, minutes } = getLocalDayAndMinutes(now, timeZone);

  const todayEntry = ordered[dayIndex]!;
  const todayHours = formatEntryRange(todayEntry);

  // Check if yesterday had a `closesNextDay` (or overnight) shift spilling past midnight into today.
  const prevIndex = (dayIndex + 6) % 7;
  const prevEntry = ordered[prevIndex]!;
  let openFromYesterday = false;
  if (!prevEntry.closed && prevEntry.opens && prevEntry.closes) {
    const prevOpen = parseHHMM(prevEntry.opens);
    const prevClose = parseHHMM(prevEntry.closes);
    const overnight = prevEntry.closesNextDay === true || prevOpen > prevClose;
    if (overnight && minutes < prevClose) {
      openFromYesterday = true;
    }
  }

  let openToday = false;
  if (!todayEntry.closed && todayEntry.opens && todayEntry.closes) {
    const open = parseHHMM(todayEntry.opens);
    const close = parseHHMM(todayEntry.closes);
    const overnight = todayEntry.closesNextDay === true || open > close;
    if (overnight) {
      openToday = minutes >= open;
    } else {
      openToday = minutes >= open && minutes < close;
    }
  }

  return {
    openNow: openFromYesterday || openToday,
    todayHours,
    weekdayHours,
  };
}
