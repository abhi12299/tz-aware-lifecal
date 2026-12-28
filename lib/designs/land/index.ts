import { cityAt } from "@/lib/terrain/cities";
import type { Terrain } from "@/lib/terrain/terrain";
import type { Light } from "../landscape";
import { ease } from "../noise";
import { pngLink } from "../png";
import { clamp, mix, n, WIDTH } from "../svg";
import { Canvas, hash } from "./canvas";
import { drawCoast } from "./coast";
import { desert, hills, ice, type Look, mountains } from "./country";
import { isWooded } from "./growth";
import { fillAir, lampFor, part, type Source } from "./light";
import { drawPlains } from "./plains";
import { drawRelief } from "./relief";
import type { Spots } from "./spots";
import {
  drawBlocks,
  drawFarCity,
  drawLamps,
  drawLowTown,
  drawMetro,
  drawRibbon,
  nearEdge,
  type Style,
} from "./town";
import { drawWood, plantSlopes } from "./trees";
import { type View, veilFor } from "./view";

/** The strip that is drawn, as shares of the height. Below it is flat shade. */
const TOP = 0.59;
const BOTTOM = 0.724;
/** Where the land sinks into the shade that the words stand on. */
const SHADE = [0.668, 0.722];

/** For a place that could not be looked up. */
const UNKNOWN: Terrain = {
  scene: "hills",
  cover: "fields",
  trees: "fir",
  isCity: false,
  isTropical: false,
  hasSnow: false,
  isFrozen: false,
  isAtSea: false,
};

/** Cities that reach this many kilometres out have a railway above the streets. */
const HUGE = 24;

/** How a city there is built, going by its part of the world. */
function styleAt(latitude: number, longitude: number): Style {
  const isIn = (south: number, north: number, west: number, east: number) =>
    latitude > south &&
    latitude < north &&
    longitude > west &&
    longitude < east;
  if (isIn(36, 72, -12, 45)) return "old";
  // The Gulf, and the plateau behind it.
  if (isIn(21, 30.5, 44, 57)) return "towers";
  if (isIn(-36, 37, -19, 95) || isIn(-57, 33, -118, -34)) return "flats";
  return "towers";
}

/** How many windows are lit, by the hour. */
const AWAKE: [hour: number, share: number][] = [
  [0, 0.16],
  [2, 0.05],
  [4.5, 0.05],
  [6.5, 0.2],
  [17, 0.24],
  [19.5, 0.42],
  [22, 0.36],
  [24, 0.16],
];

function awakeAt(hour: number): number {
  const next = Math.max(
    1,
    AWAKE.findIndex(([at]) => at >= hour),
  );
  const [[a, from], [b, to]] = [AWAKE[next - 1], AWAKE[next]];
  return from + ((hour - a) / (b - a)) * (to - from);
}

/** Where the train is this hour, if there is one. It stops for the night. */
function trainAt(hour: number, day: number): number | null {
  if (hour > 23.5 || hour < 5.4) return null;
  const pick = hash(Math.floor(hour), day, 5);
  if (pick < 0.62) return 478 - 14 * hash(Math.floor(hour), day, 6);
  return pick < 0.82 ? 842 : null;
}

export interface LandOptions {
  height: number;
  scale: number;
  light: Light;
  terrain: Terrain | null | undefined;
  latitude: number;
  longitude: number;
  /** 0 by day, 1 at night. */
  darkness: number;
  /** How dark rain, storm or fog makes the day, from 0 to 1. */
  gloom: number;
  /** How thick the air is, 0 clear and 1 fog, and the colour it gives. */
  haze: number;
  airColor: string | null;
  isSnowing: boolean;
  sun: Source;
  moon: Source | null;
  /** Hours since midnight there, and the day of the year. */
  hour: number;
  day: number;
  /** Whether to tell where the houses and trees came to stand. */
  hasOccasion: boolean;
  motion: boolean;
  uid: string;
}

/**
 * The land around a place, lit by the same Sun and Moon as the sky above it.
 * Like the Moon and the clouds it is worked out dot by dot, one for each pixel
 * of the phone.
 */
export function drawLand(options: LandOptions): {
  defs: string;
  land: string;
  style: string;
  /** The highest the land reaches between two places across. */
  skyline: (from: number, to?: number) => number;
  spots: Spots | null;
} {
  const { height, scale, light, latitude, longitude, darkness, haze } = options;
  const { sun, moon, hour, day, motion, uid } = options;
  const terrain = options.terrain ?? UNKNOWN;
  const { scene, isCity, isFrozen } = terrain;
  const top = Math.round(TOP * height * scale);
  const canvas = new Canvas(
    scale,
    top,
    Math.round(BOTTOM * height * scale) - top,
  );
  fillAir(
    canvas,
    options.airColor ?? light.low,
    sun,
    mix(light.low, light.sun, 0.6),
  );

  // One look for a whole city, so that crossing it does not change the view.
  const city = isCity ? cityAt({ latitude, longitude }) : null;
  const [lat, lon, reach] = city ?? [
    Math.round(latitude),
    Math.round(longitude),
    0,
  ];
  const seed =
    1 + Math.floor(hash(Math.round(lat * 10), Math.round(lon * 10), 3) * 9000);
  const style = isCity ? styleAt(latitude, longitude) : null;
  // Old towns have theirs under the ground.
  const hasRailway = scene === "plains" && reach >= HUGE && style !== "old";
  const look: Look = {
    seed,
    haze,
    white: isFrozen ? 1 : options.isSnowing ? 0.9 : 0,
    hasSnow: terrain.hasSnow,
    cover: terrain.cover,
    trees: terrain.trees,
    isWarm: terrain.isTropical,
    isMirrored: !hasRailway && hash(seed, 2, 3) < 0.5,
  };
  const { isMirrored } = look;
  const horizon = 0.665 * height;
  const spots: Spots | null = options.hasOccasion
    ? {
        houses: [],
        trees: [],
        lamps: [],
        square: null,
        clear: 0,
        seed,
        isSolid,
      }
    : null;
  const view: View = {
    canvas,
    lamp: lampFor(light, sun, moon),
    look,
    horizon,
    k: height / 2174,
    darkness: Math.max(darkness, 0.5 * options.gloom),
    awake: awakeAt(hour),
    spots: spots ?? undefined,
  };
  /** Read before the next picture is drawn, for they share one canvas. */
  function isSolid(x: number, y: number, reach: number): boolean {
    const { data, width, rows } = canvas;
    // Every pixel that it touches counts, however small it is.
    const [cx, cy, r] = [x * scale, canvas.row(y), reach * scale + 0.71];
    for (let py = Math.floor(cy - r); py <= Math.ceil(cy + r); py++)
      for (let px = Math.floor(cx - r); px <= Math.ceil(cx + r); px++) {
        if (Math.hypot(px - cx, py - cy) > r) continue;
        if (px < 0 || px >= width || py >= rows) continue;
        if (py < 0 || data[(py * width + px) * 4 + 3] < 0.99) return false;
      }
    return true;
  }
  /** Where a place would meet, and how far down its houses can be seen. */
  const meet = (x: number, foot: number, tall: number, clear: number) => {
    if (!spots) return;
    spots.square = {
      x: isMirrored ? 1000 - x : x,
      foot: horizon + foot * view.k,
      tall: tall * view.k,
      isStreet: scene === "plains" && style !== null,
    };
    spots.clear = horizon + clear * view.k;
  };

  if (scene === "coast") {
    drawCoast(view, {
      light,
      source: sun.up > 0 ? sun : moon,
      style,
      isAtSea: terrain.isAtSea,
    });
    if (style && !terrain.isAtSea) meet(772, 1, 22, -4);
  } else if (scene === "plains" && style) {
    if (hasRailway) meet(634, 46, 38, -32);
    else meet(612, 58, 40, -6);
    drawFarCity(view, style);
    drawBlocks(view, { style });
    if (hasRailway) {
      drawLowTown(view);
      drawLamps(view, 9, () => 44, seed + 90);
      drawMetro(view, trainAt(hour, day));
    } else {
      drawWood(view, veilFor(view, 0.24, 60), {
        foot: (x) => 24 + 6 * Math.sin(x / 57),
        size: 14,
        count: 74,
        seed: seed + 70,
        isDense: true,
      });
      drawLamps(view, 9, () => 32, seed + 90);
    }
    drawWood(view, veilFor(view, 0.05, 130), {
      foot: nearEdge(isMirrored),
      size: 27,
      count: 44,
      seed: seed + 80,
      color: [66, 84, 44],
      isDense: true,
    });
  } else if (scene === "plains" && !isFrozen) {
    drawPlains(view);
    if (look.cover === "fields") meet(385, 38, 30, 0);
  } else {
    // Where trees stand close together, they also frame the view.
    const isWild = scene !== "desert" && !isFrozen && isWooded(look.cover);
    const ground =
      isFrozen && scene !== "mountains"
        ? ice(look)
        : { mountains, hills, desert, plains: hills }[scene](look);
    if (scene === "desert" && style) {
      // The town lies in the gap behind the great dune.
      drawRelief(view, { ...ground, near: 4.2 });
      const [from, to] = isMirrored ? [210, 540] : [460, 790];
      const site = { foot: 15, tall: 62, away: 0.5, isBare: true };
      drawRibbon(view, style, { from, to, ...site });
      const front = canvas.layer();
      drawRelief({ ...view, canvas: front }, { ...ground, far: 4.2 });
      canvas.over(front);
      if (spots)
        spots.houses = spots.houses.filter(({ left, right, top }) => {
          const x = Math.round(((left + right) / 2) * scale);
          const y = Math.round(canvas.row(top + 4 * view.k));
          return (front.data[(y * canvas.width + x) * 4 + 3] ?? 1) < 0.5;
        });
      meet(690, 17, 24, 10);
    } else {
      const relief = drawRelief(view, ground);
      if (!isFrozen) plantSlopes(view, ground, relief);
    }
    if (scene !== "desert" && style) {
      const foot = scene === "mountains" ? 40 : 34;
      const [from, to] = isMirrored ? [250, 690] : [310, 750];
      meet(560, foot + 5, 26, foot - 3);
      drawRibbon(view, style, {
        from,
        to,
        foot,
        tall: 54,
        away: scene === "mountains" ? 0.24 : 0.36,
        isBare: isFrozen,
      });
      if (isWild) {
        const veil = veilFor(view, 0.3, foot + 16);
        drawWood(view, veil, {
          foot: (x) => foot + 9 + 6 * Math.sin(x / 47) + 3 * Math.sin(x / 13),
          size: 12,
          count: 70,
          seed: seed + 70,
          from: from - 60,
          to: to + 60,
        });
        drawLamps(view, 9, () => foot, seed + 90);
      }
    }
    if (isWild) {
      const kind = look.trees;
      const edge = nearEdge(isMirrored);
      drawWood(view, veilFor(view, 0.05, 130), {
        foot: (x) => edge(x) + 14,
        size: kind === "fir" ? 32 : 26,
        count: kind === "fir" ? 120 : 44,
        gap: (x) => (kind === "fir" && Math.abs(x - 500) < 230 ? 0.35 : 0),
        seed: seed + 80,
        kind,
        isDense: true,
      });
    }
  }

  // The land nearest to us lies in the shade that the words stand on.
  const { data, width, rows } = canvas;
  const near = part(light.near);
  for (let row = 0; row < rows; row++) {
    const shade = ease(SHADE[0] * height, SHADE[1] * height, canvas.y(row));
    if (shade === 0) continue;
    const last = (row + 1) * width * 4;
    for (let i = row * width * 4; i < last; i += 4) {
      const cover = data[i + 3];
      data[i] += (near[0] * cover - data[i]) * shade;
      data[i + 1] += (near[1] * cover - data[i + 1]) * shade;
      data[i + 2] += (near[2] * cover - data[i + 2]) * shade;
    }
  }

  const tops = canvas.skyline();
  // Nothing but sky is above this row.
  const first = Math.max(0, tops.reduce((a, b) => Math.min(a, b)) - 1);
  const y = (top + first) / scale;
  const end = (top + rows) / scale;
  const link = pngLink(width, rows - first, canvas.pixels(first));
  const picture = `<image y="${y}" width="${width / scale}" height="${(rows - first) / scale}" preserveAspectRatio="none" href="${link}"/>`;
  return {
    defs: `<linearGradient id="${uid}sky" x1="0" y1="0" x2="0" y2="1"><stop offset=".08" stop-color="${light.high}"/><stop offset=".42" stop-color="${light.middle}"/><stop offset=".66" stop-color="${light.low}"/></linearGradient>`,
    land: `<g${motion ? ` class="${uid}land"` : ""}><rect y="${n(end - 1)}" width="${WIDTH}" height="${n(height * 1.1 - end)}" fill="${light.near}"/>${picture}</g>`,
    style: `.${uid}land{animation:${uid}rise 1.4s cubic-bezier(.23,1,.32,1) both}
@keyframes ${uid}rise{from{transform:translateY(${n(height * 0.05)}px);opacity:0}}`,
    skyline: (from, to = from) => {
      const [a, b] = [from, to].map((x) =>
        clamp(Math.round(x * scale), 0, width - 1),
      );
      let best = rows;
      for (let x = a; x <= b; x++) best = Math.min(best, tops[x]);
      return (top + best) / scale;
    },
    spots,
  };
}
