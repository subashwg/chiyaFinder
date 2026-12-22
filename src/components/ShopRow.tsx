"use client";

import { memo } from "react";
import { cn } from "@/lib/cn";
import type { Place } from "@/lib/schemas";
import { DirectionsButton } from "./DirectionsButton";
import { DistancePlate, OpenBadge, PriceLabel, RatingGlass } from "./ShopBits";

interface ShopRowProps {
  place: Place;
  selected: boolean;
  onSelect: (id: string) => void;
  onDetails: (place: Place) => void;
}

export const ShopRow = memo(function ShopRow({ place, selected, onSelect, onDetails }: ShopRowProps) {
  return (
    <li
      id={`shop-${place.id}`}
      data-testid="shop-row"
      data-selected={selected}
      className={cn(
        "border-b-2 border-dashed border-ink/20 last:border-b-0",
        selected && "bg-marigold/15 shadow-[inset_4px_0_0_var(--color-ink)]",
      )}
    >
      <button
        type="button"
        onClick={() => onSelect(place.id)}
        aria-current={selected ? "true" : undefined}
        className="flex w-full items-start gap-3 px-4 pb-2 pt-3 text-left"
      >
        <DistancePlate distanceM={place.distanceM} />
        <span className="min-w-0 flex-1">
          <span className="block font-display text-[19px] leading-tight" data-testid="shop-name">
            {place.name}
          </span>
          <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <RatingGlass rating={place.rating} count={place.ratingCount} />
            <OpenBadge openNow={place.openNow} />
            <PriceLabel level={place.priceLevel} />
          </span>
          {place.address && <span className="mt-1 block truncate text-sm text-ink-soft">{place.address}</span>}
        </span>
        {place.photoUrl && (
          <img
            src={place.photoUrl}
            alt=""
            loading="lazy"
            decoding="async"
            width={56}
            height={56}
            className="h-14 w-14 shrink-0 rounded-plate border-2 border-ink object-cover"
          />
        )}
      </button>
      <div className="flex items-center justify-end gap-2 px-4 pb-3">
        <button
          type="button"
          onClick={() => onDetails(place)}
          aria-label={`Details for ${place.name}`}
          className="inline-flex min-h-11 items-center rounded-full border-2 border-ink px-4 text-sm font-semibold text-ink hover:bg-ink/5"
        >
          Details
        </button>
        <DirectionsButton place={place} />
      </div>
    </li>
  );
});
