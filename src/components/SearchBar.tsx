"use client";

import { CloseIcon, SearchIcon } from "./Icons";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
}

export function SearchBar({ value, onChange }: SearchBarProps) {
  return (
    <form role="search" onSubmit={(e) => e.preventDefault()} className="relative">
      <label htmlFor="shop-search" className="sr-only">
        Search tea shops
      </label>
      <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-soft" />
      <input
        id="shop-search"
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Masala chiya, bubble tea, cafe"
        autoComplete="off"
        enterKeyHint="search"
        maxLength={80}
        className="h-12 w-full rounded-sheet border-2 border-ink bg-chalk pl-11 pr-12 text-base placeholder:text-ink-soft"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange("")}
          className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-ink"
        >
          <CloseIcon />
        </button>
      )}
    </form>
  );
}

interface AreaFieldProps {
  value: string;
  areas: readonly string[];
  town: string;
  onChange: (value: string) => void;
}

/** Shown when location is off: lets the person pick a neighbourhood from the CMS. */
export function AreaField({ value, areas, town, onChange }: AreaFieldProps) {
  return (
    <div className="mt-2 flex items-center gap-2">
      <label htmlFor="shop-area" className="shrink-0 text-sm font-semibold">
        Area
      </label>
      <select
        id="shop-area"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 min-w-0 flex-1 rounded-sheet border-2 border-ink bg-chalk px-3 text-base font-medium"
      >
        <option value={town}>All {town}</option>
        {areas
          .filter((a) => a.toLowerCase() !== town.toLowerCase())
          .map((area) => (
            <option key={area} value={area}>
              {area}
            </option>
          ))}
      </select>
    </div>
  );
}
