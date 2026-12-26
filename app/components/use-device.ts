"use client";

import { useMemo, useSyncExternalStore } from "react";
import type { Place } from "@/lib/astronomy/ephemeris";
import {
  type CalendarDate,
  dateInTimezone,
  minutesInTimezone,
} from "@/lib/calendar/date";
import { placeForTimezone } from "@/lib/calendar/location";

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
