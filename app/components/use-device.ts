"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { Place } from "@/lib/astronomy/ephemeris";
import {
  type CalendarDate,
  dateInTimezone,
  minutesInTimezone,
} from "@/lib/calendar/date";
import { placeForTimezone } from "@/lib/calendar/location";
import type { Terrain } from "@/lib/terrain/terrain";
import type { Forecast } from "@/lib/weather/forecast";

export interface Viewer {
  date: CalendarDate;
  /** Minutes since midnight. */
  minutes: number;
  timezone: string;
  place: Place;
}

/** Moves only when someone comes back to the page, not while they look at it. */
let arrivedAt = 0;

function onReturnToPage(callback: () => void) {
  const handle = () => {
    if (document.hidden) return;
    arrivedAt = Date.now();
    callback();
  };
  document.addEventListener("visibilitychange", handle);
  return () => document.removeEventListener("visibilitychange", handle);
}

function readArrival() {
  arrivedAt ||= Date.now();
  return arrivedAt;
}

/**
 * The visitor's date, time and rough place, or null while the page is still
 * the prebuilt HTML, which was made at some other time for everyone.
 */
export function useViewer(): Viewer | null {
  const arrival = useSyncExternalStore(onReturnToPage, readArrival, () => null);
  return useMemo(() => {
    if (arrival === null) return null;
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    const now = new Date(arrival);
    return {
      date: dateInTimezone(timeZone, now),
      minutes: minutesInTimezone(timeZone, now),
      timezone: timeZone,
      place: placeForTimezone(timeZone),
    };
  }, [arrival]);
}

/**
 * Something looked up for the visitor's place. Undefined until it is known, and
 * null if it cannot be found out.
 */
function useLookup<T>(
  path: string,
  viewer: Viewer | null,
): T | null | undefined {
  const [found, setFound] = useState<T | null>();
  useEffect(() => {
    if (!viewer) return;
    const { latitude, longitude } = viewer.place;
    const request = new AbortController();
    fetch(`${path}?lat=${latitude}&lon=${longitude}`, {
      signal: request.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then(setFound)
      // The sky is drawn without it if this fails.
      .catch(() => {
        if (!request.signal.aborted) setFound(null);
      });
    return () => request.abort();
  }, [path, viewer]);
  return found;
}

export const useForecast = (viewer: Viewer | null) =>
  useLookup<Forecast>("/api/weather", viewer);
export const useTerrain = (viewer: Viewer | null) =>
  useLookup<Terrain>("/api/terrain", viewer);

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function onMotionChange(callback: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    onMotionChange,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => true,
  );
}
