"use client";

import { useAllFormFields, useForm } from "@payloadcms/ui";
import type { ArrayFieldClientComponent } from "payload";
import { useCallback } from "react";
import { SHOP_DAYS, type ShopDay } from "@/lib/constants";
import { parseHHMM } from "@/lib/shop-validators";

const DAY_TITLE: Record<ShopDay, string> = {
  monday: "Monday",
  tuesday: "Tuesday",
  wednesday: "Wednesday",
  thursday: "Thursday",
  friday: "Friday",
  saturday: "Saturday",
  sunday: "Sunday",
};

const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export const HoursField: ArrayFieldClientComponent = ({ path = "openingHours" }) => {
  const [fields] = useAllFormFields();
  const { dispatchFields, setModified } = useForm();

  const updateRowField = useCallback(
    (index: number, subPath: "day" | "closed" | "opens" | "closes" | "closesNextDay", value: unknown) => {
      dispatchFields({
        type: "UPDATE",
        path: `${path}.${index}.${subPath}`,
        value,
      });
      setModified(true);
    },
    [dispatchFields, path, setModified],
  );

  const readRow = (index: number) => {
    const dayRaw = fields[`${path}.${index}.day`]?.value;
    const day = (typeof dayRaw === "string" && (SHOP_DAYS as readonly string[]).includes(dayRaw)
      ? dayRaw
      : SHOP_DAYS[index]) as ShopDay;
    const closed = fields[`${path}.${index}.closed`]?.value === true;
    const opens = typeof fields[`${path}.${index}.opens`]?.value === "string" ? String(fields[`${path}.${index}.opens`]?.value) : "06:30";
    const closes = typeof fields[`${path}.${index}.closes`]?.value === "string" ? String(fields[`${path}.${index}.closes`]?.value) : "20:00";
    const closesNextDay = fields[`${path}.${index}.closesNextDay`]?.value === true;
    return { day, closed, opens, closes, closesNextDay };
  };

  const handleCopyMonday = () => {
    const mon = readRow(0);
    for (let i = 1; i < 7; i++) {
      updateRowField(i, "closed", mon.closed);
      updateRowField(i, "opens", mon.opens);
      updateRowField(i, "closes", mon.closes);
      updateRowField(i, "closesNextDay", mon.closesNextDay);
    }
  };

  const toggle24h = (index: number, currently24h: boolean) => {
    if (currently24h) {
      updateRowField(index, "closed", false);
      updateRowField(index, "opens", "06:30");
      updateRowField(index, "closes", "20:00");
      updateRowField(index, "closesNextDay", false);
    } else {
      updateRowField(index, "closed", false);
      updateRowField(index, "opens", "00:00");
      updateRowField(index, "closes", "23:59");
      updateRowField(index, "closesNextDay", false);
    }
  };

  return (
    <div className="field-type cf-hours-field" data-testid="admin-hours-field">
      <div className="cf-hours-header">
        <div>
          <span className="cf-field-title">Weekly opening hours</span>
          <p className="field-description">
            24-hour times in Asia/Kathmandu. Tick &ldquo;Closes next day&rdquo; if a late shift closes after midnight. Never copy hours from Google.
          </p>
        </div>
        <button
          type="button"
          className="cf-btn cf-btn--outline cf-btn--sm"
          onClick={handleCopyMonday}
        >
          Copy Monday to all days
        </button>
      </div>

      <div className="cf-hours-list">
        {SHOP_DAYS.map((defaultDay, idx) => {
          const row = readRow(idx);
          const dayKey = row.day || defaultDay;
          const is24h = !row.closed && row.opens === "00:00" && row.closes === "23:59" && !row.closesNextDay;

          let rowError: string | null = null;
          if (!row.closed) {
            if (!HHMM_RE.test(row.opens.trim()) || !HHMM_RE.test(row.closes.trim())) {
              rowError = "Use 24-hour HH:mm times for opens and closes.";
            } else if (!row.closesNextDay && parseHHMM(row.closes) <= parseHHMM(row.opens)) {
              rowError = 'Close time must be after open time unless "Closes next day" is ticked.';
            }
          }

          const opensId = `cf-hours-${idx}-opens`;
          const closesId = `cf-hours-${idx}-closes`;
          const closedId = `cf-hours-${idx}-closed`;
          const allDayId = `cf-hours-${idx}-24h`;
          const nextDayId = `cf-hours-${idx}-nextday`;
          const errId = `cf-hours-${idx}-err`;

          return (
            <div key={dayKey} className="cf-hours-row" data-testid={`hours-row-${dayKey}`}>
              <div className="cf-hours-row__day">
                <strong>{DAY_TITLE[dayKey]}</strong>
                <div className="cf-hours-toggles">
                  <label htmlFor={allDayId} className="cf-check-pill">
                    <input
                      id={allDayId}
                      type="checkbox"
                      checked={is24h}
                      onChange={() => toggle24h(idx, is24h)}
                    />
                    <span>Open 24 hours</span>
                  </label>
                  <label htmlFor={closedId} className="cf-check-pill">
                    <input
                      id={closedId}
                      type="checkbox"
                      checked={row.closed}
                      onChange={(e) => updateRowField(idx, "closed", e.target.checked)}
                    />
                    <span>Closed</span>
                  </label>
                </div>
              </div>

              {!row.closed ? (
                <div className="cf-hours-row__times">
                  <div className="cf-time-group">
                    <label htmlFor={opensId}>Opens</label>
                    <input
                      id={opensId}
                      type="time"
                      value={row.opens}
                      aria-invalid={Boolean(rowError)}
                      aria-describedby={rowError ? errId : undefined}
                      onChange={(e) => updateRowField(idx, "opens", e.target.value)}
                    />
                  </div>
                  <div className="cf-time-group">
                    <label htmlFor={closesId}>Closes</label>
                    <input
                      id={closesId}
                      type="time"
                      value={row.closes}
                      aria-invalid={Boolean(rowError)}
                      aria-describedby={rowError ? errId : undefined}
                      onChange={(e) => updateRowField(idx, "closes", e.target.value)}
                    />
                  </div>
                  <label htmlFor={nextDayId} className="cf-check-inline">
                    <input
                      id={nextDayId}
                      type="checkbox"
                      checked={row.closesNextDay}
                      onChange={(e) => updateRowField(idx, "closesNextDay", e.target.checked)}
                    />
                    <span>Closes next day</span>
                  </label>
                </div>
              ) : (
                <div className="cf-hours-closed-note">Closed all day</div>
              )}

              {rowError && (
                <p id={errId} className="cf-field-status cf-field-status--err" role="alert">
                  {rowError}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
