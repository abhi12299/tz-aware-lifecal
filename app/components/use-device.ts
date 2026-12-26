"use client";

import { useSyncExternalStore } from "react";
import {
  type CalendarDate,
  dateInTimezone,
  parseCalendarDate,
} from "@/lib/calendar/date";
import { latitudeForTimezone } from "@/lib/calendar/location";

const localTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

function onReturnToPage(callback: () => void) {
  document.addEventListener("visibilitychange", callback);
  return () => document.removeEventListener("visibilitychange", callback);
}

function readToday() {
  const { year, month, day } = dateInTimezone(localTimezone());
  return [year, month, day].map((v) => String(v).padStart(2, "0")).join("-");
}

/**
 * The visitor's date and rough latitude, or null while the page is still the
 * prebuilt HTML. That HTML is made once per deploy, so any date in it would be
 * the day of the deploy.
 */
export function useToday(): { date: CalendarDate; latitude: number } | null {
  const today = useSyncExternalStore(onReturnToPage, readToday, () => null);
  const date = today && parseCalendarDate(today);
  return date ? { date, latitude: latitudeForTimezone(localTimezone()) } : null;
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
