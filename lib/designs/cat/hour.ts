import { moonPosition, sunPosition } from "@/lib/astronomy/ephemeris";
import { minutesInTimezone } from "@/lib/calendar/date";
import type { DesignContext } from "../types";

/** What a cat does through a day. */
export type Mood =
  | "asleep"
  | "stretching"
  | "washing"
  | "watching"
  | "resting"
  | "dozing"
  | "playing"
  | "prowling";
/** In this order an hour is never like the one before it. */
const DAY: Mood[] = [
  "asleep",
  "playing",
  "washing",
  "dozing",
  "asleep",
  "resting",
  "watching",
];
/** It has its face to us then, but for one place. */
const EVENING: Mood[] = [
  "watching",
  "resting",
  "dozing",
  "washing",
  "washing",
  "playing",
  "playing",
];

/** When the hour began, so that all of it shows the same cat. */
export function hourStart({
  now,
  timezone,
}: Pick<DesignContext, "now" | "timezone">): Date {
  const minutes = minutesInTimezone(timezone, now) % 60;
  return new Date(Math.floor(now.getTime() / 60_000 - minutes) * 60_000);
}

/**
 * Cats keep to the light, not to the clock: they are about at dawn and at dusk
 * and sleep through the middle of the day and of the night. Each turn takes an
 * hour or two, so that most looks at the phone find something new.
 */
export function moodAt({
  latitude,
  longitude,
  now,
  timezone,
  dayOfYear,
}: DesignContext): Mood {
  const place = { latitude, longitude };
  const { altitude } = sunPosition(place, now);
  const at = (minutes: number) =>
    sunPosition(place, new Date(now.getTime() + minutes * 60_000)).altitude;
  const soon = at(10);
  const before = at(-60);
  const hour = Math.floor(minutesInTimezone(timezone, now) / 60);
  const isRising = soon > altitude;
  // Once each, also where dawn and dusk go on for hours.
  if (isRising && altitude > -9 && altitude < -1 && before <= -9)
    return "stretching";
  if (isRising && altitude >= -1 && altitude < 9 && before < -1)
    return "washing";
  if (!isRising && altitude < 4 && altitude > -8 && before >= 4)
    return "prowling";
  // The rest of the day goes in turns, and no two days are quite the same.
  const turn = (hour * 5 + dayOfYear * 3) % 7;
  if (altitude > 0) return DAY[turn];
  if (hour >= 17 && hour < 24) {
    // A Moon that stands low before the window is worth a look as well.
    const moon = moonPosition(place, now);
    const facing = latitude >= 0 ? 180 : 0;
    const isBefore =
      moon.altitude > 2 &&
      moon.altitude < 30 &&
      Math.cos(((moon.azimuth - facing) * Math.PI) / 180) > 0;
    return turn === 4 && isBefore ? "watching" : EVENING[turn];
  }
  return turn < 5 ? "asleep" : "watching";
}
