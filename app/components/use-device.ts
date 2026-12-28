"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { Place } from "@/lib/astronomy/ephemeris";
import {
  type CalendarDate,
  dateInTimezone,
  minutesInTimezone,
} from "@/lib/calendar/date";
import { placeForTimezone } from "@/lib/calendar/location";
import type { Drawings } from "@/lib/designs/occasion/scene";
import type { Festival } from "@/lib/occasions/occasions";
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
 * Something looked up for the visitor. Undefined until it is known, and null if
 * it cannot be found out.
 */
function useLookup<T>(
  viewer: Viewer | null,
  urlFor: (viewer: Viewer) => string,
): T | null | undefined {
  const [found, setFound] = useState<T | null>();
  const url = viewer && urlFor(viewer);
  useEffect(() => {
    // Asked again when someone comes back, which makes a new viewer.
    if (!viewer || !url) return;
    const request = new AbortController();
    fetch(url, { signal: request.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then(setFound)
      // The sky is drawn without it if this fails.
      .catch(() => {
        if (!request.signal.aborted) setFound(null);
      });
    return () => request.abort();
  }, [viewer, url]);
  return found;
}

const where = ({ place }: Viewer) =>
  `lat=${place.latitude}&lon=${place.longitude}`;

export const useForecast = (viewer: Viewer | null) =>
  useLookup<Forecast>(viewer, (from) => `/api/weather?${where(from)}`);
export const useTerrain = (viewer: Viewer | null) =>
  useLookup<Terrain>(viewer, (from) => `/api/terrain?${where(from)}`);
export const useFestivals = (viewer: Viewer | null) =>
  useLookup<Festival[]>(
    viewer,
    (from) =>
      `/api/festivals?tz=${encodeURIComponent(from.timezone)}&${where(from)}`,
  );

const DAY = 86_400_000;

/**
 * What people put out on holidays. It is large and needed on a few days a year,
 * so it is only loaded when one of them is near the day that is shown.
 */
export function useDrawings(
  festivals: Festival[] | null,
  shown: CalendarDate | undefined,
): Drawings | undefined {
  const [drawings, setDrawings] = useState<Drawings>();
  const today = shown && Date.UTC(shown.year, shown.month - 1, shown.day);
  const isNear =
    today !== undefined &&
    (festivals ?? []).some(
      ({ date }) => Math.abs(Date.parse(date) - today) <= 2 * DAY,
    );
  useEffect(() => {
    if (!isNear) return;
    import("@/lib/designs/occasion/festive")
      .then(({ FESTIVE }) => setDrawings(FESTIVE))
      // The day still has its name if this fails.
      .catch(() => {});
  }, [isNear]);
  return drawings;
}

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
