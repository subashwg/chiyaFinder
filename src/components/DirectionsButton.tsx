"use client";

import { usePlatform } from "@/hooks/useEnvironment";
import { cn } from "@/lib/cn";
import { getDirectionLinks } from "@/lib/directions";
import type { Place } from "@/lib/schemas";
import { NavigateIcon } from "./Icons";

interface DirectionsButtonProps {
  place: Pick<Place, "id" | "name" | "lat" | "lng" | "distanceM">;
  size?: "compact" | "large";
}

/**
 * "Get directions" opens the person's maps app with the shop as the destination.
 * Apple Maps first on iPhone and iPad, the Google Maps universal link everywhere else.
 */
export function DirectionsButton({ place, size = "compact" }: DirectionsButtonProps) {
  const platform = usePlatform();
  const { primary, alternatives } = getDirectionLinks(
    { lat: place.lat, lng: place.lng },
    platform,
    place.distanceM,
  );

  return (
    <>
      <a
        href={primary.href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Get directions to ${place.name}`}
        data-maps-app={primary.id}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-full border-2 border-ink bg-marigold font-semibold text-ink",
          "transition-transform active:scale-[0.97] hover:brightness-105",
          size === "large" ? "min-h-14 w-full px-6 text-base" : "min-h-11 px-4 text-sm",
        )}
      >
        <NavigateIcon className={size === "large" ? "h-5 w-5" : "h-4 w-4"} />
        Get directions
      </a>
      {size === "large" &&
        alternatives.map((link) => (
          <a
            key={link.id}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open directions to ${place.name} in ${link.label}`}
            className="inline-flex min-h-11 w-full items-center justify-center text-sm font-semibold text-ink underline underline-offset-4"
          >
            Open in {link.label}
          </a>
        ))}
    </>
  );
}
