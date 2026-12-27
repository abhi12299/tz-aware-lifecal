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
import { formatTime, momentInTimezone } from "@/lib/calendar/date";
import { hoursOfLight, moonlight } from "@/lib/calendar/sky";
import { formatTemperature, weatherAt } from "@/lib/weather/forecast";
import { landscape, lightAt } from "./landscape";
import { moonPicture } from "./moon-disc";
import { drawPlanet, planetReach } from "./planets";
import { sunPicture } from "./sun-disc";
import {
  clamp,
  colorAt,
  mix,
  n,
  seededRandom,
  text,
  textWidth,
  WIDTH,
} from "./svg";
import type { Design } from "./types";
import { drawWeather, lightUnder } from "./weather";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const RAD = Math.PI / 180;

/** Straight up and the horizon, as shares of the height. */
const ZENITH = 0.3;
const HORIZON = 0.665;

/**
 * How big one degree of Sun or Moon is drawn: about 25 times life size.
 * Both use it, so they match each other, and grow and shrink with distance.
 */
const DISC = 228;
/** How gently their paths turn in at the sides of the screen. */
const BEND = 60;
/** Where the words begin, as a share of the height. */
const WORDS = 0.735;
const LABEL = 23;
const DETAIL = 27;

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

/** Keeps labels off each other and off the things they name. */
class Labels {
  private taken: [number, number, number, number][] = [];
  readonly drawn: string[] = [];

  block({ x, y }: Point, radius: number) {
    this.taken.push([x - radius, y - radius, x + radius, y + radius]);
  }

  /** Tries right, left, below and above. Gives up if there is no room. */
  add(value: string, { x, y }: Point, gap: number, fill: string) {
    const width = textWidth(value, LABEL);
    const spots = [
      [x + gap, y + 8],
      [x - gap - width, y + 8],
      [x - width / 2, y + gap + 20],
      [x - width / 2, y - gap - 6],
    ];
    for (const [left, baseline] of spots) {
      const box = [left - 6, baseline - 22, left + width + 6, baseline + 8];
      const isFree =
        box[0] > 14 &&
        box[2] < WIDTH - 14 &&
        this.taken.every(
          (t) =>
            box[2] < t[0] || box[0] > t[2] || box[3] < t[1] || box[1] > t[3],
        );
      if (!isFree) continue;
      this.taken.push(box as [number, number, number, number]);
      this.drawn.push(
        text([{ value, fill }], {
          x: left,
          y: baseline,
          size: LABEL,
          align: "start",
        }),
      );
      return;
    }
  }
}

/**
 * The real sky at one moment and place, looking toward the equator: south from
 * the northern half of the world, north from the southern half. The horizon
 * runs behind the ridges, straight up is just under the clock, and the sky
 * beyond that carries on up behind it.
 */
export const live: Design = {
  name: "Live sky",
  description:
    "The real sky above you, right now. Sun, Moon, planets and stars where they actually are, behind the clouds, rain or snow outside your window.",
  draw(context) {
    const { height, scale, month, year, day, dayOfYear } = context;
    const { latitude, longitude, now, timezone, sky, motion, uid } = context;
    const { forecast, terrain } = context;
    const place = { latitude, longitude };
    const at = (minutes: number) => new Date(now.getTime() + minutes * MINUTE);

    const horizon = height * HORIZON;
    const perDegree = (height * (HORIZON - ZENITH)) / 90;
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
        const room = 500 - radius - 14 - BEND;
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

    const weather = forecast ? weatherAt(forecast, now, timezone) : null;
    const cover = weather?.cover ?? 0;
    const openLight = lightAt(
      isTotality ? 1.04 : along(isRising ? MORNING : EVENING, sun.altitude),
    );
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
    const labels = new Labels();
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
    // What lays a path of light on the sea, if there is one.
    const shining =
      sun.altitude > 0 && !isTotality
        ? { x: sunAt.x, color: light.sun, strength: 1 - 0.7 * cover }
        : isMoonDrawn && moon.altitude > 0 && darkness > 0.2
          ? {
              x: moonAt.x,
              color: "#dfe6ff",
              strength: (0.35 + 0.65 * moonWash) * darkness * (1 - 0.7 * cover),
            }
          : null;
    const land = landscape({
      height,
      month,
      light,
      motion,
      uid,
      terrain,
      darkness,
      isSnowing: weather?.falling === "snow",
      source: shining,
      relief: (i) => (i === 0 ? 0.55 : 1),
    });
    // The drawn discs hide some of the sky, so step things aside.
    const discs: (Point & { radius: number })[] = [];
    if (isMoonDrawn) discs.push({ ...moonAt, radius: moonDisc });
    if (isSunDrawn) discs.push({ ...sunAt, radius: sunDisc });
    const besideDiscs = (point: Point, room: number): Point => {
      let { x, y } = point;
      for (const disc of discs) {
        const dx = x - disc.x;
        const dy = y - disc.y;
        const push = (disc.radius + room) / (Math.hypot(dx, dy) || 1);
        if (push <= 1) continue;
        x = disc.x + dx * push;
        y = disc.y + dy * push;
      }
      return { x, y };
    };
    if (isMoonDrawn) labels.block(moonAt, moonDisc + 4);
    const isBehindMoon = ({ x, y }: Point) =>
      isMoonDrawn && Math.hypot(x - moonAt.x, y - moonAt.y) < moonDisc;
    /** A straight line, less the part that the Moon covers. */
    const lineAround = (from: Point, to: Point): string => {
      const at = (share: number): Point => ({
        x: from.x + (to.x - from.x) * share,
        y: from.y + (to.y - from.y) * share,
      });
      const line = (a: number, b: number) => {
        const [start, end] = [at(a), at(b)];
        return b > a
          ? `M${n(start.x)} ${n(start.y)}L${n(end.x)} ${n(end.y)}`
          : "";
      };
      const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
      // Where the line comes closest to the Moon, and how much it loses there.
      const closest =
        ((moonAt.x - from.x) * (to.x - from.x) +
          (moonAt.y - from.y) * (to.y - from.y)) /
        length ** 2;
      if (!isBehindMoon(at(closest))) return line(0, 1);
      const middle = at(closest);
      const miss = Math.hypot(middle.x - moonAt.x, middle.y - moonAt.y);
      const half = Math.sqrt(moonDisc ** 2 - miss ** 2) / length;
      return (
        line(0, Math.min(1, closest - half)) +
        line(Math.max(0, closest + half), 1)
      );
    };

    const starLayer = () => {
      const points = sky.starList.stars.map(([ra, dec]) => {
        const h = toHorizontal({ ra, dec }, place, now);
        return { ...projectStar(h), altitude: h.altitude };
      });
      const dots = sky.starList.stars.map(([, , magnitude, bv], i) => {
        const p = points[i];
        if (p.altitude < 0 || p.y < -10 || p.fade < 0.05) return "";
        if (isBehindMoon(p)) return "";
        const r = clamp(4.3 - 0.82 * magnitude, 1.1, 5.4);
        const opacity = p.fade * clamp(1.15 - magnitude * 0.13, 0.5, 1);
        const twinkle =
          motion && magnitude < 1.3
            ? ` class="${uid}star" style="animation-delay:${(i % 9) * 380}ms"`
            : "";
        return `<circle${twinkle} cx="${n(p.x)}" cy="${n(p.y)}" r="${n(r)}" fill="${starColor(bv)}" fill-opacity="${n(opacity)}"/>`;
      });

      const figures = sky.starList.figures.filter(({ lines }) =>
        lines.flat().every((i) => points[i].isAhead && points[i].altitude > 3),
      );
      const lines = figures
        .flatMap((figure) => figure.lines)
        .flatMap((line) =>
          line.slice(1).map((i, k) => lineAround(points[line[k]], points[i])),
        )
        .join("");
      return { dots: dots.join(""), lines, figures, points };
    };
    const stars = starlight > 0.02 ? starLayer() : null;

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
      const done: string[] = [];
      const ahead: string[] = [];
      let isBroken = true;
      for (let i = 0; i <= 288; i++) {
        const moment = new Date(from.getTime() + i * 5 * MINUTE);
        const h = positionAt(moment);
        if (h.altitude < 0) continue;
        const p = toPoint(h);
        const isHidden = isBehindMoon(p);
        const part = moment <= now ? done : ahead;
        if (!isHidden)
          part.push(
            `${isBroken || part.length === 0 ? "M" : "L"}${n(p.x)} ${n(p.y)}`,
          );
        isBroken = isHidden;
      }
      const line = (points: string[], opacity: number) =>
        points.length > 1
          ? `<path d="${points.join("")}" stroke-opacity="${n(opacity)}"/>`
          : "";
      return `<g fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-dasharray="0.1 15">${line(done, strength)}${line(ahead, strength * 0.55)}</g>`;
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
      labels.block(sunAt, sunDisc + 4);
      const [x, y] = [n(sunAt.x), n(sunAt.y)];
      const turn = bearing(sun, moon) * RAD;
      const reach = gap * DISC;
      const cover = `<circle cx="${n(sunAt.x + Math.sin(turn) * reach)}" cy="${n(sunAt.y - Math.cos(turn) * reach)}" r="${n(moonDisc)}" fill="${isTotality ? "#05060f" : skyAt(sunAt.y)}"/>`;
      if (isTotality) {
        defs.push(
          `<radialGradient id="${uid}corona"><stop offset=".22" stop-color="#fff"/><stop offset=".34" stop-color="#e9edff" stop-opacity=".55"/><stop offset="1" stop-color="#c9d3ff" stop-opacity="0"/></radialGradient>`,
        );
        return `<circle class="${uid}halo" cx="${x}" cy="${y}" r="${n(sunDisc * 4.4)}" fill="url(#${uid}corona)"/>${cover}`;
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
      return isSolarEclipse
        ? `${face}<clipPath id="${uid}sundisc"><circle cx="${x}" cy="${y}" r="${n(sunDisc + 1)}"/></clipPath><g clip-path="url(#${uid}sundisc)">${cover}</g>`
        : `<g class="${uid}sun"><circle class="${uid}halo" cx="${x}" cy="${y}" r="${n(sunDisc * 4.6)}" fill="url(#${uid}sunglow)"/>${face}</g>`;
    };

    const drawMoon = () => {
      if (!isMoonDrawn) return "";
      const lowness = clamp((14 - moon.altitude) / 14, 0, 1) * 0.55;
      const lit = mix(
        mix("#fbf5e6", "#ffab66", lowness),
        light.middle,
        (1 - darkness) * 0.22,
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
      PLANETS.map((name) => planet(name, now))
        .sort((a, b) => a.magnitude - b.magnitude)
        .map((p) => {
          const h = toHorizontal(p, place, now);
          // Bright planets come out while the sky is still light.
          const limit = p.magnitude < -3.5 ? 1 : p.magnitude < -1.5 ? -3 : -6;
          const show = isTotality
            ? Number(p.magnitude < 0)
            : clamp((limit - sun.altitude) / 3, 0, 1);
          if (h.altitude < 0 || p.magnitude > 2 || show < 0.1) return "";
          const reach = planetReach(p.name);
          const spot = besideDiscs(project(h), reach + 10);
          if (spot.y > land.skyline(spot.x) - 8) return "";
          discs.push({ ...spot, radius: reach });
          labels.block(spot, reach + 2);
          labels.add(p.name, spot, reach + 12, "#ffffff");
          const { defs: own, body } = drawPlanet({
            ...p,
            ...spot,
            ...planetTilt(p.name, h, place, now),
            sunward: bearing(h, sun),
            night: skyAt(spot.y),
            id: `${uid}${p.name}`,
          });
          defs.push(own);
          return `<g opacity="${n(show)}">${body}</g>`;
        })
        .join("");

    const drawComets = () =>
      sky.comets
        .map((orbit) => ({ orbit, ...comet(orbit, now) }))
        .filter(({ magnitude }) => magnitude < COMET_LIMIT)
        .map((c, i) => {
          const h = toHorizontal(c, place, now);
          if (h.altitude < 0 || starlight < 0.2) return "";
          const head = besideDiscs(project(h), 20);
          if (head.y > land.skyline(head.x) - 8) return "";
          // Sunlight pushes the tail straight away from the Sun.
          const away = (bearing(h, sun) + 180) * RAD;
          const length = clamp(150 - c.magnitude * 18, 60, 220);
          const tip = {
            x: head.x + Math.sin(away) * length,
            y: head.y - Math.cos(away) * length,
          };
          const side = {
            x: Math.cos(away) * length * 0.13,
            y: Math.sin(away) * length * 0.13,
          };
          defs.push(
            `<linearGradient id="${uid}tail${i}" gradientUnits="userSpaceOnUse" x1="${n(head.x)}" y1="${n(head.y)}" x2="${n(tip.x)}" y2="${n(tip.y)}"><stop offset="0" stop-color="#d8f3ff" stop-opacity=".85"/><stop offset="1" stop-color="#d8f3ff" stop-opacity="0"/></linearGradient>`,
          );
          labels.block(head, 10);
          labels.add(`Comet ${c.orbit.name}`, head, 18, "#d8f3ff");
          return `<g opacity="${n(starlight)}"><path d="M${n(head.x)} ${n(head.y)}L${n(tip.x + side.x)} ${n(tip.y + side.y)}L${n(tip.x - side.x)} ${n(tip.y - side.y)}Z" fill="url(#${uid}tail${i})"/><circle cx="${n(head.x)}" cy="${n(head.y)}" r="6" fill="#eefaff"/></g>`;
        })
        .join("");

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
          const wanted = rate < 3 ? 0 : Math.min(9, Math.ceil(rate / 9));
          const random = seededRandom(
            Math.floor(now.getTime() / (60 * MINUTE)) + which * 101,
          );
          const streaks: string[] = [];
          for (let i = 0; i < 90 && streaks.length < wanted; i++) {
            const way = random() * 360;
            const start = 12 + random() * 55;
            const from = travel(radiant, way, start);
            const to = travel(radiant, way, start + 6 + random() * 11);
            const a = projectStar(from);
            const b = projectStar(to);
            if (from.altitude < 12 || to.altitude < 12) continue;
            if (!a.isAhead || !b.isAhead) continue;
            const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
            const sx = ((b.y - a.y) / length) * 2.6;
            const sy = (-(b.x - a.x) / length) * 2.6;
            const id = `${uid}m${which}${streaks.length}`;
            defs.push(
              `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n(a.x)}" y1="${n(a.y)}" x2="${n(b.x)}" y2="${n(b.y)}"><stop offset="0" stop-color="#bfe3ff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient>`,
            );
            const flight = motion
              ? ` class="${uid}meteor" style="--x:${n(a.x - b.x)}px;--y:${n(a.y - b.y)}px;animation-delay:${n(1.5 + streaks.length * 1.1 + random())}s;animation-duration:${n(8 + random() * 5)}s"`
              : "";
            streaks.push(
              `<path${flight} d="M${n(a.x)} ${n(a.y)}L${n(b.x + sx)} ${n(b.y + sy)}L${n(b.x - sx)} ${n(b.y - sy)}Z" fill="url(#${id})"/>`,
            );
          }
          return streaks;
        })
        .join("");

    const glowStrength = isTotality
      ? 0
      : clamp(1 - Math.abs(sun.altitude + 3) / 11, 0, 1) * (1 - 0.75 * cover);
    const isDay = sun.altitude > -4;
    const midnight = momentInTimezone({ year, month, day }, 0, timezone);

    // Order matters: labels are placed as each thing is drawn, nearest first.
    const sunLayer = drawSun();
    const planetLayer = drawPlanets();
    const cometLayer = drawComets();
    const meteorLayer = drawMeteors();
    const moonLayer = drawMoon();
    const milkLayer = starlight > 0.3 ? milkyWay() : "";
    if (stars) {
      const centred = stars.figures
        .map(({ name, lines }) => {
          const own = lines.flat().map((i) => stars.points[i]);
          const xs = own.map((p) => p.x);
          const x = (Math.min(...xs) + Math.max(...xs)) / 2;
          return { name, x, y: Math.max(...own.map((p) => p.y)) };
        })
        .filter(({ x, y }) => Math.abs(x - 500) < 340 && y < height * 0.57)
        .slice(0, 3);
      for (const { name, x, y } of centred)
        labels.add(
          name,
          { x: x - textWidth(name, LABEL) / 2, y: y + 24 },
          0,
          "#b9c7ec",
        );
    }

    const drawn =
      weather &&
      drawWeather({
        weather,
        light,
        darkness,
        height,
        floor: height * WORDS,
        source:
          isMoonDrawn && !isSunDrawn
            ? { ...moonAt, color: mix("#dfe4f5", light.middle, 1 - moonWash) }
            : { ...sunAt, color: sun.altitude > -4 ? light.sun : light.middle },
        now,
        motion,
        uid,
      });
    if (drawn) defs.push(drawn.defs);

    const { events, planets } = almanac({ place, now, timezone, sky });
    const daylight = hoursOfLight(dayOfYear, latitude);
    const minutes = Math.round(daylight * 60);
    const riseOrSet = (
      name: string,
      positionAt: (date: Date) => Horizontal,
    ) => {
      const crossing = nextCrossing(positionAt, now);
      if (crossing)
        return `${name}${crossing.kind} ${formatTime(crossing.at, timezone)}`;
      return positionAt(now).altitude > 0
        ? `${name} up all day`
        : `${name} stays down today`;
    };
    const phaseName = moonName(phase);
    const percent = Math.round(moonlight(phase) * 100);
    const line = (
      value: string,
      y: number,
      align: "start" | "middle" | "end" = "middle",
      fill = "#ffffff",
    ) =>
      text([{ value, fill }], {
        x: { start: 90, middle: 500, end: 910 }[align],
        y: height * y,
        size: DETAIL,
        align,
      });
    const quiet = mix("#ffffff", light.near, 0.22);

    // The words follow the day: the Sun's while it is well up, then tonight's
    // from golden hour until sunrise.
    const isEvening =
      !isRising &&
      sun.altitude < GOLDEN_ALTITUDE &&
      sun.altitude > DARK_ALTITUDE;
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
          /moon$/.test(phaseName) ? phaseName : `${phaseName}, ${percent}%`,
        ];

    // What is left of tonight, as far as the forecast reaches.
    const darkHours = (forecast?.hours ?? []).filter(
      (hour) =>
        hour.at > now.getTime() &&
        hour.at < now.getTime() + 14 * HOUR &&
        sunPosition(place, new Date(hour.at)).altitude < -6,
    );
    const isNightHidden =
      darkHours.length > 0 &&
      darkHours.reduce((sum, hour) => sum + hour.cover, 0) / darkHours.length >
        0.85;
    const change = hoursOfLight(dayOfYear + 1, latitude) - daylight;
    const forDay = events.filter(({ isForDay }) => isForDay);
    const trend =
      change === 0
        ? []
        : [`Days are getting ${change > 0 ? "longer" : "shorter"}`];
    const news = (isDaytime ? forDay : events)
      .slice(0, 2)
      .map((event) => event.text);
    if (isDaytime && news.length === 0) news.push(...trend);
    if (!isDaytime && planets.length > 0)
      news.push(
        `${isNightHidden ? "Behind cloud" : "Out"} tonight: ${planets.join(", ").replace(/, (\w+)$/, " and $1")}`,
      );
    const column = (values: string[], align: "start" | "end") =>
      values
        .slice(0, 2)
        .map((value, i) =>
          line(value, 0.786 + i * 0.019, align, i ? quiet : undefined),
        );
    const details = [
      weather
        ? line(
            `${weather.name}, ${formatTemperature(weather.celsius, timezone)}`,
            weather.news ? 0.735 : 0.747,
          )
        : "",
      weather?.news ? line(weather.news, 0.754, "middle", quiet) : "",
      ...column(left, "start"),
      ...column(right, "end"),
      ...news.map((value, i) =>
        line(value, 0.872 - (news.length - 1 - i) * 0.0195),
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

    defs.push(
      land.defs,
      `<radialGradient id="${uid}sunglow"><stop offset=".2" stop-color="${light.sun}" stop-opacity=".85"/><stop offset=".3" stop-color="${light.sun}" stop-opacity=".42"/><stop offset=".5" stop-color="${light.sun}" stop-opacity=".15"/><stop offset="1" stop-color="${light.sun}" stop-opacity="0"/></radialGradient>`,
      `<radialGradient id="${uid}dusk"><stop offset="0" stop-color="#ffb27a" stop-opacity=".75"/><stop offset=".5" stop-color="#ff7f6b" stop-opacity=".25"/><stop offset="1" stop-color="#ff7f6b" stop-opacity="0"/></radialGradient>`,
      `<linearGradient id="${uid}scrim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${light.near}" stop-opacity="0"/><stop offset=".3" stop-color="${light.near}" stop-opacity=".72"/><stop offset="1" stop-color="${light.near}" stop-opacity=".9"/></linearGradient>`,
    );

    return `${style}<defs>${defs.join("\n")}</defs>
<rect width="${WIDTH}" height="${n(height)}" fill="url(#${uid}sky)"/>
${glowStrength > 0 ? `<ellipse cx="${n(sunAt.x)}" cy="${n(horizon - 40)}" rx="620" ry="330" fill="url(#${uid}dusk)" fill-opacity="${n(glowStrength)}"/>` : ""}
${milkLayer}
${drawn?.behind ?? ""}
${stars ? `<g opacity="${n(starlight)}"><path d="${stars.lines}" fill="none" stroke="#a9bdf0" stroke-opacity=".34" stroke-width="1.8"/>${stars.dots}</g>` : ""}
${isDay ? trail((d) => sunPosition(place, d), midnight, 0.75, projectSun) : ""}
${isMoonDrawn && !isDay ? trail((d) => moonPosition(place, d), at(-720), 0.4, projectMoon) : ""}
${meteorLayer}
${sunLayer}
${moonLayer}
${planetLayer}
${cometLayer}
${drawn?.veil ?? ""}
${labels.drawn.join("")}
${land.ridges}
${drawn?.front ?? ""}
<rect y="${n(height * 0.7)}" width="${WIDTH}" height="${n(height * 0.3)}" fill="url(#${uid}scrim)"/>
${details}`;
  },
};
