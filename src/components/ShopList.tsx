"use client";

import { useEffect } from "react";
import type { Place } from "@/lib/schemas";
import { ShopRow } from "./ShopRow";

interface ShopListProps {
  places: Place[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onDetails: (place: Place) => void;
  /** Dim the list while fresher results load. */
  stale?: boolean;
}

export function ShopList({ places, selectedId, onSelect, onDetails, stale }: ShopListProps) {
  // When a pin is tapped on the map, bring its row into view. A no-op if it is already visible.
  useEffect(() => {
    if (!selectedId) return;
    document.getElementById(`shop-${selectedId}`)?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  return (
    <ul aria-label="Tea shops" aria-busy={stale} className={stale ? "opacity-60 transition-opacity" : "transition-opacity"}>
      {places.map((place) => (
        <ShopRow key={place.id} place={place} selected={place.id === selectedId} onSelect={onSelect} onDetails={onDetails} />
      ))}
    </ul>
  );
}
