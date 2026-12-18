"use client";

import { useCallback, useEffect, useState } from "react";
import type { LatLng } from "@/lib/schemas";

/**
 * checking    asking the browser what it already knows (no prompt shown yet)
 * prompt      nothing decided: show our explanation, then call request()
 * locating    waiting for a position
 * granted     coords are available
 * denied      the person (or their browser settings) said no
 * unavailable no geolocation support, a timeout, or the device could not tell
 */
export type LocationStatus = "checking" | "prompt" | "locating" | "granted" | "denied" | "unavailable";

export interface LocationState {
  status: LocationStatus;
  coords: LatLng | null;
  message: string | null;
  request: () => void;
}

interface Snapshot {
  status: LocationStatus;
  coords: LatLng | null;
  message: string | null;
}

const hasGeolocation = () => typeof navigator !== "undefined" && "geolocation" in navigator;

export function useLocation(): LocationState {
  const [state, setState] = useState<Snapshot>({ status: "checking", coords: null, message: null });

  const request = useCallback(() => {
    if (!hasGeolocation()) {
      setState({ status: "unavailable", coords: null, message: "This browser can't share your location." });
      return;
    }
    setState((s) => ({ ...s, status: "locating", message: null }));
    navigator.geolocation.getCurrentPosition(
      (pos) => setState({ status: "granted", coords: { lat: pos.coords.latitude, lng: pos.coords.longitude }, message: null }),
      (err) => {
        const denied = err.code === err.PERMISSION_DENIED;
        setState({
          status: denied ? "denied" : "unavailable",
          coords: null,
          message: denied
            ? null
            : err.code === err.TIMEOUT
              ? "Finding your location took too long."
              : "Your device couldn't work out where you are.",
        });
      },
      // Coarse and cached is plenty for "which tea shop is closest".
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  }, []);

  useEffect(() => {
    let cancelled = false;
    let permission: PermissionStatus | null = null;

    const apply = (value: PermissionState) => {
      if (cancelled) return;
      if (value === "granted") request();
      else if (value === "denied") setState({ status: "denied", coords: null, message: null });
      else setState((s) => (s.status === "checking" || s.status === "denied" ? { ...s, status: "prompt" } : s));
    };

    async function init() {
      // Defer one tick so the first state change is never synchronous inside the effect.
      await Promise.resolve();
      if (cancelled) return;
      if (!hasGeolocation()) {
        setState({ status: "unavailable", coords: null, message: "This browser can't share your location." });
        return;
      }
      if (!navigator.permissions?.query) {
        setState((s) => ({ ...s, status: "prompt" }));
        return;
      }
      try {
        permission = await navigator.permissions.query({ name: "geolocation" });
        if (cancelled) return;
        apply(permission.state);
        permission.onchange = () => permission && apply(permission.state);
      } catch {
        // Some browsers (older Safari) reject the query. Fall back to asking.
        if (!cancelled) setState((s) => ({ ...s, status: "prompt" }));
      }
    }

    void init();
    return () => {
      cancelled = true;
      if (permission) permission.onchange = null;
    };
  }, [request]);

  return { ...state, request };
}
