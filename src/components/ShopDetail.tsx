"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePlaceDetailQuery } from "@/hooks/queries";
import { formatDistance, walkingMinutes } from "@/lib/geo";
import type { Place } from "@/lib/schemas";
import { DirectionsButton } from "./DirectionsButton";
import { ChevronLeftIcon, ClockIcon, ExternalIcon, GlobeIcon, PhoneIcon, PinIcon } from "./Icons";
import { OpenBadge, PriceLabel, RatingGlass } from "./ShopBits";
import { TeaGlass } from "./TeaGlass";

function InfoRow({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex gap-3 py-3">
      <span className="mt-0.5 shrink-0 text-ink-soft">{icon}</span>
      <div className="min-w-0 flex-1 text-base">{children}</div>
    </li>
  );
}

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

interface ShopDetailProps {
  /** What the list already knows, so the page can show something instantly. */
  place: Place;
  onBack: () => void;
}

export function ShopDetail({ place, onBack }: ShopDetailProps) {
  const query = usePlaceDetailQuery(place.id);
  const detail = query.data?.place;
  const shop = detail ?? place;
  const [photoFailed, setPhotoFailed] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  // Move focus to the shop name so keyboard and screen reader users land in the new view.
  useEffect(() => {
    heading.current?.focus();
  }, []);

  const distance = place.distanceM !== null ? formatDistance(place.distanceM).text : null;
  const walk = place.distanceM !== null && place.distanceM <= 3_000 ? walkingMinutes(place.distanceM) : null;
  const googleMapsLink = shop.googleMapsLink ?? null;

  return (
    <article aria-labelledby="detail-title" data-testid="shop-detail" className="pb-8">
      <div className="px-2 pt-1">
        <button type="button" onClick={onBack} className="inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-sm font-semibold">
          <ChevronLeftIcon className="h-5 w-5" />
          Back to results
        </button>
      </div>

      <div className="relative mx-4 mt-1 overflow-hidden rounded-plate border-2 border-ink bg-ground">
        {place.photoUrl && !photoFailed ? (
          <img
            src={place.photoUrl}
            alt={`${place.name}`}
            width={800}
            height={450}
            decoding="async"
            fetchPriority="high"
            className="aspect-video w-full object-cover"
            onError={() => setPhotoFailed(true)}
          />
        ) : (
          <div className="flex aspect-video items-center justify-center">
            <TeaGlass className="h-20 w-20 text-ink" />
          </div>
        )}
      </div>

      <div className="px-4 pt-4">
        <h2 id="detail-title" ref={heading} tabIndex={-1} className="font-display text-[28px] leading-tight outline-none">
          {shop.name}
        </h2>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
          <RatingGlass rating={shop.rating} count={shop.ratingCount} />
          <OpenBadge openNow={shop.openNow} />
          <PriceLabel level={shop.priceLevel} />
        </div>
        {distance && (
          <p className="mt-2 text-base text-ink-soft">
            {distance} away{walk !== null ? `, about ${walk} min on foot` : ""}
          </p>
        )}
        {detail?.description && <p className="mt-3 max-w-[60ch] text-base text-ink">{detail.description}</p>}

        <div className="mt-4 flex flex-col gap-2.5">
          <DirectionsButton place={place} size="large" />
          {googleMapsLink && (
            <a
              href={googleMapsLink}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`View ${shop.name} on Google Maps`}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-ink px-5 text-base font-semibold text-ink hover:bg-ink/5"
            >
              <ExternalIcon className="h-4 w-4" />
              View on Google Maps
            </a>
          )}
        </div>

        <ul className="mt-4 divide-y-2 divide-dashed divide-ink/20 border-y-2 border-dashed border-ink/20">
          {shop.address && (
            <InfoRow icon={<PinIcon />}>
              <span>{shop.address}</span>
            </InfoRow>
          )}

          {query.isPending && (
            <li className="animate-pulse space-y-2.5 py-4" aria-hidden="true">
              <div className="h-4 w-2/3 rounded bg-ink/10" />
              <div className="h-4 w-1/2 rounded bg-ink/10" />
            </li>
          )}

          {detail?.todayHours && (
            <InfoRow icon={<ClockIcon />}>
              <p>
                <span className="font-semibold">Today</span> {detail.todayHours}
              </p>
              {detail.weekdayHours.length === 7 && (
                <details className="mt-1">
                  <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold underline underline-offset-4">All week</summary>
                  <ul className="mt-1 space-y-1 text-sm text-ink-soft">
                    {detail.weekdayHours.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </details>
              )}
            </InfoRow>
          )}

          {detail?.phone && (
            <InfoRow icon={<PhoneIcon />}>
              <a href={`tel:${detail.phone.replace(/[^+\d]/g, "")}`} className="font-semibold underline underline-offset-4">
                {detail.phone}
              </a>
            </InfoRow>
          )}

          {detail?.website && (
            <InfoRow icon={<GlobeIcon />}>
              <a href={detail.website} target="_blank" rel="noopener noreferrer" className="break-all font-semibold underline underline-offset-4">
                {hostOf(detail.website)}
              </a>
            </InfoRow>
          )}
        </ul>

        {query.isError && (
          <div role="alert" className="mt-4 rounded-plate border-2 border-ink/30 bg-steam px-3.5 py-3 text-sm">
            <p>Couldn&apos;t load hours and contact details. Directions still work.</p>
            <button type="button" onClick={() => query.refetch()} className="mt-1 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
              Try again
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
