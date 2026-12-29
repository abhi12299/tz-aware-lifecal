import {
  activeShowers,
  almanac,
  COMET_LIMIT,
  DARK_ALTITUDE,
  GOLDEN_ALTITUDE,
  moonName,
  nextCrossing,
  nextSunDrop,
  RISE_ALTITUDE,
  SUPERMOON,
  sunHighest,
} from "@/lib/astronomy/almanac";
import {
  bearing,
  comet,
  galactic,
  type Horizontal,
  moonNorth,
  moonPhaseAt,
  moonPosition,
  moonRadius,
  PLANETS,
  planet,
  planetTilt,
  separation,
  shadowBearing,
  shadowOffset,
  shadowRadius,
  sunPosition,
  sunRadius,
  toHorizontal,
  travel,
} from "@/lib/astronomy/ephemeris";
import {
  formatTime,
  minutesInTimezone,
  momentInTimezone,
} from "@/lib/calendar/date";
import { hoursOfLight, moonlight } from "@/lib/calendar/sky";
import { formatTemperature, weatherAt } from "@/lib/weather/forecast";
import { behindClock } from "./clock";
import { drawLand } from "./land";
import { spanOf } from "./land/near";
import { lightAt, mixLight } from "./landscape";
import { moonPicture } from "./moon-disc";
import { ease } from "./noise";
import { drawOccasion, isLate, occasionOf, placeOf } from "./occasion";
import type { Firework } from "./occasion/fireworks";
import type { Lantern } from "./occasion/lanterns";
import { drawPlanet, planetReach } from "./planets";
import { sunPicture } from "./sun-disc";
import {
  channels,
  clamp,
  colorAt,
  mix,
  n,
  seededRandom,
  text,
  textWidth,
  valueAt,
  WIDTH,
  whiteOn,
} from "./svg";
import type { Design, DesignContext } from "./types";
import {
  type Box,
  drawWeather,
  lightUnder,
  mistIn,
  throughHaze,
} from "./weather";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const RAD = Math.PI / 180;

/** The horizon, as a share of the height. */
const HORIZON = 0.665;
/** Widgets sit under the clock down to here. Nothing bright goes above it. */
const WIDGETS = 0.335;

/**
 * How big one degree of Sun or Moon is drawn: about 25 times life size.
 * Both use it, so they match each other, and grow and shrink with distance.
 */
const DISC = 228;
/** How gently their paths turn in at the sides of the screen. */
const BEND = 60;
/** Room below the widgets for the Sun or Moon when it is right overhead. */
const OVERHEAD = 68;
/** Room kept at the sides of the screen. */
const EDGE = 24;
/** The glow over a Sun near the horizon, as [distance, opacity]. */
const DUSK: [number, number][] = [
  [0, 0.75],
  [0.5, 0.25],
  [1, 0],
];
/** The light close around the Sun, likewise. */
const HALO: [number, number][] = [
  [0.2, 0.85],
  [0.3, 0.42],
  [0.5, 0.15],
  [1, 0],
];
/** The least contrast between a name and the sky without its clouds. */
const READABLE = 4;
/** Where rain, snow and mist end and the words begin. */
const WORDS = 0.7;

/** Shade over the land, so that the words stand out. It eases in unseen. */
const SCRIM_TOP = 0.64;
const SCRIM = [
  [0, 0],
  [0.06, 0.07],
  [0.12, 0.24],
  [0.18, 0.48],
  [0.24, 0.68],
  [0.3, 0.8],
  [0.4, 0.86],
  [1, 0.92],
];

/** Sizes of the words, from the first thing to read to the last. */
const LEAD = 40;
const KEY = 36;
const EVENT = 33;
const MORE = 32;
const PLANET_NAME = 30;
const STAR_NAME = 28;
/** Room for a line of its own, and for each of the two columns. */
const LINE = 850;
const COLUMN = 395;

/** Where the lines of words sit, as shares of the height. */
const ROWS = {
  tall: {
    lead: 0.731,
    leadWithNews: 0.722,
    news: 0.745,
    columns: [0.776, 0.799],
    closing: [0.832, 0.855],
    alone: 0.838,
    withoutWeather: 0.018,
  },
  // Older iPhones have wide, short screens, so lines need more of the height.
  short: {
    lead: 0.72,
    leadWithNews: 0.711,
    news: 0.735,
    columns: [0.764, 0.787],
    closing: [0.826, 0.849],
    alone: 0.834,
    withoutWeather: 0.014,
  },
};

/** Sun height to a place in the day's light, before and after noon. */
const MORNING = [
  [-18, -0.15],
  [-8, -0.05],
  [-3, 0],
  [2, 0.03],
  [8, 0.09],
  [18, 0.16],
  [40, 0.35],
  [90, 0.46],
];
const EVENING = [
  [-18, 1.15],
  [-9, 1.03],
  [-5, 0.97],
  [0, 0.9],
  [4, 0.85],
  [10, 0.76],
  [18, 0.66],
  [40, 0.55],
  [90, 0.46],
];

function along(stops: number[][], x: number): number {
  const next = stops.findIndex(([at]) => at >= x);
  if (next === 0) return stops[0][1];
  if (next === -1) return stops[stops.length - 1][1];
  const [a, from] = stops[next - 1];
  const [b, to] = stops[next];
  return from + ((x - a) / (b - a)) * (to - from);
}

function starColor(bv: number): string {
  if (bv < 0) return "#c9daff";
  if (bv < 0.4) return "#ffffff";
  if (bv < 0.9) return "#fff3dc";
  return bv < 1.4 ? "#ffdfb8" : "#ffc79e";
}

interface Point {
  x: number;
  y: number;
}

/** How far a point is from a line between two others. */
function gapTo(p: Point, from: Point, to: Point): number {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const share = clamp(
    ((p.x - from.x) * dx + (p.y - from.y) * dy) / (dx * dx + dy * dy || 1),
    0,
    1,
  );
  return Math.hypot(p.x - from.x - dx * share, p.y - from.y - dy * share);
}

/** How light a colour looks, from 0 to 1. */
function brightness(hex: string): number {
  const [r, g, b] = channels(hex).map((value) => (value / 255) ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The Moon's phase in words, and how much of it is lit if that adds anything. */
function moonLabel(phase: number, distance: number): string {
  const percent = Math.round(moonlight(phase) * 100);
  if (percent === 0) return "New moon";
  const name = percent === 100 ? "Full moon" : moonName(phase);
  if (name === "Full moon")
    return distance < SUPERMOON ? "Full supermoon" : name;
  return name === "New moon" ? name : `${name}, ${percent}%`;
}

/** The share of a disc of radius `r` behind one of radius `cover`. */
function shareCovered(gap: number, r: number, cover: number): number {
  if (gap >= r + cover) return 0;
  if (gap <= Math.abs(r - cover)) return Math.min(1, (cover / r) ** 2);
  const a = (gap ** 2 + r ** 2 - cover ** 2) / (2 * gap);
  const half = Math.sqrt(r ** 2 - a ** 2);
  const lens =
    r ** 2 * Math.acos(a / r) -
    a * half +
    cover ** 2 * Math.acos((gap - a) / cover) -
    (gap - a) * half;
  return lens / (Math.PI * r ** 2);
}

const isIn = ({ x, y }: Point, [left, top, right, bottom]: Box) =>
  x > left && x < right && y > top && y < bottom;

const isTouching = (a: Box, b: Box, room: number) =>
  a[2] + room > b[0] &&
  a[0] - room < b[2] &&
  a[3] + room > b[1] &&
  a[1] - room < b[3];

/** Finds room for names, clear of each other and of everything in the sky. */
class Labels {
  private taken: Box[] = [];
  readonly boxes: Box[] = [];
  readonly drawn: string[] = [];

  /** Whether that part of the sky is on the screen and above the land. */
  private isOpen: (box: Box) => boolean;
  /** How much starlight is in the way there. */
  private crowding: (box: Box) => number;

  /** How far names keep from the sides. */
  private sides: number;

  constructor(
    isOpen: (box: Box) => boolean,
    crowding: (box: Box) => number,
    sides: number,
  ) {
    this.isOpen = isOpen;
    this.crowding = crowding;
    this.sides = sides;
  }

  block({ x, y }: Point, radius: number) {
    this.taken.push([x - radius, y - radius, x + radius, y + radius]);
  }

  /**
   * Tries right, left, below, above and further up, and takes the nearest
   * place with few stars. Gives up if there is no room, or if `most` stars are too many.
   */
  add(
    value: string,
    { x, y }: Point,
    [wide, tall]: [number, number],
    size: number,
    fill: string,
    most = Number.POSITIVE_INFINITY,
  ) {
    const width = textWidth(value, size);
    const [below, above] = [y + tall + size * 0.8, y - tall - size * 0.25];
    // Near the side of the screen, a name above or below shifts inward.
    const from = this.sides + 11;
    const centred = clamp(x - width / 2, from, WIDTH - from - width);
    // Places in order of how plainly the name belongs to the thing. A step
    // further costs about as much as one faint star behind the letters.
    const spots: [left: number, baseline: number, cost: number][] = [
      [x + wide, y + size * 0.35, 0],
      [x - wide - width, y + size * 0.35, 0],
      [centred, below, 1],
      [centred, above, 1],
      [x + wide * 0.7, above, 2],
      [x - wide * 0.7 - width, above, 2],
      [centred, above - size, 100],
      [x + wide * 0.7, above - size, 100],
      [x - wide * 0.7 - width, above - size, 100],
    ];
    const free = spots
      .map(([left, baseline, cost]) => {
        const box: Box = [
          left - 10,
          baseline - size * 0.76 - 6,
          left + width + 10,
          baseline + size * 0.22 + 6,
        ];
        const crowd = this.crowding(box);
        return { left, baseline, box, crowd, cost: cost + crowd };
      })
      .filter(
        ({ box, crowd }) =>
          crowd <= most &&
          this.isOpen(box) &&
          this.taken.every((other) => !isTouching(box, other, 0)) &&
          // Two names close together would read as one.
          this.boxes.every((other) => !isTouching(box, other, size * 0.7)),
      )
      .sort((a, b) => a.cost - b.cost)[0];
    if (!free) return false;
    this.taken.push(free.box);
    this.boxes.push(free.box);
    this.drawn.push(
      text([{ value, fill }], {
        x: free.left,
        y: free.baseline,
        size,
        align: "start",
      }),
    );
    return true;
  }
}

/** Something in the sky, and where it is at the moments that were asked for. */
export interface Passing {
  radius: number;
  places: Point[];
  isSun?: boolean;
}
interface Front {
  hides: (point: Point) => boolean;
  /** The room it takes, for names and for what flies. */
  boxes: Box[];
  /** From side to side, what of it stands tall. */
  tall: { from: number; to: number }[];
}

/** What another design can put in place of the land and the words. */
export interface Staging {
  land?: typeof drawLand;
  /** Off for a design that says it all in the picture. */
  hasWords?: boolean;
  /**
   * Something that stands before the sky, which lines and names keep off. It
   * can be told first where the Sun, the Moon and the planets are, from where
   * to where a place close to us goes, and the room that a landmark takes, to
   * stand clear of them. A place that can still be on either side has two.
   */
  front?:
    | Front
    | ((
        bodies: Passing[],
        close: { from: number; to: number }[],
        landmark: Box | null,
      ) => Front | undefined);
  /** When that has to stand clear of them, or else it is only now. */
  moments?: Date[];
  /** How far names and planets keep from the sides of the picture. */
  sides?: number;
}

export const live: Design = {
  name: "Live sky",
  description:
    "The sky above you: Sun, Moon, planets and stars where they really are, with the weather outside.",
  needs: ["stars", "weather", "land"],
  draw: (context) => drawSky(context).svg,
};

/**
 * The real sky at one moment and place, looking toward the equator: south from
 * the northern half of the world, north from the southern half. The horizon
 * runs behind the ridges, straight up is just under the clock, and the sky
 * beyond that carries on up behind it.
 */
export function drawSky(
  context: DesignContext,
  {
    land: layLand = drawLand,
    hasWords = true,
    front: inFront,
    moments = [context.now],
    sides = EDGE,
  }: Staging = {},
): { svg: string; fireworks: Firework[]; lanterns: Lantern[] } {
  const { height, scale, year, day, month, dayOfYear } = context;
  const { latitude, longitude, now, timezone, sky, motion, uid } = context;
  const { forecast, terrain, drawings = {} } = context;
  const place = { latitude, longitude };
  const at = (minutes: number) => new Date(now.getTime() + minutes * MINUTE);

  const horizon = height * HORIZON;
  const ceiling = height * WIDGETS;
  const perDegree = (horizon - ceiling - OVERHEAD) / 90;
  const facing = latitude >= 0 ? 180 : 0;
  const across = ({ altitude, azimuth }: Horizontal) =>
    500 + 450 * Math.cos(altitude * RAD) * Math.sin((azimuth - facing) * RAD);
  const project = (h: Horizontal): Point => ({
    x: across(h),
    y: horizon - h.altitude * perDegree,
  });
  /** The Sun and Moon are big enough to run off the sides, so they ease off. */
  const projectDisc =
    (radius: number) =>
    (h: Horizontal): Point => {
      const { x, y } = project(h);
      const room = 500 - radius - sides - BEND;
      const past = Math.abs(x - 500) - room;
      if (past <= 0) return { x, y };
      const eased = room + BEND * Math.tanh(past / BEND);
      return { x: 500 + Math.sign(x - 500) * eased, y };
    };
  /** Unlike the Sun and Moon, stars behind you carry on past straight up. */
  const projectStar = (h: Horizontal, softness = 0.12) => {
    const ahead = Math.cos((h.azimuth - facing) * RAD);
    const isAhead = ahead >= 0;
    return {
      x: across(h),
      y: horizon - (isAhead ? h.altitude : 180 - h.altitude) * perDegree,
      isAhead,
      // The two halves only join up overhead, so low down they fade out
      // along the seam between them, due east and west.
      fade: clamp(
        Math.max(
          (Math.abs(ahead) * Math.cos(h.altitude * RAD)) / softness,
          (h.altitude - 74) / 10,
        ),
        0,
        1,
      ),
    };
  };

  const sun = sunPosition(place, now);
  const moon = moonPosition(place, now);
  const phase = moonPhaseAt(now);
  const isRising = sunPosition(place, at(10)).altitude > sun.altitude;

  // The Sun and Moon are drawn far bigger than life, so an eclipse has to be
  // measured from the real ones.
  const gap = separation(sun, moon);
  const sunSize = sunRadius(now);
  const moonSize = moonRadius(moon.distance);
  const sunDisc = sunSize * DISC;
  const moonDisc = moonSize * DISC;
  const isSolarEclipse = gap < sunSize + moonSize;
  const isTotality = gap < moonSize - sunSize && sun.altitude > 0;
  const shadow = { offset: shadowOffset(now), radius: shadowRadius(now) };
  const shaded = clamp(
    (shadow.radius + moonSize - shadow.offset) / (2 * moonSize),
    0,
    1,
  );
  const isLunarEclipse = shaded > 0;
  const covered = isSolarEclipse ? shareCovered(gap, sunSize, moonSize) : 0;

  const weather = forecast ? weatherAt(forecast, now, timezone) : null;
  const cover = weather?.cover ?? 0;
  const usualLight = lightAt(along(isRising ? MORNING : EVENING, sun.altitude));
  // Day turns to dusk only in the last minutes before the Sun is covered.
  const openLight =
    covered > 0 && sun.altitude > 0
      ? mixLight(
          usualLight,
          lightAt(1.04),
          isTotality ? 1 : 0.72 * ease(0.8, 1, covered),
        )
      : usualLight;
  const light = weather ? lightUnder(openLight, weather) : openLight;
  const darkness = isTotality ? 0.7 : clamp((-sun.altitude - 5) / 9, 0, 1);
  const isMoonUp = moon.altitude > -2;
  const moonWash = isMoonUp ? moonlight(phase) * (1 - shaded) : 0;
  const starlight = darkness * (1 - 0.45 * moonWash) * (1 - 0.15 * cover);

  const skyAt = (y: number) =>
    colorAt(
      [
        [0.08, light.high],
        [0.42, light.middle],
        [0.66, light.low],
      ],
      y / height,
    );
  const defs: string[] = [];
  const projectSun = projectDisc(sunDisc);
  const projectMoon = projectDisc(moonDisc);
  const sunAt = projectSun(sun);
  const moonAt = projectMoon(moon);
  const isSunDrawn = sun.altitude > -6;

  // Next to a Sun that is up, a new Moon cannot be seen, and would cover it.
  const isClearOfSun =
    sun.altitude > 0
      ? Math.hypot(moonAt.x - sunAt.x, moonAt.y - sunAt.y) >
        sunDisc + moonDisc + 8
      : gap > 8;
  const isMoonDrawn = isMoonUp && (isClearOfSun || isLunarEclipse);
  const toward = ({ altitude, azimuth }: Horizontal) => ({
    right: Math.cos(altitude * RAD) * Math.sin((azimuth - facing) * RAD),
    up: Math.sin(altitude * RAD),
    away: Math.cos(altitude * RAD) * Math.cos((azimuth - facing) * RAD),
  });
  const mist = weather && mistIn(weather, light, darkness);
  const minute = minutesInTimezone(timezone, now);
  const moment = { altitude: sun.altitude, minute, weather };
  const occasion = occasionOf(context, moment);
  const rows = height < 1950 ? ROWS.short : ROWS.tall;
  const lead = weather
    ? `${weather.name}, ${formatTemperature(weather.celsius, timezone)}`
    : "";
  const nearPlace = occasion && placeOf(drawings, occasion, moment);
  const land = layLand({
    height,
    scale,
    light,
    terrain,
    latitude,
    longitude,
    darkness,
    gloom: weather?.isFoggy
      ? 0.5
      : weather?.falling && weather.falling !== "snow"
        ? weather.strength
        : 0,
    haze: mist?.strength ?? 0,
    airColor: mist?.color ?? null,
    isSnowing: weather?.falling === "snow",
    sun: {
      ...toward(sun),
      x: sunAt.x,
      color: light.sun,
      strength: isTotality ? 0 : (1 - covered) * (1 - 0.75 * cover),
    },
    moon:
      isMoonDrawn && moon.altitude > 0
        ? {
            ...toward(moon),
            x: moonAt.x,
            color: "#cfdcff",
            strength: 0.62 * moonWash * darkness * (1 - 0.7 * cover),
          }
        : null,
    hour: minute / 60,
    day: dayOfYear,
    hasOccasion: occasion !== null,
    near: nearPlace,
    words:
      hasWords && weather
        ? {
            right: 500 + textWidth(lead, LEAD) / 2,
            top:
              (weather.news ? rows.leadWithNews : rows.lead) * height -
              0.76 * LEAD,
          }
        : null,
    isLate: occasion !== null && isLate(drawings, occasion),
    motion,
    uid,
  });
  // The drawn discs hide some of the sky, so smaller things step aside.
  const discs: (Point & { radius: number })[] = [];
  if (isSunDrawn) discs.push({ ...sunAt, radius: sunDisc });
  if (isMoonDrawn) discs.push({ ...moonAt, radius: moonDisc });
  /** Beside a landmark that it would be behind, but not out of a hill. */
  const stepOut = ({ x, y }: Point, reach: number): Point | null => {
    if (!land.landmark) return null;
    const [from, to] = land.landmark;
    const spots = [from - reach - 6, to + reach + 6]
      .filter((side) => Math.abs(side - x) < (to - from) / 2 + 2 * reach + 9)
      .sort((a, b) => Math.abs(a - x) - Math.abs(b - x));
    for (const side of spots)
      if (
        side > sides + reach &&
        side < WIDTH - sides - reach &&
        y <= land.skyline(side - reach, side + reach) - reach - 6 &&
        discs.every(
          (d) => Math.hypot(side - d.x, y - d.y) >= d.radius + reach + 9.9,
        )
      )
        return { x: side, y };
    return null;
  };
  /** Lines and dots would look like a part of it if they touched it. */
  const isByLandmark = ({ x, y }: Point) =>
    land.landmark !== null &&
    x > land.landmark[0] - 8 &&
    x < land.landmark[1] + 8 &&
    y > land.skyline(x - 8, x + 8) - 8;
  /**
   * The nearest place where something small can be seen whole: on the
   * screen, above the land and beside the discs. Null if it is behind a hill.
   */
  const settle = (point: Point, reach: number): Point | null => {
    const x = clamp(point.x, sides + reach, WIDTH - sides - reach);
    const floor = land.skyline(x - reach, x + reach) - reach - 6;
    if (point.y - floor > 2 * reach) return stepOut({ x, y: point.y }, reach);
    const start = { x, y: Math.min(point.y, floor) };
    const isClear = (p: Point) =>
      p.x >= sides + reach &&
      p.x <= WIDTH - sides - reach &&
      p.y >= ceiling + reach &&
      p.y <= land.skyline(p.x - reach, p.x + reach) - reach - 6 &&
      discs.every(
        (d) => Math.hypot(p.x - d.x, p.y - d.y) >= d.radius + reach + 9.9,
      );
    if (isClear(start)) return start;
    const near = discs
      .map((d) => ({ ...d, away: Math.hypot(x - d.x, start.y - d.y) }))
      .sort((a, b) => a.away - a.radius - (b.away - b.radius));
    for (const disc of near) {
      const straight = Math.atan2(start.y - disc.y, start.x - disc.x);
      const far = disc.radius + reach + 10;
      for (let i = 0; i < 24; i++) {
        const angle =
          straight + Math.ceil(i / 2) * (i % 2 ? 1 : -1) * (Math.PI / 12);
        const beside = {
          x: disc.x + Math.cos(angle) * far,
          y: disc.y + Math.sin(angle) * far,
        };
        if (isClear(beside)) return beside;
      }
    }
    return null;
  };
  const isBehindMoon = ({ x, y }: Point) =>
    isMoonDrawn && Math.hypot(x - moonAt.x, y - moonAt.y) < moonDisc + 3;

  /** Bright planets come out while the sky is still light. */
  const outAt = (magnitude: number, altitude: number) => {
    const limit = magnitude < -3.5 ? 1 : magnitude < -1.5 ? -3 : -6;
    return clamp((limit - altitude) / 3, 0, 1);
  };
  // Places for everything first, then their names, then the lines between
  // the stars, so that nothing runs through anything else.
  const planets = PLANETS.map((name) => planet(name, now))
    .sort((a, b) => a.magnitude - b.magnitude)
    .flatMap((p) => {
      const h = toHorizontal(p, place, now);
      const show = isTotality
        ? Number(p.magnitude < 0)
        : outAt(p.magnitude, sun.altitude);
      if (h.altitude < 0 || p.magnitude > 2 || show < 0.1) return [];
      const reach = planetReach(p.name);
      const spot = settle(project(h), reach);
      if (!spot) return [];
      discs.push({ ...spot, radius: reach });
      return [{ ...p, ...spot, h, show, reach }];
    });
  const comets = sky.comets
    .map((orbit) => ({ orbit, ...comet(orbit, now) }))
    .filter(({ magnitude }) => magnitude < COMET_LIMIT)
    .flatMap((c) => {
      const h = toHorizontal(c, place, now);
      if (h.altitude < 0 || starlight < 0.2) return [];
      const spot = settle(project(h), 8);
      if (!spot) return [];
      discs.push({ ...spot, radius: 8 });
      return [{ ...c, ...spot, h }];
    });
  /** Where all of them go by at the moments that were asked for. */
  const passing = (): Passing[] => {
    const suns = moments.map((when) => sunPosition(place, when));
    const moons = moments.map((when) => moonPosition(place, when));
    const ways: Passing[] = [
      {
        isSun: true,
        radius: sunDisc,
        places: suns.filter((h) => h.altitude > -6).map(projectSun),
      },
      {
        radius: moonDisc,
        places: moons
          .filter((h) => h.altitude > -2 && (isClearOfSun || isLunarEclipse))
          .map(projectMoon),
      },
      ...PLANETS.map((name) => {
        const radius = planetReach(name);
        const places = moments.flatMap((when, i): Point[] => {
          const p = planet(name, when);
          const h = toHorizontal(p, place, when);
          if (h.altitude < 0 || p.magnitude > 2) return [];
          if (outAt(p.magnitude, suns[i].altitude) < 0.1) return [];
          const at = project(h);
          const x = clamp(at.x, sides + radius, WIDTH - sides - radius);
          const floor = land.skyline(x - radius, x + radius) - radius - 6;
          if (at.y - floor > 2 * radius) return [];
          return [{ x, y: Math.min(at.y, floor) }];
        });
        return { radius, places };
      }),
      ...comets.map(({ x, y }) => ({ radius: 8, places: [{ x, y }] })),
    ];
    return ways.filter(({ places }) => places.length > 0);
  };
  /** Where a place close to us is, or on which two sides it can be. */
  const closeTo = () => {
    if (land.spots?.near) return [spanOf(land.spots.near)];
    if (!nearPlace || !land.spots?.isHome) return [];
    return [false, true].map((isFlipped) =>
      spanOf({ place: nearPlace, isFlipped }),
    );
  };
  const front =
    typeof inFront === "function"
      ? inFront(
          passing(),
          closeTo(),
          land.landmark && [
            land.landmark[0],
            land.skyline(...land.landmark),
            land.landmark[1],
            horizon,
          ],
        )
      : inFront;
  const stars = starlight > 0.02 ? readStars() : null;

  function readStars() {
    const points = sky.starList.stars.map(([ra, dec, magnitude, bv]) => {
      const h = toHorizontal({ ra, dec }, place, now);
      const p = projectStar(h);
      const isSeen = h.altitude >= 0 && p.y > -10 && p.fade >= 0.05;
      return {
        ...p,
        altitude: h.altitude,
        magnitude,
        color: starColor(bv),
        radius: clamp(4.3 - 0.82 * magnitude, 1.1, 5.4),
        isSeen: isSeen && !isBehindMoon(p),
      };
    });
    const figures = sky.starList.figures.filter(({ lines }) =>
      lines.flat().every((i) => points[i].isAhead && points[i].altitude > 3),
    );
    const links = figures.flatMap(({ lines }) =>
      lines.flatMap((line) =>
        line
          .slice(1)
          .map((i, k): [Point, Point] => [points[line[k]], points[i]]),
      ),
    );
    return { points, figures, links };
  }

  const glowStrength = isTotality
    ? 0
    : clamp(1 - Math.abs(sun.altitude + 3) / 11, 0, 1) * (1 - 0.75 * cover);
  /** The colour behind a name there, but for clouds. */
  const behindAt = ({ x, y }: Point): string => {
    const away = Math.hypot((x - sunAt.x) / 620, (y - horizon + 40) / 330);
    const glowing = mix(
      skyAt(y),
      mix("#ffb27a", "#ff7f6b", clamp(away * 2, 0, 1)),
      valueAt(DUSK, away) * glowStrength,
    );
    const place = y / height;
    const hazy = weather
      ? throughHaze(glowing, weather, { light, darkness, place })
      : glowing;
    const near = Math.hypot(x - sunAt.x, y - sunAt.y) / (sunDisc * 4.6);
    return isSunDrawn && !isTotality
      ? mix(hazy, light.sun, valueAt(HALO, near))
      : hazy;
  };
  /** Whether a name could be read there, at its brightest spot. */
  const isReadable = ([left, , right, bottom]: Box) =>
    whiteOn(behindAt({ x: clamp(sunAt.x, left, right), y: bottom })) >=
    READABLE;

  const labels = new Labels(
    ([left, top, right, bottom]) =>
      left > sides &&
      right < WIDTH - sides &&
      top > ceiling &&
      bottom < land.skyline(left, right) - 6 &&
      !front?.boxes.some((box) =>
        isTouching(box, [left, top, right, bottom], 0),
      ) &&
      isReadable([left, top, right, bottom]),
    (box) =>
      (stars?.points ?? []).reduce(
        (sum, p) => sum + (p.isSeen && isIn(p, box) ? p.radius : 0),
        0,
      ),
    sides,
  );
  for (const disc of discs) labels.block(disc, disc.radius + 4);
  // Nothing can be read against the corona.
  if (isTotality) labels.block(sunAt, sunDisc * 3);
  for (const { name, x, y, reach } of planets)
    labels.add(
      name,
      { x, y },
      [reach + 14, reach + 10],
      PLANET_NAME,
      "#ffffff",
    );
  for (const { orbit, x, y } of comets)
    labels.add(`Comet ${orbit.name}`, { x, y }, [20, 14], STAR_NAME, "#d8f3ff");
  // Whiter while there is still light in the sky.
  const starName = mix("#ffffff", "#b9c7ec", ease(0.5, 1, darkness));
  let named = 0;
  const namedStars: Point[] = [];
  // A name with no stars to go with it yet would only puzzle.
  const figures = starlight > 0.3 ? (stars?.figures ?? []) : [];
  for (const { name, lines } of figures) {
    if (named === 2) break;
    const own = lines.flat().map((i) => stars?.points[i] as Point);
    const [xs, ys] = [own.map((p) => p.x), own.map((p) => p.y)];
    const [left, right] = [Math.min(...xs), Math.max(...xs)];
    const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
    const middle = { x: (left + right) / 2, y: (top + bottom) / 2 };
    if (Math.abs(middle.x - 500) > 360) continue;
    const around: [number, number] = [
      (right - left) / 2 + 14,
      (bottom - top) / 2 + 8,
    ];
    if (!labels.add(name, middle, around, STAR_NAME, starName, 2.5)) continue;
    named++;
    namedStars.push(...own);
  }
  const boxAround = ({ x, y }: Point, radius: number): Box => [
    x - radius,
    y - radius,
    x + radius,
    y + radius,
  ];
  /** Names, and all that is drawn as a disc. */
  const taken = [
    ...labels.boxes,
    ...discs.map((disc) => boxAround(disc, disc.radius)),
  ];
  land.putNear([
    ...taken,
    ...namedStars.map((star) => boxAround(star, 4)),
    // A little of a place may go behind what stands in front. Behind the middle
    // of that it would be lost, so this counts as much as three names.
    ...(front?.tall ?? []).flatMap(({ from, to }): Box[] => {
      const edge = Math.min(40, (to - from) / 3);
      return Array(3).fill([from + edge, 0, to - edge, height]);
    }),
  ]);
  const isCovered = (p: Point) =>
    isBehindMoon(p) ||
    isByLandmark(p) ||
    front?.hides(p) ||
    labels.boxes.some((box) => isIn(p, box));

  /** A straight line, less the parts behind the Moon or a name. */
  const lineAround = (from: Point, to: Point): string => {
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 3);
    let path = "";
    let start: Point | null = null;
    let last = from;
    for (let i = 0; i <= steps; i++) {
      const share = i / (steps || 1);
      const p = {
        x: from.x + (to.x - from.x) * share,
        y: from.y + (to.y - from.y) * share,
      };
      const isOpen = !isCovered(p);
      if (isOpen) start ??= p;
      if (start && (!isOpen || i === steps)) {
        path += `M${n(start.x)} ${n(start.y)}L${n(last.x)} ${n(last.y)}`;
        start = null;
      }
      last = p;
    }
    return path;
  };

  const starLayer = () => {
    if (!stars) return "";
    const dots = stars.points.map((p, i) => {
      // One that touches the outline of what stands in front looks stuck to it.
      if (!p.isSeen || front?.hides(p)) return "";
      const opacity =
        p.fade *
        clamp(1.15 - p.magnitude * 0.13, 0.5, 1) *
        (1 - 0.65 * behindClock(p.x, p.y, height));
      const twinkle =
        motion && p.magnitude < 1.3
          ? ` class="${uid}star" style="animation-delay:${(i % 9) * 380}ms"`
          : "";
      return `<circle${twinkle} cx="${n(p.x)}" cy="${n(p.y)}" r="${n(p.radius)}" fill="${p.color}" fill-opacity="${n(opacity)}"/>`;
    });
    const lines = stars.links.map(([from, to]) => lineAround(from, to));
    return `<g opacity="${n(starlight)}"><path d="${lines.join("")}" fill="none" stroke="#a9bdf0" stroke-opacity=".26" stroke-width="1.6"/>${dots.join("")}</g>`;
  };

  const milkyWay = () => {
    const step = 4;
    const spots = Array.from({ length: 360 / step }, (_, i) => {
      const l = i * step;
      const h = toHorizontal(galactic(l), place, now);
      const p = projectStar(h, 0.45);
      if (h.altitude < -8 || p.y < -80) return "";
      // Brightest toward the middle of the galaxy, in Sagittarius.
      const fromCore = Math.min(l, 360 - l);
      const glow = 0.08 + 0.13 * Math.exp(-((fromCore / 45) ** 2));
      const size = 76 + 50 * Math.exp(-((fromCore / 32) ** 2));
      return `<circle cx="${n(p.x)}" cy="${n(p.y)}" r="${n(size)}" fill-opacity="${n(glow * p.fade)}"/>`;
    }).join("");
    defs.push(
      `<radialGradient id="${uid}milk"><stop offset="0" stop-color="#cdd3f5" stop-opacity=".8"/><stop offset="1" stop-color="#9aa6e0" stop-opacity="0"/></radialGradient>`,
    );
    const visible =
      clamp((-sun.altitude - 12) / 5, 0, 1) *
      (1 - moonWash) *
      (1 - 0.6 * cover);
    return visible > 0.05
      ? `<g fill="url(#${uid}milk)" opacity="${n(visible)}">${spots}</g>`
      : "";
  };

  /** Dots along the way a body crosses the sky, brighter where it has been. */
  const trail = (
    positionAt: (date: Date) => Horizontal,
    from: Date,
    strength: number,
    toPoint = project,
  ) => {
    const done: Point[][] = [];
    const ahead: Point[][] = [];
    let open: Point[] | null = null;
    let wasBefore = true;
    for (let i = 0; i <= 288; i++) {
      const moment = new Date(from.getTime() + i * 5 * MINUTE);
      const h = positionAt(moment);
      const p = toPoint(h);
      const isBefore = moment <= now;
      const isBitten =
        isSolarEclipse &&
        Math.hypot(p.x - sunAt.x, p.y - sunAt.y) < sunDisc + 5;
      if (
        h.altitude < 0 ||
        p.y > land.skyline(p.x) ||
        isBitten ||
        isCovered(p)
      ) {
        open = null;
        continue;
      }
      if (!open || isBefore !== wasBefore) {
        open = open ? [open[open.length - 1]] : [];
        (isBefore ? done : ahead).push(open);
      }
      open.push(p);
      wasBefore = isBefore;
    }
    // A dot or two between the hills says nothing.
    const isLong = (points: Point[]) =>
      points.length > 1 &&
      Math.hypot(
        points[0].x - points[points.length - 1].x,
        points[0].y - points[points.length - 1].y,
      ) > 45;
    const all = [...done, ...ahead].filter(isLong).flat();
    if (all.length === 0) return "";
    // White dots would be lost against a pale blue sky. In a warm one they
    // look like part of the light.
    const above = skyAt(Math.min(...all.map((p) => p.y)));
    const [red, , blue] = channels(above);
    const isPale = blue > red && brightness(above) > 0.3;
    const line = (parts: Point[][], opacity: number) =>
      parts
        .filter(isLong)
        .map(
          (points) =>
            `<path d="M${points.map((p) => `${n(p.x)} ${n(p.y)}`).join("L")}" stroke-opacity="${n(opacity)}"/>`,
        )
        .join("");
    return `<g fill="none" stroke="${isPale ? light.near : "#fff"}" stroke-width="3" stroke-linecap="round" stroke-dasharray="0.1 15">${line(done, isPale ? 0.5 : strength)}${line(ahead, isPale ? 0.28 : strength * 0.55)}</g>`;
  };

  /** Moves a drawing along its true path over the last three hours. */
  const arrive = (
    name: string,
    positionAt: (date: Date) => Horizontal,
    end: Point,
    toPoint = project,
  ) =>
    `.${uid}${name}{animation:${uid}${name} 3s cubic-bezier(.3,.1,.2,1) both}@keyframes ${uid}${name}{${Array.from(
      { length: 10 },
      (_, i) => {
        const p = toPoint(positionAt(at((i / 9 - 1) * 180)));
        return `${n((i / 9) * 100)}%{transform:translate(${n(p.x - end.x)}px,${n(p.y - end.y)}px)}`;
      },
    ).join("")}}`;

  /** Puts a picture made of the phone's own pixels in the drawing. */
  const drawPicture = (
    name: string,
    middle: Point,
    { size, link }: { size: number; link: string },
  ): string => {
    const [left, top] = [middle.x, middle.y].map(
      (value) => Math.round(value * scale - size / 2) / scale,
    );
    const box = `x="${left}" y="${top}" width="${size / scale}" height="${size / scale}"`;
    // Some renderers, the one in next/og among them, drop a picture that
    // stands on its own in the drawing, but not one in a pattern.
    defs.push(
      `<pattern id="${uid}${name}" patternUnits="userSpaceOnUse" ${box}><image href="${link}" width="${size / scale}" height="${size / scale}"/></pattern>`,
    );
    return `<rect ${box} fill="url(#${uid}${name})"/>`;
  };

  const drawSun = () => {
    if (!isSunDrawn) return "";
    const [x, y] = [n(sunAt.x), n(sunAt.y)];
    const turn = bearing(sun, moon) * RAD;
    const reach = gap * DISC;
    const newMoon = (fill: string) =>
      `<circle cx="${n(sunAt.x + Math.sin(turn) * reach)}" cy="${n(sunAt.y - Math.cos(turn) * reach)}" r="${n(moonDisc)}" fill="${fill}"/>`;
    if (isTotality) {
      defs.push(
        `<radialGradient id="${uid}corona"><stop offset=".22" stop-color="#fff"/><stop offset=".34" stop-color="#e9edff" stop-opacity=".55"/><stop offset="1" stop-color="#c9d3ff" stop-opacity="0"/></radialGradient>`,
      );
      return `<circle class="${uid}halo" cx="${x}" cy="${y}" r="${n(sunDisc * 4.4)}" fill="url(#${uid}corona)"/>${newMoon("#05060f")}`;
    }
    // One dot of the picture for each pixel of the phone, to keep it sharp.
    const face = drawPicture(
      "sunface",
      sunAt,
      sunPicture({
        radius: sunDisc * scale,
        ...planetTilt("Sun", sun, place, now),
        now,
        color: light.sun,
        lowness: clamp((16 - sun.altitude) / 16, 0, 1),
        hasFlames: !isSolarEclipse,
      }),
    );
    const glow = (opacity: number) =>
      `<circle class="${uid}halo" cx="${x}" cy="${y}" r="${n(sunDisc * 4.6)}" fill="url(#${uid}sunglow)" fill-opacity="${n(opacity)}"/>`;
    if (!isSolarEclipse) return `<g class="${uid}sun">${glow(1)}${face}</g>`;
    // The Moon bites into the Sun. It shows as a dark disc only once the Sun
    // is nearly gone, and what is left of the Sun then blazes at the edge.
    const deep = ease(0.7, 0.98, covered);
    defs.push(
      `<mask id="${uid}bite" maskUnits="userSpaceOnUse" x="0" y="0" width="${WIDTH}" height="${n(height)}"><rect width="${WIDTH}" height="${n(height)}" fill="#fff"/>${newMoon("#000")}</mask>`,
    );
    const edge = (r: number, width: number, color: string, opacity: number) =>
      `<circle cx="${x}" cy="${y}" r="${n(r)}" fill="none" stroke="${color}" stroke-width="${width}" stroke-opacity="${n(opacity)}"/>`;
    return `${glow(0.35 + 0.65 * (1 - covered))}<g opacity="${n(0.94 * deep)}">${newMoon("#15182d")}</g><g mask="url(#${uid}bite)">${face}${edge(sunDisc + 3, 9, "#ffc98a", 0.4 * deep)}${edge(sunDisc - 1, 5, "#fff6df", deep)}</g>`;
  };

  const drawMoon = () => {
    if (!isMoonDrawn) return "";
    const lowness = clamp((14 - moon.altitude) / 14, 0, 1) * 0.55;
    const lit = mix(
      mix("#fbf5e6", "#ffab66", lowness),
      // Fog is as pale as the Moon by day, so there the Moon is the darker.
      weather?.isFoggy ? "#66768f" : light.middle,
      (1 - darkness) * (weather?.isFoggy ? 0.8 : 0.22),
    );
    const toSun = bearing(moon, sun);
    const toShadow = shadowBearing(place, now) * RAD;
    const reach = shadow.offset / moonSize;
    // One dot of the picture for each pixel of the phone, to keep it sharp.
    const picture = moonPicture({
      radius: moonDisc * scale,
      north: moonNorth(place, now),
      sunward: toSun,
      elongation: gap,
      color: lit,
      sky: skyAt(moonAt.y),
      night: darkness,
      shadow: isLunarEclipse
        ? {
            x: Math.sin(toShadow) * reach,
            y: Math.cos(toShadow) * reach,
            radius: shadow.radius / moonSize,
          }
        : undefined,
    });
    const face = drawPicture("face", moonAt, picture);
    defs.push(
      `<radialGradient id="${uid}moonglow"><stop offset="0" stop-color="${lit}" stop-opacity=".7"/><stop offset=".33" stop-color="${lit}" stop-opacity=".46"/><stop offset=".52" stop-color="${lit}" stop-opacity=".15"/><stop offset="1" stop-color="${lit}" stop-opacity="0"/></radialGradient>`,
    );
    const glow = moonlight(phase) * darkness * (1 - shaded * 0.85);
    // It shines from the lit side, so a half Moon has no halo at its back.
    const aside = moonDisc * 0.8 * (1 - moonlight(phase));
    const glowAt = {
      x: moonAt.x + Math.sin(toSun * RAD) * aside,
      y: moonAt.y - Math.cos(toSun * RAD) * aside,
    };
    return `<g class="${uid}moon"><circle cx="${n(glowAt.x)}" cy="${n(glowAt.y)}" r="${n(moonDisc * 3)}" fill="url(#${uid}moonglow)" fill-opacity="${n(glow)}"/>${face}</g>`;
  };

  const drawPlanets = () =>
    planets
      .map(({ h, show, reach: _, ...p }) => {
        const { defs: own, body } = drawPlanet({
          ...p,
          ...planetTilt(p.name, h, place, now),
          sunward: bearing(h, sun),
          night: skyAt(p.y),
          id: `${uid}${p.name}`,
        });
        defs.push(own);
        return `<g opacity="${n(show)}">${body}</g>`;
      })
      .join("");

  const drawComets = () =>
    comets
      .map(({ h, magnitude, x, y }, i) => {
        // Sunlight pushes the tail straight away from the Sun.
        const away = (bearing(h, sun) + 180) * RAD;
        const length = clamp(150 - magnitude * 18, 60, 220);
        const tip = {
          x: x + Math.sin(away) * length,
          y: y - Math.cos(away) * length,
        };
        const side = {
          x: Math.cos(away) * length * 0.13,
          y: Math.sin(away) * length * 0.13,
        };
        defs.push(
          `<linearGradient id="${uid}tail${i}" gradientUnits="userSpaceOnUse" x1="${n(x)}" y1="${n(y)}" x2="${n(tip.x)}" y2="${n(tip.y)}"><stop offset="0" stop-color="#d8f3ff" stop-opacity=".85"/><stop offset="1" stop-color="#d8f3ff" stop-opacity="0"/></linearGradient>`,
        );
        return `<g opacity="${n(starlight)}"><path d="M${n(x)} ${n(y)}L${n(tip.x + side.x)} ${n(tip.y + side.y)}L${n(tip.x - side.x)} ${n(tip.y - side.y)}Z" fill="url(#${uid}tail${i})"/><circle cx="${n(x)}" cy="${n(y)}" r="6" fill="#eefaff"/></g>`;
      })
      .join("");

  const meteors: [Point, Point][] = [];
  /** Every meteor of a shower points back to the same spot among the stars. */
  const drawMeteors = () =>
    activeShowers(sky.showers, now)
      .flatMap(({ shower, share }, which) => {
        const radiant = toHorizontal(shower, place, now);
        const rate =
          shower.hourly *
          share *
          Math.max(0, Math.sin(radiant.altitude * RAD)) *
          starlight;
        const wanted = rate < 3 ? 0 : Math.min(3, Math.ceil(rate / 25));
        const random = seededRandom(
          Math.floor(now.getTime() / (60 * MINUTE)) + which * 101,
        );
        const streaks: string[] = [];
        const heads: Point[] = [];
        for (let i = 0; i < 400 && streaks.length < wanted; i++) {
          const way = random() * 360;
          const start = 12 + random() * 55;
          const from = travel(radiant, way, start);
          const to = travel(radiant, way, start + 11 + random() * 11);
          const a = projectStar(from);
          const b = projectStar(to);
          if (from.altitude < 12 || to.altitude < 12) continue;
          if (!a.isAhead || !b.isAhead) continue;
          const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          if (length < 80 || length > 170) continue;
          // Clear of the clock, of names and of anything it could be part of.
          const path = Array.from({ length: 9 }, (_, k) => ({
            x: a.x + ((b.x - a.x) * k) / 8,
            y: a.y + ((b.y - a.y) * k) / 8,
          }));
          if (
            heads.some((p) => Math.hypot(p.x - b.x, p.y - b.y) < 85) ||
            path.some(
              (p) =>
                p.x < sides ||
                p.x > WIDTH - sides ||
                p.y < ceiling ||
                p.y > land.skyline(p.x) - 20 ||
                isCovered(p) ||
                discs.some(
                  (d) => Math.hypot(p.x - d.x, p.y - d.y) < d.radius + 20,
                ) ||
                (stars?.links ?? []).some(([c, d]) => gapTo(p, c, d) < 9),
            )
          )
            continue;
          heads.push(b);
          meteors.push([a, b]);
          const sx = ((b.y - a.y) / length) * 2.2;
          const sy = (-(b.x - a.x) / length) * 2.2;
          const id = `${uid}m${which}${streaks.length}`;
          defs.push(
            `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n(a.x)}" y1="${n(a.y)}" x2="${n(b.x)}" y2="${n(b.y)}"><stop offset="0" stop-color="#bfe3ff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient>`,
          );
          const flight = motion
            ? ` class="${uid}meteor" style="--x:${n(a.x - b.x)}px;--y:${n(a.y - b.y)}px;animation-delay:${n(1.5 + streaks.length * 1.1 + random())}s;animation-duration:${n(8 + random() * 5)}s"`
            : "";
          streaks.push(
            `<path${flight} d="M${n(a.x)} ${n(a.y)}L${n(b.x + sx)} ${n(b.y + sy)}A2.2 2.2 0 0 1 ${n(b.x - sx)} ${n(b.y - sy)}Z" fill="url(#${id})"/>`,
          );
        }
        return streaks;
      })
      .join("");

  const isDay = sun.altitude > -4;
  const midnight = momentInTimezone({ year, month, day }, 0, timezone);

  const sunLayer = drawSun();
  const planetLayer = drawPlanets();
  const cometLayer = drawComets();
  const starsLayer = starLayer();
  const meteorLayer = drawMeteors();
  const moonLayer = drawMoon();
  const milkLayer = starlight > 0.3 ? milkyWay() : "";

  // A pale Moon would be lost against bright cloud without some shade. On
  // smooth fog that would show as a stain.
  const shade =
    isMoonDrawn && !weather?.isFoggy
      ? 0.3 * ease(0.25, 0.8, cover) * (1 - darkness)
      : 0;
  // White letters need the same help at the top.
  const wash = 0.24 * ease(0.2, 0.8, cover) * (1 - darkness);
  if (shade > 0.02)
    defs.push(
      `<radialGradient id="${uid}shade"><stop offset=".66" stop-color="#617895"/><stop offset="1" stop-color="#617895" stop-opacity="0"/></radialGradient>`,
    );
  if (wash > 0.02)
    defs.push(
      `<linearGradient id="${uid}wash" x1="0" y1="0" x2="0" y2="1"><stop offset=".7" stop-color="#10203a"/><stop offset="1" stop-color="#10203a" stop-opacity="0"/></linearGradient>`,
    );

  const drawn =
    weather &&
    drawWeather({
      weather,
      light,
      darkness,
      height,
      scale,
      floor: height * WORDS,
      source:
        isMoonDrawn && !isSunDrawn
          ? { ...moonAt, color: mix("#dfe4f5", light.middle, 1 - moonWash) }
          : { ...sunAt, color: sun.altitude > -4 ? light.sun : light.middle },
      keepClear: taken,
      near: [
        ...(land.spots?.near ? [spanOf(land.spots.near)] : []),
        ...(front?.tall ?? []),
      ],
      now,
      motion,
      uid,
    });
  if (drawn) defs.push(drawn.defs);

  // Festive things come last, and keep clear of all that is there already.
  const festive =
    occasion &&
    land.spots &&
    drawOccasion({
      drawings,
      occasion,
      spots: land.spots,
      height,
      light,
      weather,
      minute,
      timezone,
      latitude,
      uid,
      taken: {
        discs,
        boxes: [...labels.boxes, ...(front?.boxes ?? [])],
        skyline: land.skyline,
        stars: (stars?.points ?? []).filter(
          ({ isSeen, x, y }) => isSeen && y < land.skyline(x),
        ),
        lines: [...(stars?.links ?? []), ...meteors, ...ways()],
      },
      air: mist?.color ?? light.low,
      haze: mist?.strength ?? 0,
      sun: { altitude: sun.altitude, x: sunAt.x },
    });
  /**
   * Its place is free once the Sun and Moon stand still. Until then they could
   * pass behind it, so it only comes when they have arrived.
   */
  const putOut = (drawing = "") =>
    motion && drawing ? `<g class="${uid}festive">${drawing}</g>` : drawing;
  /** The dotted way of the Sun by day, or of the Moon at night, as lines. */
  function ways(): [Point, Point][] {
    if (!isDay && !isMoonDrawn) return [];
    const [from, at] = isDay
      ? [midnight, (d: Date) => projectSun(sunPosition(place, d))]
      : [
          new Date(now.getTime() - 12 * HOUR),
          (d: Date) => projectMoon(moonPosition(place, d)),
        ];
    const points = Array.from({ length: 289 }, (_, i) =>
      at(new Date(from.getTime() + i * 5 * MINUTE)),
    );
    return points.slice(1).map((p, i) => [points[i], p]);
  }

  const almanacNow = almanac({ place, now, timezone, sky });
  const daylight = hoursOfLight(dayOfYear, latitude);
  const minutes = Math.round(daylight * 60);
  const riseOrSet = (name: string, positionAt: (date: Date) => Horizontal) => {
    const crossing = nextCrossing(positionAt, now);
    if (crossing)
      return `${name}${crossing.kind} ${formatTime(crossing.at, timezone)}`;
    return positionAt(now).altitude > 0
      ? `${name} up all day`
      : `${name} stays down`;
  };

  // The words follow the day: the Sun's while it is well up, then the
  // night's from golden hour until sunrise.
  const isEvening =
    !isRising && sun.altitude < GOLDEN_ALTITUDE && sun.altitude > DARK_ALTITUDE;
  const isDaytime = sun.altitude > RISE_ALTITUDE && !isEvening;
  const timed = (name: string, moment: Date | null) =>
    moment ? [`${name} ${formatTime(moment, timezone)}`] : [];
  const darkBy = timed("Dark by", nextSunDrop(place, now, DARK_ALTITUDE));
  const lengthOfDay =
    daylight > 0 && daylight < 24
      ? [`${Math.floor(minutes / 60)}h ${minutes % 60}m of daylight`]
      : [];
  const left = [
    riseOrSet("Sun", (d) => sunPosition(place, d)),
    ...(isEvening ? darkBy : []),
    ...lengthOfDay,
  ];
  const right = isDaytime
    ? [
        ...(isRising ? timed("Sun highest", sunHighest(place, now)) : []),
        ...timed("Golden hour", nextSunDrop(place, now, GOLDEN_ALTITUDE)),
        ...darkBy,
      ]
    : [
        riseOrSet("Moon", (d) => moonPosition(place, d)),
        moonLabel(phase, moon.distance),
      ];

  // What is left of the night, as far as the forecast reaches. While the sky
  // in the picture is open, there is something to look for.
  const darkHours = (forecast?.hours ?? []).filter(
    (hour) =>
      hour.at > now.getTime() &&
      hour.at < now.getTime() + 14 * HOUR &&
      sunPosition(place, new Date(hour.at)).altitude < -6,
  );
  const isNightHidden =
    cover > 0.65 &&
    darkHours.length > 0 &&
    darkHours.reduce((sum, hour) => sum + hour.cover, 0) / darkHours.length >
      0.85;
  const change = hoursOfLight(dayOfYear + 1, latitude) - daylight;
  // The name of an occasion comes after an eclipse and a shower at its peak.
  const events = occasion?.name
    ? [
        ...almanacNow.events,
        { text: occasion.name, rank: 1.5, isForDay: true },
      ].sort((a, b) => a.rank - b.rank)
    : almanacNow.events;
  const event = events.find(
    ({ text, isForDay }) =>
      (isForDay || !isDaytime) && textWidth(text, EVENT) <= LINE,
  );
  const closing: [value: string, size: number][] = [];
  if (event) closing.push([event.text, EVENT]);
  else if (isDaytime && change !== 0)
    closing.push([
      `Days are getting ${change > 0 ? "longer" : "shorter"}`,
      EVENT,
    ]);
  if (!isDaytime && almanacNow.planets.length > 0)
    closing.push([
      `${isNightHidden ? "Behind clouds:" : "Look for"} ${almanacNow.planets.join(", ").replace(/, (\w+)$/, " and $1")}`,
      MORE,
    ]);

  const lift = weather ? 0 : rows.withoutWeather;
  const [red, , blue] = channels(light.far);
  const quiet = red > blue ? "#f6e6de" : "#e0e7ef";
  const line = (
    value: string,
    y: number,
    size: number,
    fill = "#ffffff",
    align: "start" | "middle" | "end" = "middle",
  ) =>
    text([{ value, fill }], {
      x: { start: 80, middle: 500, end: 920 }[align],
      y: height * y,
      size,
      align,
    });
  const column = (values: string[], align: "start" | "end") =>
    values.slice(0, 2).map((value, i) => {
      const size = i ? MORE : KEY;
      const isTight = textWidth(value, size) > COLUMN;
      return line(
        isTight ? value.replace(" of ", " ") : value,
        rows.columns[i] - lift,
        size,
        i ? quiet : undefined,
        align,
      );
    });
  const details = [
    weather
      ? line(lead, weather.news ? rows.leadWithNews : rows.lead, LEAD)
      : "",
    weather?.news ? line(weather.news, rows.news, MORE, quiet) : "",
    ...column(left, "start"),
    ...column(right, "end"),
    ...closing.map(([value, size], i) =>
      line(
        value,
        (closing.length === 1 ? rows.alone : rows.closing[i]) - lift,
        size,
        i ? quiet : undefined,
      ),
    ),
  ].join("");

  const style = motion
    ? `<style>
${land.style}
${isDay && !isSolarEclipse ? arrive("sun", (d) => sunPosition(place, d), sunAt, projectSun) : ""}
${isMoonDrawn ? arrive("moon", (d) => moonPosition(place, d), moonAt, projectMoon) : ""}
${drawn?.style ?? ""}
.${uid}halo{animation:${uid}breathe 6s ease-in-out infinite;transform-origin:${n(sunAt.x)}px ${n(sunAt.y)}px}
.${uid}star{animation:${uid}twinkle 3.4s ease-in-out infinite}
.${uid}meteor{animation:${uid}meteor 9s linear infinite both}
@keyframes ${uid}breathe{50%{transform:scale(1.14)}}
@keyframes ${uid}twinkle{50%{opacity:.35}}
@keyframes ${uid}meteor{0%{opacity:0;transform:translate(var(--x),var(--y)) scale(1)}2%{opacity:1}6%{opacity:1;transform:none}11%,100%{opacity:0;transform:none}}
</style>`
    : "";

  if (festive) defs.push(festive.defs);
  if (festive && motion)
    defs.push(
      `<style>.${uid}festive{animation:${uid}appear .8s ease-out 3s both}@keyframes ${uid}appear{from{opacity:0}}</style>`,
    );
  defs.push(
    land.defs,
    `<radialGradient id="${uid}sunglow">${HALO.map(([offset, opacity]) => `<stop offset="${offset}" stop-color="${light.sun}" stop-opacity="${opacity}"/>`).join("")}</radialGradient>`,
    `<radialGradient id="${uid}dusk"><stop offset="0" stop-color="#ffb27a" stop-opacity=".75"/><stop offset=".5" stop-color="#ff7f6b" stop-opacity=".25"/><stop offset="1" stop-color="#ff7f6b" stop-opacity="0"/></radialGradient>`,
    `<linearGradient id="${uid}scrim" x1="0" y1="0" x2="0" y2="1">${SCRIM.map(([offset, opacity]) => `<stop offset="${offset}" stop-color="${light.near}" stop-opacity="${opacity}"/>`).join("")}</linearGradient>`,
  );

  const svg = `${style}<defs>${defs.join("\n")}</defs>
<rect width="${WIDTH}" height="${n(height)}" fill="url(#${uid}sky)"/>
${glowStrength > 0 ? `<ellipse cx="${n(sunAt.x)}" cy="${n(horizon - 40)}" rx="620" ry="330" fill="url(#${uid}dusk)" fill-opacity="${n(glowStrength)}"/>` : ""}
${milkLayer}
${drawn?.behind ?? ""}
${wash > 0.02 ? `<rect width="${WIDTH}" height="${n(height * 0.34)}" fill="url(#${uid}wash)" fill-opacity="${n(wash)}"/>` : ""}
${shade > 0.02 ? `<circle cx="${n(moonAt.x)}" cy="${n(moonAt.y)}" r="${n(moonDisc * 2.4)}" fill="url(#${uid}shade)" fill-opacity="${n(shade)}"/>` : ""}
${starsLayer}
${isDay ? trail((d) => sunPosition(place, d), midnight, 0.75, projectSun) : ""}
${isMoonDrawn && !isDay ? trail((d) => moonPosition(place, d), at(-720), 0.4, projectMoon) : ""}
${meteorLayer}
${sunLayer}
${moonLayer}
${planetLayer}
${cometLayer}
${drawn?.veil ?? ""}
${labels.drawn.join("")}
${putOut(festive?.sky)}${land.land}${putOut(festive?.land)}
${drawn?.front ?? ""}
${hasWords ? `<rect y="${n(height * SCRIM_TOP)}" width="${WIDTH}" height="${n(height * (1 - SCRIM_TOP))}" fill="url(#${uid}scrim)"/>` : ""}
${putOut(festive?.over)}${hasWords ? details : ""}`;
  return {
    svg,
    fireworks: festive?.fireworks ?? [],
    lanterns: festive?.lanterns ?? [],
  };
}
