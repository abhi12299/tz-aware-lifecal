import {
  dateInTimezone,
  formatTime,
  momentInTimezone,
} from "@/lib/calendar/date";
import {
  comet,
  type Equatorial,
  elongation,
  type Horizontal,
  moonEcliptic,
  moonPhaseAt,
  moonPosition,
  moonRadius,
  PLANETS,
  type Place,
  type PlanetName,
  planet,
  separation,
  shadowOffset,
  shadowRadius,
  sunEcliptic,
  sunPosition,
  sunRadius,
  toHorizontal,
} from "./ephemeris";
import type { Shower, SkyData } from "./feeds";

const MINUTE = 60_000;
const DAY = 86_400_000;
/** About the faintest a comet can be and still be seen without a telescope. */
export const COMET_LIMIT = 6;
const later = (from: Date, ms: number) => new Date(from.getTime() + ms);
/** Signed difference between two angles, from -180 to 180. */
const turn = (from: number, to: number) => ((to - from + 540) % 360) - 180;

/** The Sun and Moon count as up once their top edge shows. */
export const RISE_ALTITUDE = -0.833;
/** Below this the evening Sun turns warm and soft. */
export const GOLDEN_ALTITUDE = 6;
/** Below this the Sun no longer lights the sky at all. */
export const DARK_ALTITUDE = -18;

export interface Crossing {
  kind: "rise" | "set";
  at: Date;
}

/**
 * The next time a body rises or sets, or passes another height you ask for.
 * Null if it does neither for a day.
 */
export function nextCrossing(
  positionAt: (date: Date) => Horizontal,
  now: Date,
  altitude = RISE_ALTITUDE,
): Crossing | null {
  const step = 10 * MINUTE;
  let before = positionAt(now).altitude - altitude;
  for (let i = 1; i <= 150; i++) {
    const after = positionAt(later(now, i * step)).altitude - altitude;
    if (before < 0 !== after < 0) {
      const share = before / (before - after);
      return {
        kind: after > 0 ? "rise" : "set",
        at: later(now, (i - 1 + share) * step),
      };
    }
    before = after;
  }
  return null;
}

/** When the Sun next sinks past a height, or null if it does not for a day. */
export function nextSunDrop(
  place: Place,
  now: Date,
  altitude: number,
): Date | null {
  const positionAt = (date: Date) => sunPosition(place, date);
  let crossing = nextCrossing(positionAt, now, altitude);
  if (crossing?.kind === "rise")
    crossing = nextCrossing(positionAt, later(crossing.at, MINUTE), altitude);
  return crossing?.at ?? null;
}

/** When a Sun that is climbing now will be at its highest. */
export function sunHighest(place: Place, now: Date): Date {
  const height = (at: Date) => sunPosition(place, at).altitude;
  let at = now;
  for (const step of [10 * MINUTE, MINUTE])
    while (height(later(at, step)) > height(at)) at = later(at, step);
  return at;
}

export function moonName(phase: number): string {
  // The named quarters each last about a day.
  const near = (target: number) => Math.abs(phase - target) < 0.017;
  if (phase < 0.017 || phase > 0.983) return "New moon";
  if (near(0.25)) return "First quarter";
  if (near(0.5)) return "Full moon";
  if (near(0.75)) return "Last quarter";
  if (phase < 0.25) return "Waxing crescent";
  if (phase < 0.5) return "Waxing gibbous";
  return phase < 0.75 ? "Waning gibbous" : "Waning crescent";
}

/** How strong each shower is now, from 0 to 1 at its peak. */
export function activeShowers(
  showers: Shower[],
  now: Date,
): { shower: Shower; share: number }[] {
  const { longitude } = sunEcliptic(now);
  return showers
    .map((shower) => {
      const fromPeak = turn(shower.peak, longitude);
      const edge = fromPeak < 0 ? shower.start : shower.end;
      const slope = fromPeak < 0 ? shower.build : shower.fade;
      const left = 1 - Math.abs(fromPeak / turn(shower.peak, edge));
      if (left <= 0) return { shower, share: 0 };
      return {
        shower,
        share: slope ? 10 ** (-slope * Math.abs(fromPeak)) : left ** 3,
      };
    })
    .filter(({ share }) => share > 0);
}

/** When the Sun next reaches (or last left) a longitude, within half a year. */
function momentOfLongitude(longitude: number, near: Date): Date {
  let at = near;
  for (let i = 0; i < 4; i++)
    at = later(
      at,
      turn(sunEcliptic(at).longitude, longitude) * (365.2422 / 360) * DAY,
    );
  return at;
}

interface Eclipse {
  /** Total, Annular or Partial. */
  kind: string;
  name: string;
  at: Date;
  isNow: boolean;
}

function solarEclipse(place: Place, now: Date): Eclipse | null {
  // Only possible close to new moon.
  if (Math.abs(turn(0, moonPhaseAt(later(now, DAY / 2)) * 360)) > 18)
    return null;
  const look = (at: Date) => {
    const sun = sunPosition(place, at);
    const moon = moonPosition(place, at);
    return {
      at,
      isUp: sun.altitude > 0,
      gap: separation(sun, moon),
      sun: sunRadius(at),
      moon: moonRadius(moon.distance),
    };
  };
  const closest = (from: Date, step: number, count: number) =>
    Array.from({ length: count }, (_, i) => look(later(from, i * step)))
      .filter(({ isUp }) => isUp)
      .sort((a, b) => a.gap - b.gap)[0];
  const rough = closest(now, 10 * MINUTE, 145);
  const best = rough && closest(later(rough.at, -10 * MINUTE), MINUTE / 2, 41);
  if (!best || best.gap > best.sun + best.moon) return null;
  const current = look(now);
  const kind =
    best.gap < best.moon - best.sun
      ? "Total"
      : best.gap < best.sun - best.moon
        ? "Annular"
        : "Partial";
  return {
    kind,
    name: "solar eclipse",
    at: best.at,
    isNow: current.isUp && current.gap < current.sun + current.moon,
  };
}

function lunarEclipse(place: Place, now: Date): Eclipse | null {
  if (Math.abs(turn(180, moonPhaseAt(later(now, DAY / 2)) * 360)) > 18)
    return null;
  const look = (at: Date) => ({
    at,
    isUp: moonPosition(place, at).altitude > 0,
    gap: shadowOffset(at),
    shadow: shadowRadius(at),
    moon: moonRadius(moonEcliptic(at).distance),
  });
  const best = Array.from({ length: 289 }, (_, i) =>
    look(later(now, i * 5 * MINUTE)),
  )
    .filter(({ isUp }) => isUp)
    .sort((a, b) => a.gap - b.gap)[0];
  if (!best || best.gap > best.shadow + best.moon) return null;
  const current = look(now);
  return {
    kind: best.gap < best.shadow - best.moon ? "Total" : "Partial",
    name: "lunar eclipse",
    at: best.at,
    isNow: current.isUp && current.gap < current.shadow + current.moon,
  };
}

/**
 * Tonight, or the coming night if it is day. `ahead` holds what is left of it
 * as moments half an hour apart, `middle` stays put as the night goes by.
 */
function comingNight(place: Place, now: Date): { ahead: Date[]; middle: Date } {
  const step = 30 * MINUTE;
  const isDark = (at: Date) => sunPosition(place, at).altitude < -6;
  const ahead: Date[] = [];
  for (let i = 0; i <= 48; i++) {
    const at = later(now, i * step);
    if (isDark(at)) ahead.push(at);
    else if (ahead.length > 0) break;
  }
  if (ahead.length === 0) return { ahead, middle: later(now, DAY / 2) };
  let start = ahead[0];
  for (let i = 0; i < 48 && isDark(later(start, -step)); i++)
    start = later(start, -step);
  const end = ahead[ahead.length - 1];
  return { ahead, middle: later(start, (end.getTime() - start.getTime()) / 2) };
}

export interface SkyEvent {
  text: string;
  /** What comes first when there is room for one: lower is better. */
  rank: number;
  /** Worth saying by day too: it is about the Sun, or has its own time. */
  isForDay: boolean;
}

export interface Almanac {
  /** The most interesting things about today and tonight, best first. */
  events: SkyEvent[];
  /** Planets you can see tonight, brightest first. */
  planets: PlanetName[];
}

/** High enough to clear rooftops and haze. */
const CLEAR = 10;
/** Kilometres to a full moon that is close enough to be called super. */
export const SUPERMOON = 361_000;

export function almanac({
  place,
  now,
  timezone,
  sky,
}: {
  place: Place;
  now: Date;
  timezone: string;
  sky: SkyData;
}): Almanac {
  const events: SkyEvent[] = [];
  const add = (rank: number, text: string, isForDay = false) =>
    // Names of two, such as Puppid–Velid, are joined by this longer dash.
    events.push({ rank, text: text.replaceAll("-", "–"), isForDay });
  const today = dateInTimezone(timezone, now);
  const daysAway = (at: Date) => {
    const { year, month, day } = dateInTimezone(timezone, at);
    return (
      (Date.UTC(year, month - 1, day) -
        Date.UTC(today.year, today.month - 1, today.day)) /
      DAY
    );
  };
  const { ahead: night, middle: midnight } = comingNight(place, now);
  const isTonight = (at: Date) =>
    Math.abs(at.getTime() - midnight.getTime()) < DAY / 2;
  /** Highest a fixed point among the stars gets during the night. */
  const highest = (point: Equatorial) =>
    Math.max(
      -90,
      ...night.map((at) => toHorizontal(point, place, at).altitude),
    );

  const eclipses = [solarEclipse(place, now), lunarEclipse(place, now)];
  for (const eclipse of eclipses)
    if (eclipse) {
      const { kind, name, at, isNow } = eclipse;
      const isPast = isNow && at.getTime() - now.getTime() < MINUTE;
      const time = formatTime(at, timezone);
      add(
        0,
        isPast
          ? `${kind} ${name} under way`
          : isNow
            ? `${name[0].toUpperCase()}${name.slice(1)} peaks at ${time}`
            : `${kind} ${name} at ${time}`,
        name === "solar eclipse",
      );
    }

  const visible = sky.showers.filter((shower) => highest(shower) > CLEAR);
  const visibleShowers = visible.map((shower) => ({
    shower,
    at: momentOfLongitude(shower.peak, now),
  }));
  for (const { shower, at } of visibleShowers)
    if (isTonight(at) && shower.hourly >= 10)
      add(
        1,
        // The longest names leave no room for the number.
        shower.name.length > 18
          ? `${shower.name} meteors at their peak`
          : `${shower.name} meteors at their peak, up to ${shower.hourly} an hour`,
      );

  for (const { shower, share } of activeShowers(visible, midnight)) {
    const at = momentOfLongitude(shower.peak, now);
    if (!isTonight(at) && shower.hourly * share >= 15)
      add(
        6,
        `${shower.name} meteors, ${at < midnight ? "just past" : "nearing"} their peak`,
      );
  }

  // Solstices and equinoxes fall where the Sun's longitude is a quarter turn.
  const startOfDay = momentInTimezone(today, 0, timezone);
  const quarter = (at: Date) => Math.floor(sunEcliptic(at).longitude / 90);
  const season = quarter(later(startOfDay, DAY));
  if (season !== quarter(startOfDay)) {
    const isSummer = (season === 1) === place.latitude >= 0;
    add(
      3,
      season % 2 === 0
        ? "Equinox: nearly equal day and night"
        : `${isSummer ? "Longest" : "Shortest"} day of the year`,
      true,
    );
  }

  const comets = sky.comets
    .map((orbit) => ({ orbit, ...comet(orbit, midnight) }))
    .filter((c) => c.magnitude < COMET_LIMIT && highest(c) > CLEAR)
    .sort((a, b) => a.magnitude - b.magnitude);
  if (comets[0]) add(4, `Comet ${comets[0].orbit.name} may be in view`);

  const flyby = sky.flybys
    .filter(({ at }) => isTonight(new Date(at)))
    .sort((a, b) => a.moonDistances - b.moonDistances)[0];
  if (flyby)
    add(
      7,
      flyby.moonDistances < 1
        ? `A ${flyby.metres} m asteroid passes closer than the Moon`
        : `Asteroid passes ${flyby.moonDistances} times as far as the Moon`,
    );

  const planets = PLANETS.map((name) => planet(name, midnight))
    .filter((p) => p.magnitude < 2 && highest(p) > CLEAR)
    .sort((a, b) => a.magnitude - b.magnitude);
  for (const p of planets) {
    const gap = night
      .map((at) => ({
        moon: moonPosition(place, at),
        planet: toHorizontal(p, place, at),
      }))
      .filter(({ moon, planet }) => moon.altitude > 5 && planet.altitude > 5)
      .map(({ moon, planet }) => separation(moon, planet));
    if (Math.min(...gap) < 5) add(2, `The Moon is close to ${p.name}`);
    if (
      ["Mars", "Jupiter", "Saturn"].includes(p.name) &&
      Math.abs(turn(180, elongation(p, midnight))) < 0.6
    )
      add(5, `${p.name} is at its brightest, opposite the Sun`);
  }
  planets.forEach((a, i) => {
    for (const b of planets.slice(i + 1))
      if (
        separation(
          toHorizontal(a, place, midnight),
          toHorizontal(b, place, midnight),
        ) < 2.5
      )
        add(2, `${a.name} and ${b.name} are side by side`);
  });

  const next = visibleShowers
    .filter(({ shower, at }) => {
      const days = daysAway(at);
      return shower.hourly >= 15 && !isTonight(at) && days > 0 && days <= 14;
    })
    .sort((a, b) => a.at.getTime() - b.at.getTime())[0];
  if (next) {
    const days = daysAway(next.at);
    add(
      8,
      `${next.shower.name} meteors peak ${days === 1 ? "tomorrow" : `in ${days} days`}`,
    );
  }

  events.sort((a, b) => a.rank - b.rank);
  return { events, planets: planets.map((p) => p.name) };
}
