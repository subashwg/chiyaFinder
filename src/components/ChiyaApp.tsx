"use client";

import { useCallback, useMemo, useState } from "react";
import { useNearbyQuery, useSearchQuery } from "@/hooks/queries";
import { useDebounced, useOnline } from "@/hooks/useEnvironment";
import { useLocation } from "@/hooks/useLocation";
import { RADIUS, TOWN } from "@/lib/config";
import { applyFilters, activeFilterCount, DEFAULT_FILTERS, sortPlaces, type Filters, type SortKey } from "@/lib/filters";
import { formatDistance, haversineM } from "@/lib/geo";
import type { Place, PlacesResponse } from "@/lib/schemas";
import { BottomSheet, type Snap } from "./BottomSheet";
import { Brand } from "./Brand";
import { FilterBar, radiusLabel } from "./FilterBar";
import { MapView } from "./MapView";
import { AreaField, SearchBar } from "./SearchBar";
import { ShopDetail } from "./ShopDetail";
import { ShopList } from "./ShopList";
import { EmptyState, ErrorState, ListSkeleton, LocationBanner, OfflineBanner, PermissionPrompt, type BannerKind } from "./States";

const TOWN_CENTER = { lat: TOWN.lat, lng: TOWN.lng };

export function ChiyaApp({ initialTownData = null }: { initialTownData?: PlacesResponse | null }) {
  const location = useLocation();
  const online = useOnline();

  const [skipLocation, setSkipLocation] = useState(false);
  const [query, setQuery] = useState("");
  const [area, setArea] = useState<string>(TOWN.name);
  const [radius, setRadius] = useState<number>(RADIUS.default);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [sortChoice, setSortChoice] = useState<SortKey | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Place | null>(null);
  const [snap, setSnap] = useState<Snap>("half");

  // Typing and dragging should not fire a request per keystroke or per slider tick.
  const q = useDebounced(query.trim(), 350);
  const areaName = area || TOWN.name;
  const searchRadius = useDebounced(radius, 400);

  const origin = !skipLocation && location.status === "granted" ? location.coords : null;
  // Until the person has decided about location, hold the list back, unless they started typing a search.
  const waiting = !skipLocation && !q && (location.status === "checking" || location.status === "prompt" || location.status === "locating");
  const mode: "nearby" | "search" | "town" = q ? "search" : origin ? "nearby" : "town";

  const nearbyQuery = useNearbyQuery(origin, searchRadius, mode === "nearby");
  const useInitial = initialTownData && mode === "town" && !q && areaName === TOWN.name && !origin ? initialTownData : undefined;
  const searchQuery = useSearchQuery(
    { q, area: areaName, origin, radiusM: searchRadius },
    !waiting && mode !== "nearby",
    useInitial,
  );
  const active = mode === "nearby" ? nearbyQuery : searchQuery;
  const data = active.data;

  const typing = query.trim() !== q;
  const stale = (active.isPlaceholderData || typing) && !!data;

  // Sorting: nearest only makes sense with a location; "popular" uses the server's featured order.
  const hasRatings = useMemo(() => (data?.places ?? []).some((p) => p.rating !== null), [data]);
  const defaultSort: SortKey = origin ? "nearest" : "popular";
  let sort: SortKey = sortChoice ?? defaultSort;
  if (sort === "nearest" && !origin) sort = "popular";
  if (sort === "popular" && origin) sort = "nearest";
  if (sort === "rating" && !hasRatings) sort = defaultSort;
  const sortOptions: { value: SortKey; label: string }[] = [
    origin ? { value: "nearest", label: "Nearest" } : { value: "popular", label: "Popular" },
    ...(hasRatings ? [{ value: "rating" as const, label: "Top rated" }] : []),
  ];

  const visible = useMemo(() => sortPlaces(applyFilters(data?.places ?? [], filters), sort), [data, filters, sort]);
  const fitKey = `${mode}:${visible.map((p) => p.id).join("|")}`;
  const filterCount = activeFilterCount(filters);

  const farKm = origin && haversineM(origin, TOWN_CENTER) > TOWN.radiusKm * 1000 ? haversineM(origin, TOWN_CENTER) / 1000 : null;

  let bannerKind: BannerKind | null = null;
  if (skipLocation) bannerKind = "skipped";
  else if (location.status === "denied") bannerKind = "denied";
  else if (location.status === "unavailable") bannerKind = "unavailable";
  else if (farKm !== null) bannerKind = "far";

  const statusLine =
    mode === "search"
      ? origin
        ? `Results for “${q}” near you`
        : `Results for “${q}” in ${areaName}`
      : mode === "nearby"
        ? `Within ${radiusLabel(searchRadius)} of you`
        : waiting
          ? location.status === "locating"
            ? "Finding you…"
            : "Tea shops around you"
          : `Popular in ${areaName}`;

  const openDetails = useCallback((place: Place) => {
    setSelectedId(place.id);
    setDetail(place);
    setSnap("full");
  }, []);

  const closeDetail = useCallback(() => {
    setDetail(null);
    setSnap("half");
  }, []);

  const onMapSelect = useCallback(
    (id: string) => {
      setSelectedId(id);
      // If a detail view is open, follow the person to the pin they tapped.
      if (detail) {
        const next = visible.find((p) => p.id === id);
        if (next) setDetail(next);
      }
    },
    [detail, visible],
  );

  function useMyLocation() {
    setSkipLocation(false);
    if (location.status !== "granted" && location.status !== "locating") location.request();
  }

  function renderResults() {
    if (waiting) {
      return location.status === "prompt" ? (
        <PermissionPrompt town={TOWN.name} onAllow={location.request} onSkip={() => setSkipLocation(true)} />
      ) : (
        <ListSkeleton label={location.status === "locating" ? "Finding your location" : "Checking location settings"} />
      );
    }
    if (active.isError && !data) {
      const message = active.error instanceof Error ? active.error.message : "Something went wrong. Try again.";
      return <ErrorState message={message} onRetry={() => active.refetch()} />;
    }
    if (!data) return <ListSkeleton label="Loading tea shops" />;
    if (visible.length === 0) {
      return (
        <EmptyState
          hasFilters={filterCount > 0}
          hasQuery={Boolean(q)}
          canWiden={mode === "nearby" && radius < RADIUS.max}
          radiusLabel={mode === "nearby" ? radiusLabel(searchRadius) : null}
          onClearFilters={() => setFilters(DEFAULT_FILTERS)}
          onWiden={() => setRadius((r) => Math.min(RADIUS.max, r * 2))}
        />
      );
    }
    return <ShopList places={visible} selectedId={selectedId} onSelect={setSelectedId} onDetails={openDetails} stale={stale} />;
  }

  const showCount = !waiting && !!data && visible.length > 0;
  const farText = farKm !== null ? formatDistance(farKm * 1000).text : "";

  return (
    <div className="relative h-dvh overflow-hidden bg-steam md:grid md:grid-cols-[minmax(380px,460px)_minmax(0,1fr)]">
      <div className="contents md:flex md:min-h-0 md:flex-col md:border-r-2 md:border-ink md:bg-chalk">
        <header className="absolute inset-x-3 top-3 z-30 rounded-sheet border-2 border-ink bg-chalk p-3 pt-2.5 md:static md:inset-auto md:rounded-none md:border-0 md:p-5 md:pb-3">
          <Brand status={statusLine} />
          <div className="mt-3">
            <SearchBar value={query} onChange={setQuery} />
            {mode === "town" && !waiting && (
              <AreaField value={areaName} areas={data?.areas ?? []} town={TOWN.name} onChange={setArea} />
            )}
          </div>
        </header>

        <BottomSheet snap={snap} onSnapChange={setSnap} className="absolute inset-x-0 bottom-0 z-20 md:static md:min-h-0 md:flex-1">
          {detail ? (
            <ShopDetail key={detail.id} place={detail} onBack={closeDetail} />
          ) : (
            <>
              <FilterBar
                filters={filters}
                onFilters={setFilters}
                sort={sort}
                sortOptions={sortOptions}
                onSort={setSortChoice}
                radiusM={radius}
                onRadius={setRadius}
                showRadius={mode === "nearby"}
                showRating={hasRatings}
              />
              <div className="pt-3">
                {!online && <OfflineBanner />}
                {bannerKind && !waiting && (
                  <LocationBanner
                    kind={bannerKind}
                    town={TOWN.name}
                    message={location.message}
                    distanceKm={farKm ?? undefined}
                    onTryAgain={location.request}
                    onBrowseTown={() => setSkipLocation(true)}
                    onUseLocation={useMyLocation}
                  />
                )}
                {showCount && (
                  <p role="status" className="px-4 pb-1 text-sm text-ink-soft">
                    {visible.length} {visible.length === 1 ? "shop" : "shops"}
                    {mode === "nearby" ? ` within ${radiusLabel(searchRadius)}` : ""}
                    {farKm !== null ? ` · ${farText} from ${TOWN.name}` : ""}
                  </p>
                )}
                {renderResults()}
              </div>
            </>
          )}
        </BottomSheet>
      </div>

      {/* isolate: pin z-indexes stay inside the map and can never climb above the sheet or header. */}
      <main aria-label="Map" className="absolute inset-0 isolate z-0 md:static">
        <MapView
          places={visible}
          origin={origin}
          fallbackCenter={TOWN_CENTER}
          radiusM={mode === "nearby" ? searchRadius : null}
          selectedId={selectedId}
          onSelect={onMapSelect}
          fitKey={fitKey}
        />
      </main>
    </div>
  );
}
