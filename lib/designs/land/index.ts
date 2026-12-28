import { cityAt } from "@/lib/terrain/cities";
import type { Terrain } from "@/lib/terrain/terrain";
import {
  drawLandmark,
  drawPool,
  isMountain,
  landmarkIn,
  type Stand,
} from "../landmark";
import type { Light } from "../landscape";
import { ease } from "../noise";
import { shadeOn } from "../occasion/shade";
import { pngLink } from "../png";
import { clamp, mix, n, WIDTH } from "../svg";
import type { Box } from "../weather";
import { Canvas, hash, type Rgb } from "./canvas";
import { drawCoast } from "./coast";
import { desert, hills, ice, type Look, mountains } from "./country";
import { isWooded } from "./growth";
import { fillAir, lampFor, part, type Source } from "./light";
import {
  findRoom,
  GAP,
  isNearLeft,
  NEAR_SHADE,
  type NearPlace,
  type SeenIn,
  shadeAt,
  type Words,
} from "./near";
import { drawPlains } from "./plains";
import { drawRelief, lowered } from "./relief";
import { type Spots, sitesOf } from "./spots";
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
const SHADE = [0.668, 0.722] as const;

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
  /** The place close to us that people put things on. */
  near: NearPlace | null;
  /** The first line of words below the land. */
  words: Words | null;
  /** Whether more of them than usual are still up. */
  isLate: boolean;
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
  /** Where a landmark stands, from side to side, if one does. */
  landmark: [from: number, to: number] | null;
  /**
   * To be called once everything in the sky has its place, before `land` is
   * read. A near place that keeps clear of all that only stands up then.
   */
  putNear: (taken: Box[]) => void;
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
    scene,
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
        sea: null,
        sites: sitesOf(scene, style !== null).map(([x, down]) => [
          isMirrored ? 1000 - x : x,
          down,
        ]),
        isHome: !terrain.isAtSea && !terrain.isFrozen,
        near: null,
        lamp: lampFor(light, sun, moon),
        landmark: null,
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
    awake: awakeAt(hour) + (options.isLate ? 0.24 : 0),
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

  const landmark = landmarkIn(terrain, day);
  /** Where the trees next to us stand, in units below the horizon. */
  let feet: ((x: number) => number) | null = null;
  const side = (x: number) => (isMirrored ? 1000 - x : x);
  let stands: [from: number, to: number] | null = null;
  const place = (stand: Stand) => {
    if (!landmark) return;
    drawLandmark(view, landmark, stand, hour);
    const [from, to] = [stand.x - landmark.half, stand.x + landmark.half];
    stands = [from, to];
    if (!spots || isMountain(landmark.drawing)) return;
    spots.landmark = { from, to, foot: horizon + stand.foot * view.k };
    // Nobody sees a light on what is behind it.
    spots.houses = spots.houses.filter((h) => h.right < from || h.left > to);
    spots.trees = spots.trees.filter(({ x }) => x < from || x > to);
  };
  const { isInWater, isOnHill, isInSand, isPeak, isAlone } =
    landmark?.drawing ?? {};
  const half = landmark ? landmark.half + 12 : 0;
  // A mountain stands behind everything else, and the land before it keeps low.
  const isBehind = landmark !== null && isMountain(landmark.drawing);
  const isNear = landmark !== null && !isBehind;
  const peakAt = side(scene === "desert" ? 645 : 560);
  if (isBehind && scene !== "coast") place({ x: peakAt, foot: 4, away: 0 });

  if (scene === "coast") {
    drawCoast(view, {
      light,
      source: sun.up > 0 ? sun : moon,
      style,
      isAtSea: terrain.isAtSea,
      landmark,
      place,
    });
    if (style && !terrain.isAtSea) meet(772, 1, 22, -4);
    if (spots && !terrain.isAtSea)
      spots.sea = isMirrored ? { from: 0, to: 590 } : { from: 410, to: 1000 };
  } else if (scene === "plains" && style) {
    if (hasRailway) meet(634, 46, 38, -32);
    else meet(612, 58, 40, -6);
    drawFarCity(view, style, isAlone);
    const x = side(hasRailway ? 590 : 565);
    drawBlocks(view, {
      style,
      open: isNear && [x - half, x + half],
      isLow: isAlone,
    });
    if (isNear) {
      // Low trees and lawns around its foot. A railway would hide that.
      const foot = hasRailway ? -3 : 13;
      const lawn = (at: number, size: number, salt: number) => {
        const veil = veilFor(view, 0.42, 20);
        const end = half + 60;
        drawWood(view, veil, {
          foot: () => at,
          size,
          count: 60,
          seed: seed + salt,
          from: x - end,
          to: x + end,
          isDense: true,
        });
        // Low bushes close both ends, or its shade would stop in a straight line.
        const low = hasRailway ? 10 : 13;
        for (const way of [-1, 1])
          drawWood(view, veil, {
            foot: (across) => low + 5 * (Math.abs(across - x) - end + 1),
            size: 0.8 * size,
            count: 12,
            seed: seed + salt + 4 + way,
            from: x + way * (end - 1),
            to: x + way * (end + 2),
          });
      };
      lawn(hasRailway ? 1 : 8, 8, 60);
      if (isInWater)
        drawPool(view, { x, half: half + 70, foot: foot + 1, deep: 34 });
      place({ x, foot, away: 0.3 });
      if (hasRailway && !isInWater) lawn(3, 6, 61);
    }
    // Trees and tracks keep low in front of it.
    const dip = (at: number) =>
      isNear
        ? (isInWater ? 24 : 17) * Math.exp(-(((at - x) / (half + 24)) ** 4))
        : 0;
    if (hasRailway) {
      drawLowTown(view);
      drawLamps(view, 9, () => 44, seed + 90);
      const train = trainAt(hour, day);
      if (isNear)
        drawMetro(view, train && train < 500 ? train - 232 : train, 15);
      else drawMetro(view, train);
    } else {
      drawWood(view, veilFor(view, 0.24, 60), {
        foot: (x) => 24 + 6 * Math.sin(x / 57) + dip(x),
        size: 14,
        count: 74,
        seed: seed + 70,
        isDense: true,
      });
      drawLamps(view, 9, () => 32, seed + 90);
    }
    feet = nearEdge(isMirrored);
    drawWood(view, veilFor(view, 0.05, 130), {
      foot: feet,
      size: 27,
      count: 44,
      seed: seed + 80,
      color: [66, 84, 44],
      isDense: true,
    });
  } else if (scene === "plains" && !isFrozen) {
    if (look.cover === "fields") meet(385, 38, 30, 0);
    const x = side(600);
    // Nothing grows out of the water around it.
    const clear = isInWater ? half * 1.75 : half;
    drawPlains(
      view,
      isNear
        ? {
            from: x - clear,
            to: x + clear,
            draw() {
              if (isInWater)
                drawPool(view, { x, half: clear, foot: 24, deep: 17 });
              place({ x, foot: 24, away: 0.26, deep: 15 });
            },
          }
        : null,
    );
  } else {
    // Where trees stand close together, they also frame the view.
    const isWild = scene !== "desert" && !isFrozen && isWooded(look.cover);
    const whole =
      isFrozen && scene !== "mountains"
        ? ice(look)
        : { mountains, hills, desert, plains: hills }[scene](look);
    // A peak has its range on both sides, and only a pass before it.
    const isInRange = isPeak && scene === "mountains";
    const share = isBehind ? 0.3 : 0.62;
    const ground = landmark
      ? lowered(whole, (x) =>
          isInRange
            ? share + 0.42 * ease(60, 300, Math.abs(x - peakAt))
            : share,
        )
      : whole;
    // What is behind the land has to be there first.
    const land = isBehind ? canvas.layer() : canvas;
    if (scene === "desert" && style) {
      // The town lies in the gap behind the great dune.
      drawRelief({ ...view, canvas: land }, { ...ground, near: 4.2 });
      if (isBehind) canvas.over(land);
      const [from, to] = isMirrored ? [210, 540] : [460, 790];
      const site = { foot: 15, tall: 62, away: 0.5, isBare: true };
      const isTown = isNear && !isInSand;
      const x = side(620);
      drawRibbon(view, style, {
        from,
        to,
        ...site,
        open: isTown && [x - half, x + half],
        between: () => isTown && place({ x, foot: 12, away: 0.42 }),
      });
      if (isInSand) place({ x: side(640), foot: 19, away: 0.3 });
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
      const relief = drawRelief({ ...view, canvas: land }, ground);
      if (!isFrozen) plantSlopes({ ...view, canvas: land }, ground, relief);
      if (isBehind) canvas.over(land);
    }
    if (isNear && isOnHill) {
      // On the crest of the hill behind the town.
      const x = side(630);
      const tops = canvas.skyline();
      const crest = (at: number) =>
        (canvas.y(tops[clamp(Math.round(at * scale), 0, canvas.width - 1)]) -
          horizon) /
        view.k;
      place({ x, foot: crest(x) + 5, away: 0.34 });
      // A wood on the slope around its foot, thinner toward both sides.
      for (let row = 0; row < 5; row++)
        drawWood(view, veilFor(view, 0.36, 20), {
          foot: (at) => crest(at) + 5 + 4 * row + 0.05 * Math.abs(at - x),
          size: 7.5,
          count: 60,
          seed: seed + 73 + row,
          from: x - 78,
          to: x + 78,
          gap: (at) => ease(30, 78, Math.abs(at - x)),
          kind: look.trees,
        });
    }
    const isBelow = isNear && !isOnHill;
    if (scene !== "desert" && style) {
      const foot = scene === "mountains" ? 40 : 34;
      const [from, to] = isMirrored ? [250, 690] : [310, 750];
      meet(560, foot + 5, 26, foot - 3);
      const x = side(545);
      drawRibbon(view, style, {
        from,
        to,
        foot,
        tall: 54,
        away: scene === "mountains" ? 0.24 : 0.36,
        isBare: isFrozen,
        open: isBelow && [x - half, x + half],
        between: () => isBelow && place({ x, foot: foot - 8, away: 0.3 }),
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
    } else if (isBelow && !style) {
      // Alone in the valley, with a few trees around its foot.
      const x = side(575);
      if (isInWater)
        drawPool(view, { x, half: half * 1.6, foot: 19, deep: 24 });
      place({ x, foot: 18, away: 0.24, deep: 20 });
      if (isWild)
        drawWood(view, veilFor(view, 0.24, 50), {
          foot: (x) => 27 + 4 * Math.sin(x / 23),
          size: 9,
          count: 40,
          seed: seed + 72,
          from: x - half - 90,
          to: x + half + 90,
          gap: (at) => (Math.abs(at - x) < half ? 1 : 0),
          kind: look.trees,
        });
    }
    if (isWild) {
      const kind = look.trees;
      const edge = nearEdge(isMirrored);
      feet = (x) => edge(x) + 14;
      drawWood(view, veilFor(view, 0.05, 130), {
        foot: feet,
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
  const near = part(light.near);
  const sink = (
    { data, width, rows }: Canvas,
    [from, to]: readonly [number, number] = SHADE,
  ) => {
    for (let row = 0; row < rows; row++) {
      const shade = ease(from * height, to * height, canvas.y(row));
      if (shade === 0) continue;
      const last = (row + 1) * width * 4;
      for (let i = row * width * 4; i < last; i += 4) {
        const cover = data[i + 3];
        data[i] += (near[0] * cover - data[i]) * shade;
        data[i + 1] += (near[1] * cover - data[i + 1]) * shade;
        data[i + 2] += (near[2] * cover - data[i + 2]) * shade;
      }
    }
  };
  sink(canvas);

  const { width, rows } = canvas;
  let tops = canvas.skyline();
  let wall = "";
  const skyline = (from: number, to = from) => {
    const [a, b] = [from, to].map((x) =>
      clamp(Math.round(x * scale), 0, width - 1),
    );
    let best = rows;
    for (let x = a; x <= b; x++) best = Math.min(best, tops[x]);
    return (top + best) / scale;
  };
  // We stand on a house ourselves, so there can be one more anywhere on land.
  const close = spots?.isHome ? options.near : null;
  /** Draws that place on one side, at one of the heights it has. */
  const stand = (isFlipped: boolean, which = 0) => {
    if (!spots || !close) return;
    const long = Math.round(NEAR_SHADE[1] * height * scale) - top;
    const layer = close.isLater ? canvas : canvas.longLayer(long);
    // On the left it is the same as in a mirror, but for the light.
    const lamp = { ...view.lamp };
    if (isFlipped) lamp.right *= -1;
    const { sea } = spots;
    const hasSea = sea !== null;
    const middle = isFlipped ? 150 : 850;
    const isInSea = hasSea && middle > sea.from && middle < sea.to;
    const edge = feet;
    const woodAt = edge && ((x: number) => edge(isFlipped ? 1000 - x : x));
    const own = {
      ...view,
      canvas: layer,
      lamp,
      spots: undefined,
      hasSea,
      isInSea,
      woodAt: woodAt ?? undefined,
    };
    const { draw } = close.heights?.[which] ?? close;
    const drawn = draw(own, options.words);
    spots.near = { place: close, near: drawn, isFlipped };
    if (close.seen) {
      // So many dots across share it: four on a large screen, and two on bare
      // sand, where one would see them.
      const step = Math.round((hasSea && !isInSea ? 1.6 : 3.3) * scale);
      const seen = close.seen(own, options.words);
      liftOut(canvas, view, near, seen, isFlipped, Math.max(1, step));
    }
    if (close.isLater) return;
    if (options.words && !close.isBehindWords)
      sinkBeside(layer, options.words, near);
    if (isFlipped) layer.flip();
    sink(layer, NEAR_SHADE);
    canvas.over(layer);
    // Its wall goes on below the land, from one row above the end of that.
    const link = pngLink(width, long - rows + 1, layer.pixels(rows - 1));
    wall = `<image y="${(top + rows - 1) / scale}" width="${width / scale}" height="${(long - rows + 1) / scale}" preserveAspectRatio="none" href="${link}"/>`;
    tops = canvas.skyline();
  };
  const isLeft =
    spots && close ? isNearLeft(spots, sun, moon, close, view) : false;
  // Planets and names go above most of them, so those are there first.
  if (!close?.heights) stand(isLeft);

  let picture = "";
  const readPicture = () => {
    // Nothing but sky is above this row.
    const first = Math.max(0, tops.reduce((a, b) => Math.min(a, b)) - 1);
    const y = (top + first) / scale;
    const link = pngLink(width, rows - first, canvas.pixels(first));
    return `<image y="${y}" width="${width / scale}" height="${(rows - first) / scale}" preserveAspectRatio="none" href="${link}"/>`;
  };
  const end = (top + rows) / scale;
  return {
    defs: `<linearGradient id="${uid}sky" x1="0" y1="0" x2="0" y2="1"><stop offset=".08" stop-color="${light.high}"/><stop offset=".42" stop-color="${light.middle}"/><stop offset=".66" stop-color="${light.low}"/></linearGradient>`,
    putNear(taken) {
      if (!spots || !close?.heights) return;
      const outlines = close.heights.map(({ outline }) =>
        outline(view, options.words),
      );
      const seen = taken.flatMap(([a, up, b, down]): Box[] => {
        // The land may hide the lower part of a low Sun already, but there can
        // be sky below the leaves of a palm.
        const lowest = tops
          .slice(Math.max(0, Math.round(a * scale)), Math.round(b * scale))
          .reduce((x, y) => Math.max(x, y), 0);
        const land = (top + lowest) / scale;
        return up < land ? [[a, up, b, Math.min(down, land - GAP)]] : [];
      });
      const room = findRoom(
        outlines,
        seen,
        spots.landmark,
        isLeft,
        close.steady?.(sun),
      );
      stand(room.isFlipped, room.height);
    },
    get land() {
      picture ||= readPicture();
      return `<g${motion ? ` class="${uid}land"` : ""}><rect y="${n(end - 1)}" width="${WIDTH}" height="${n(height * 1.1 - end)}" fill="${light.near}"/>${wall}${picture}</g>`;
    },
    style: `.${uid}land{animation:${uid}rise 1.4s cubic-bezier(.23,1,.32,1) both}
@keyframes ${uid}rise{from{transform:translateY(${n(height * 0.05)}px);opacity:0}}`,
    skyline,
    spots,
    landmark: isNear ? stands : null,
  };
}

/**
 * Lets the shade begin lower on the side of a place that is a part of the land.
 * The land has gone into its own shade here already, and that of the words comes
 * over it later, so it gets back as much contrast as both of them take.
 */
function liftOut(
  canvas: Canvas,
  { horizon }: View,
  shade: Rgb,
  seen: SeenIn,
  isFlipped: boolean,
  step: number,
) {
  const { data, width, rows, scale } = canvas;
  const height = horizon / 0.665;
  const top = Math.max(0, Math.floor(canvas.row(SHADE[0] * height)));
  // The other side stays as it is.
  const from = isFlipped ? 0 : Math.floor(0.3 * width);
  const to = isFlipped ? Math.floor(0.7 * width) : width;
  // It changes slowly, so two rows and a few dots share it.
  for (let row = top; row < rows; row += 2) {
    const y = canvas.y(row + 0.5);
    const sunk = ease(SHADE[0] * height, SHADE[1] * height, y);
    const plain = (1 - sunk) * (1 - shadeOn({ horizon }, y));
    const shareAt = seen(y, plain);
    const end = Math.min(rows, row + 2);
    for (let column = from; column < to; column += step) {
      const x = (column + step / 2) / scale;
      const share = shareAt(isFlipped ? 1000 - x : x);
      const most = Math.min(MOST, share / Math.max(plain, 0.001));
      if (Math.abs(most - 1) < 0.01) continue;
      const last = Math.min(to, column + step);
      for (let one = row; one < end; one++)
        for (let i = column; i < last; i++)
          stretch(data, (one * width + i) * 4, shade, most);
    }
  }
}

/** Gives a dot so many times its contrast to the shade. */
function stretch(data: Float32Array, at: number, shade: Rgb, most: number) {
  const cover = data[at + 3];
  const [r, g, b] = [shade[0] * cover, shade[1] * cover, shade[2] * cover];
  const [dr, dg, db] = [data[at] - r, data[at + 1] - g, data[at + 2] - b];
  // No part of a colour may come to its end before the others, or pale sand
  // would turn green.
  let more = most;
  if (r + dr * more > 255 * cover) more = (255 * cover - r) / dr;
  if (g + dg * more > 255 * cover) more = (255 * cover - g) / dg;
  if (b + db * more > 255 * cover) more = (255 * cover - b) / db;
  data[at] = r + dr * more;
  data[at + 1] = g + dg * more;
  data[at + 2] = b + db * more;
}
/** Deeper in the shade there is nothing left to bring back. */
const MOST = 14;

/** Lets the walls of a near place go into the shade beside long words. */
function sinkBeside(canvas: Canvas, words: Words, shade: Rgb) {
  const { data, width, rows, scale } = canvas;
  const last = Math.min(width, Math.ceil((words.right + 74) * scale));
  for (let row = 0; row < rows; row++) {
    const y = canvas.y(row);
    if (y < words.top - 44) continue;
    for (let column = Math.round(500 * scale); column < last; column++) {
      const share = shadeAt(words, column / scale, y);
      const i = (row * width + column) * 4;
      for (let at = 0; at < 3; at++)
        data[i + at] += (shade[at] * data[i + 3] - data[i + at]) * share;
    }
  }
}
