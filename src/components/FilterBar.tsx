"use client";

import { useId, useState } from "react";
import { RADIUS } from "@/lib/config";
import { activeFilterCount, DEFAULT_FILTERS, type Filters, type SortKey } from "@/lib/filters";
import { cn } from "@/lib/cn";
import { SlidersIcon } from "./Icons";

export const radiusLabel = (m: number) => (m >= 1000 ? `${Number((m / 1000).toFixed(1))} km` : `${m} m`);

interface SegmentedProps<T> {
  legend: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

function Segmented<T>({ legend, options, value, onChange }: SegmentedProps<T>) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.label} className="relative">
            <input
              type="radio"
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="peer sr-only"
            />
            <span className="inline-flex min-h-11 cursor-pointer items-center rounded-full border-2 border-ink px-4 text-sm font-semibold peer-checked:bg-ink peer-checked:text-chalk peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink">
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

interface FilterBarProps {
  filters: Filters;
  onFilters: (filters: Filters) => void;
  sort: SortKey;
  sortOptions: { value: SortKey; label: string }[];
  onSort: (sort: SortKey) => void;
  radiusM: number;
  onRadius: (radiusM: number) => void;
  /** The distance slider only means something for "near me" results. */
  showRadius: boolean;
  /** Hide rating filter when every shop has rating: null. */
  showRating?: boolean;
}

export function FilterBar({
  filters,
  onFilters,
  sort,
  sortOptions,
  onSort,
  radiusM,
  onRadius,
  showRadius,
  showRating = true,
}: FilterBarProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const count = activeFilterCount(filters);

  const chip = "inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ink px-4 text-sm font-semibold";

  return (
    <div className="sticky top-0 z-10 border-b-2 border-ink/15 bg-chalk px-4 pb-3 pt-1">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-pressed={filters.openNow}
          onClick={() => onFilters({ ...filters, openNow: !filters.openNow })}
          className={cn(chip, filters.openNow ? "bg-ink text-chalk" : "bg-chalk")}
        >
          Open now
        </button>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((v) => !v)}
          className={cn(chip, open || count > 0 ? "bg-ink/10" : "bg-chalk")}
        >
          <SlidersIcon className="h-4 w-4" />
          Filters{count > 0 ? ` (${count})` : ""}
        </button>
        {sortOptions.length > 1 && (
          <div className="ml-auto">
            <label htmlFor="sort-by" className="sr-only">
              Sort by
            </label>
            <select
              id="sort-by"
              value={sort}
              onChange={(e) => onSort(e.target.value as SortKey)}
              className="min-h-11 rounded-full border-2 border-ink bg-chalk px-3 text-sm font-semibold"
            >
              {sortOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {open && (
        <div id={panelId} className="mt-3 space-y-4 rounded-plate border-2 border-ink/20 bg-steam p-4">
          {showRadius && (
            <div>
              <label htmlFor="radius" className="mb-1 flex justify-between text-sm font-semibold">
                <span>Distance</span>
                <span data-testid="radius-value">{radiusLabel(radiusM)}</span>
              </label>
              <input
                id="radius"
                type="range"
                min={RADIUS.min}
                max={RADIUS.max}
                step={RADIUS.step}
                value={radiusM}
                aria-valuetext={radiusLabel(radiusM)}
                onChange={(e) => onRadius(Number(e.target.value))}
              />
            </div>
          )}
          {showRating && (
            <Segmented
              legend="Rating"
              value={filters.minRating}
              onChange={(minRating) => onFilters({ ...filters, minRating })}
              options={[
                { value: 0, label: "Any" },
                { value: 3.5, label: "3.5+" },
                { value: 4, label: "4.0+" },
                { value: 4.5, label: "4.5+" },
              ]}
            />
          )}
          <Segmented<number | null>
            legend="Price"
            value={filters.maxPrice}
            onChange={(maxPrice) => onFilters({ ...filters, maxPrice })}
            options={[
              { value: null, label: "Any" },
              { value: 1, label: "Budget" },
              { value: 2, label: "Up to mid-range" },
            ]}
          />
          {count > 0 && (
            <button
              type="button"
              onClick={() => onFilters(DEFAULT_FILTERS)}
              className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
            >
              Clear filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}
