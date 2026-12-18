import type { ReactNode } from "react";
import { AlertIcon, LocateIcon, OfflineIcon } from "./Icons";
import { TeaGlass } from "./TeaGlass";

const primaryButton =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-ink bg-marigold px-5 text-base font-semibold text-ink hover:brightness-105 active:scale-[0.98]";
const secondaryButton =
  "inline-flex min-h-12 items-center justify-center rounded-full border-2 border-ink px-5 text-base font-semibold text-ink hover:bg-ink/5";

/** Asked before the browser's own prompt, so the person knows why. */
export function PermissionPrompt({ town, onAllow, onSkip }: { town: string; onAllow: () => void; onSkip: () => void }) {
  return (
    <div className="px-5 py-8" data-testid="permission-prompt">
      <TeaGlass className="mb-4 h-14 w-14 text-ink" />
      <h2 className="font-display text-[26px] leading-tight">Find chiya near you</h2>
      <p className="mt-3 max-w-[40ch] text-base text-ink-soft">
        Share your location and we&apos;ll list the closest tea shops first, with distances. It&apos;s used only for this search and isn&apos;t saved.
      </p>
      <div className="mt-6 flex flex-col gap-3">
        <button type="button" onClick={onAllow} className={primaryButton}>
          <LocateIcon />
          Use my location
        </button>
        <button type="button" onClick={onSkip} className={secondaryButton}>
          Browse {town} instead
        </button>
      </div>
    </div>
  );
}

export type BannerKind = "denied" | "unavailable" | "far" | "skipped";

interface LocationBannerProps {
  kind: BannerKind;
  town: string;
  message?: string | null;
  distanceKm?: number;
  onTryAgain: () => void;
  onBrowseTown: () => void;
  onUseLocation: () => void;
}

export function LocationBanner({ kind, town, message, distanceKm, onTryAgain, onBrowseTown, onUseLocation }: LocationBannerProps) {
  const action = (label: string, onClick: () => void) => (
    <button type="button" onClick={onClick} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-ink underline underline-offset-4">
      {label}
    </button>
  );

  let body: ReactNode;
  if (kind === "denied") {
    body = (
      <>
        <strong className="font-semibold">Location is off.</strong> Allow it for this site in your browser settings to see what&apos;s closest. Until then, these are popular shops in {town}.
      </>
    );
  } else if (kind === "unavailable") {
    body = (
      <>
        <strong className="font-semibold">{message ?? "We couldn't find you."}</strong> Showing popular shops in {town}.
        <br />
        {action("Try again", onTryAgain)}
      </>
    );
  } else if (kind === "far") {
    body = (
      <>
        <strong className="font-semibold">
          You&apos;re about {Math.round(distanceKm ?? 0).toLocaleString("en")} km from {town}.
        </strong>{" "}
        Showing tea shops near you.
        <br />
        {action(`Browse ${town} instead`, onBrowseTown)}
      </>
    );
  } else {
    body = (
      <>
        Showing popular shops in {town}.
        <br />
        {action("Use my location", onUseLocation)}
      </>
    );
  }

  return (
    <div role="status" data-testid={`banner-${kind}`} className="mx-4 mb-3 rounded-plate border-2 border-ink/30 bg-steam px-3.5 py-2.5 text-sm">
      {body}
    </div>
  );
}

export function OfflineBanner() {
  return (
    <p role="status" className="mx-4 mb-3 flex items-start gap-2 rounded-plate bg-ink px-3.5 py-2.5 text-sm text-chalk">
      <OfflineIcon className="mt-0.5 h-4 w-4 shrink-0" />
      You&apos;re offline. Results may be out of date.
    </p>
  );
}

interface EmptyStateProps {
  hasFilters: boolean;
  hasQuery?: boolean;
  canWiden: boolean;
  radiusLabel: string | null;
  onClearFilters: () => void;
  onWiden: () => void;
}

export function EmptyState({ hasFilters, hasQuery = false, canWiden, radiusLabel, onClearFilters, onWiden }: EmptyStateProps) {
  const noShopsYet = !hasFilters && !hasQuery;
  return (
    <div className="px-5 py-10" data-testid="empty-state">
      <TeaGlass fill={0} className="mb-3 h-12 w-12 text-ink" />
      <h2 className="font-display text-2xl leading-tight">{noShopsYet ? "No tea shops here yet" : "No tea shops match"}</h2>
      <p className="mt-2 max-w-[40ch] text-ink-soft">
        {hasFilters
          ? "Your filters are hiding every shop we found."
          : hasQuery
            ? "Try different words, like “chiya”, “masala” or “cafe”."
            : radiusLabel
              ? `Nothing within ${radiusLabel}. Try a wider distance or check back soon.`
              : "Check back soon as we add tea shops and cafes."}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        {hasFilters && (
          <button type="button" onClick={onClearFilters} className={secondaryButton}>
            Clear filters
          </button>
        )}
        {!hasFilters && canWiden && (
          <button type="button" onClick={onWiden} className={primaryButton}>
            Search wider
          </button>
        )}
      </div>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="px-5 py-10" data-testid="error-state">
      <AlertIcon className="mb-3 h-10 w-10 text-closed" />
      <h2 className="font-display text-2xl leading-tight">Couldn&apos;t load tea shops</h2>
      <p className="mt-2 max-w-[40ch] text-ink-soft">{message}</p>
      <button type="button" onClick={onRetry} className={`${primaryButton} mt-5`}>
        Try again
      </button>
    </div>
  );
}

/** Rows shaped like the real ones, so the layout does not jump when results arrive. */
export function ListSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} data-testid="list-skeleton">
      <span className="sr-only">{label}</span>
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} aria-hidden="true" className="flex animate-pulse gap-3 border-b-2 border-dashed border-ink/20 px-4 py-4">
          <div className="h-[58px] w-16 shrink-0 rounded-plate bg-ink/10" />
          <div className="flex-1 space-y-2.5 pt-1">
            <div className="h-5 w-3/5 rounded bg-ink/10" />
            <div className="h-4 w-4/5 rounded bg-ink/10" />
            <div className="h-4 w-2/5 rounded bg-ink/10" />
          </div>
        </div>
      ))}
    </div>
  );
}
