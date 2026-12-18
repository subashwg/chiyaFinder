import { formatDistance } from "@/lib/geo";
import { TeaGlass } from "./TeaGlass";

/** The enamel plate: distance is the main decision, so it gets the strongest position in the row. */
export function DistancePlate({ distanceM }: { distanceM: number | null }) {
  if (distanceM === null) {
    return (
      <span className="flex h-[58px] w-16 shrink-0 items-center justify-center rounded-plate border-2 border-ink bg-marigold text-ink">
        <TeaGlass className="h-8 w-8" />
        <span className="sr-only">Distance unknown</span>
      </span>
    );
  }
  const { value, unit } = formatDistance(distanceM);
  return (
    <span className="flex h-[58px] w-16 shrink-0 flex-col items-center justify-center rounded-plate border-2 border-ink bg-marigold text-ink">
      <span className="font-display text-[22px] leading-none">{value}</span>
      <span className="mt-0.5 text-xs font-bold leading-none">{unit}</span>
      <span className="sr-only"> away</span>
    </span>
  );
}

export function RatingGlass({ rating, count }: { rating: number | null; count: number | null }) {
  if (rating === null) return <span className="text-sm text-ink-soft">No ratings yet</span>;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <TeaGlass fill={rating / 5} className="h-[18px] w-[18px]" />
      <span className="font-semibold">{rating.toFixed(1)}</span>
      {count !== null && <span className="text-ink-soft">({count.toLocaleString("en")})</span>}
      <span className="sr-only">
        Rated {rating.toFixed(1)} out of 5{count !== null ? ` from ${count} reviews` : ""}
      </span>
    </span>
  );
}

/** Always a word, never colour alone. */
export function OpenBadge({ openNow }: { openNow: boolean | null }) {
  if (openNow === null) return null;
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-semibold ${openNow ? "text-open" : "text-closed"}`}>
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${openNow ? "bg-open" : "bg-closed"}`} />
      {openNow ? "Open now" : "Closed"}
    </span>
  );
}

export const priceLabel = (level: number | null): string | null =>
  level === null ? null : level <= 1 ? "Budget" : level === 2 ? "Mid-range" : "Pricey";

export function PriceLabel({ level }: { level: number | null }) {
  const label = priceLabel(level);
  return label ? <span className="text-sm text-ink-soft">{label}</span> : null;
}
