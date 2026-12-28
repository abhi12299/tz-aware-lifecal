import { ease } from "../noise";
import { pngLink } from "../png";
import { clamp, n } from "../svg";
import { Canvas, hash, noise2, type Rgb } from "./canvas";
import type { Look } from "./country";
import { growthOf } from "./growth";
import { blend } from "./light";
import { LENS, type Near, type NearPlace, type Words } from "./near";
import type { View } from "./view";

/**
 * A low rise in the land about seventy metres off, with new grass, or sand in a
 * desert. It is only nine metres below our eyes, so what is as large as a house
 * stands on it higher than the words. To the left it is lost in the shade.
 */
export interface Meadow extends Near {
  /** A place on it that is so many units below the horizon. */
  spot: (x: number, down: number) => Spot;
  /**
   * The place with all large things on it, as one picture. It lies over the
   * shade that the words stand on, or nobody could see the ground.
   */
  picture: (scenery: Scenery) => string;
}

export interface Spot {
  x: number;
  foot: number;
  /** Units for one metre there. */
  metre: number;
}

/** What is on the ground, and what shines on it. */
export interface Scenery {
  glows: Glow[];
  /** The share of light that what stands there leaves at a point of the picture. */
  shade: (x: number, y: number) => number;
  /** Draws the large things. */
  stand: (canvas: Canvas) => void;
}

/** Light that falls on the ground. */
export interface Glow {
  x: number;
  down: number;
  /** Red, green and blue as shares. */
  color: Rgb;
  /** At this many metres from it there is half of its light. */
  reach: number;
  /** Out of a door that faces us, or is turned to the right by so much. */
  door?: number;
}

/** We stand so many metres above it. */
const HIGH = 9;
/** The left edge of the picture, and its first row in units under the horizon. */
const LEFT = 676;
const TOP = 42;
/** Where it ends, as shares of the height. On a short screen the words are higher. */
const END = { tall: 0.756, short: 0.744 };
/** Without a line about the weather all other words are higher by this share. */
const LIFT = { tall: 0.018, short: 0.014 };
/** So many dots of the phone are one of the ground, across and down. */
const COARSE = { across: 3, down: 2 };
/** A way that feet have made, from the door of the large tent toward us. */
const WAY = { x: 856, down: 116, lean: -0.32, wide: 0.9 };

const SNOW: Rgb = [238, 243, 250];
const FRESH: Rgb = [122, 158, 66];
const EARTH: Rgb = [178, 156, 112];
const SAND: Rgb = [226, 196, 150];
const SCRUB: Rgb = [172, 160, 98];
const TULIPS: Rgb[] = [
  [206, 40, 34],
  [214, 48, 36],
  [222, 74, 40],
  [198, 34, 40],
  [236, 186, 66],
];

export const meadow: NearPlace<Meadow> = {
  busy: [700, 1000],
  isLater: true,
  draw(bare, words) {
    const { k } = bare;
    const height = bare.horizon / 0.665;
    const size = k < 0.9 ? "short" : "tall";
    const up = words ? 0 : LIFT[size] * height;
    const horizon = bare.horizon - up;
    const view = { ...bare, horizon };
    const spot = (x: number, down: number): Spot => ({
      x,
      foot: horizon + down * k,
      metre: (down / HIGH) * k,
    });
    const { foot, metre } = spot(0, 130);
    return {
      from: 700,
      to: 1010,
      foot,
      metre,
      down: HIGH,
      high: { from: 800, to: 1010, top: horizon + TOP * k },
      words,
      spot,
      picture: (scenery) =>
        paintMeadow(view, scenery, words, END[size] * height - up),
    };
  },
};

/** How far below the horizon its upper edge is. */
const crestAt = (x: number) =>
  81 +
  2.4 * Math.sin(x / 31) +
  1.2 * Math.sin(x / 11) +
  16 * (Math.max(0, 780 - x) / 100) ** 2;

/** From how many units below the horizon plants are drawn, and to where. */
const ROWS = [92, 168] as const;

/** What the parts of the picture share. */
interface Site {
  view: View;
  /** Its first column, first row and number of rows, in dots of the phone. */
  from: number;
  top: number;
  rows: number;
  /** Share of the air's colour in front of it. */
  mist: number;
  shine: ReturnType<typeof lightFrom>;
  ground: ReturnType<typeof groundOf>;
  /** How much of a flat place takes the light of the hour. */
  flat: number;
  /** How much of the ground is out of the shade, at a place and in that light. */
  seenAt: (x: number, down: number, much: number) => number;
}

function paintMeadow(
  view: View,
  { glows, shade, stand }: Scenery,
  words: Words | null,
  end: number,
): string {
  const { horizon, k, lamp, look } = view;
  const { scale, air } = view.canvas;
  const top = Math.round((horizon + TOP * k) * scale);
  const rows = Math.round(end * scale) - top;
  const last = (end - horizon) / k;
  const start = Math.max(LEFT, (words?.right ?? 0) + 14);
  const site: Site = {
    view,
    from: Math.floor(LEFT * scale),
    top,
    rows,
    mist: 0.03 + 0.5 * look.haze,
    shine: lightFrom(glows),
    ground: groundOf(look),
    flat: 0.1 + 0.72 * lamp.up,
    seenAt(x, down, much) {
      const left = ease(800, 700, x);
      // On the left even its upper edge dissolves, or it would be a cut-out.
      const edge = clamp((down - crestAt(x)) / (1.6 + 30 * left), 0, 1);
      const plain = 0.88 * ease(112, 178, down);
      const lit = clamp(2.4 * much, 0, 1);
      return (
        edge *
        ease(start, start + 84, x) *
        Math.max(0.88 - plain, lit) *
        (1 - ease(last - 50, last - 2, down))
      );
    },
  };
  const ground = paintGround(site, shade);
  // Only what has sharp edges needs every dot of the phone.
  const canvas = new Canvas(scale, top, rows, air, 1);
  plant(site, canvas);
  stand(canvas);
  return ground + sharpOf(canvas, site);
}

/**
 * The ground is a coarse picture of its own, as it has no sharp edges. No new
 * arrays are made in this loop, for it runs for all of the ground.
 */
function paintGround(
  { view, from, top, rows, mist, shine, ground, flat, seenAt }: Site,
  shade: Scenery["shade"],
): string {
  const { canvas, horizon, k, lamp } = view;
  const { scale, air } = canvas;
  const { sky, direct } = lamp;
  const wide = Math.ceil((canvas.width - from) / COARSE.across);
  const high = Math.ceil(rows / COARSE.down);
  const pixels = new Uint8ClampedArray(wide * high * 4);
  for (let row = 0; row < high; row++) {
    const y = (top + (row + 0.5) * COARSE.down) / scale;
    const down = (y - horizon) / k;
    if (down < 76) continue;
    const away = (HIGH * LENS) / down;
    for (let column = 0; column < wide; column++) {
      const dot = from + (column + 0.5) * COARSE.across;
      const x = dot / scale;
      const across = ((x - 500) * HIGH) / down;
      shine.on(across, away);
      const seen = seenAt(x, down, shine.much);
      if (seen < 0.004) continue;
      ground.on(x, down, across, away);
      const { color, rough } = ground;
      const left = shade(x, y);
      const lit = flat * rough * left;
      const open = 0.62 * rough * (0.7 + 0.3 * left);
      const o = (row * wide + column) * 4;
      const veiled = Math.min(canvas.width - 1, Math.floor(dot)) * 3;
      for (let c = 0; c < 3; c++) {
        const own =
          color[c] *
          (sky[c] * open + direct[c] * lit + 0.8 * shine.color[c] * rough);
        pixels[o + c] = stepped(own + (air[veiled + c] - own) * mist, 3);
      }
      pixels[o + 3] = stepped(255 * seen, 3);
    }
  }
  const { across, down } = COARSE;
  const at = [from / scale, top / scale] as const;
  return imageOf(at, [wide, high], [across / scale, down / scale], pixels);
}

/** Tufts of grass and the first tulips, each in the light where it stands. */
function plant(
  { view, rows, mist, shine, ground, flat, seenAt }: Site,
  canvas: Canvas,
) {
  const { horizon, k, lamp, look } = view;
  const { sky, direct } = lamp;
  const veil = new Float32Array(rows).fill(mist);
  /** Draws one between two heights in metres. */
  const grow = (
    { x, down }: Plant,
    [low, high]: [number, number],
    wide: number,
    color: Rgb,
    open: number,
  ) => {
    shine.on(((x - 500) * HIGH) / down, (HIGH * LENS) / down);
    const seen = seenAt(x, down, shine.much);
    if (seen < 0.1) return;
    const foot = horizon + down * k;
    const metre = (down / HIGH) * k;
    const half = Math.max(0.42, (wide / 2) * metre);
    const own = color.map(
      (v, c) =>
        v * (sky[c] * open + direct[c] * flat + 0.9 * shine.color[c] * open),
    ) as Rgb;
    const [y0, y1] = [foot - high * metre, foot - low * metre];
    canvas.box(x - half, y0, x + half, y1, own, veil, seen);
  };
  // Only a little straw comes out of snow.
  const isWhite = look.white >= 0.5;
  for (const tuft of plantsOf(look, isWhite ? 60 : 130, 81)) {
    const isPale = tuft.kind < 0.5;
    const color = isWhite ? EARTH : isPale ? ground.dry : ground.green;
    grow(tuft, [0, 0.16 + 0.16 * tuft.big], 0.05, color, isPale ? 0.72 : 0.42);
  }
  if (isWhite) return;
  // Tulips stand together in the grass, a few heads to a dot.
  const least = look.cover === "bare" ? 0.8 : 0.6;
  for (const tulip of plantsOf(look, 760, 71)) {
    if (tulip.crowd < least) continue;
    const color = TULIPS[Math.floor(5 * tulip.kind)];
    grow(tulip, [0.13, 0.34], 0.09 + 0.04 * tulip.big, color, 0.95);
  }
}

/** What the ground is like. Its values are for the last place it was asked for. */
function groundOf(look: Look) {
  const { white } = look;
  const growth = growthOf(look);
  const isBare = look.cover === "bare";
  const snowy = (color: Rgb) => blend(color, SNOW, 0.94 * white);
  const [dry, green, trodden] = [
    isBare ? blend(growth.grass, SAND, 0.6) : blend(growth.dry, FRESH, 0.2),
    isBare ? SCRUB : blend(growth.grass, FRESH, 0.72),
    isBare ? SAND : EARTH,
  ].map(snowy);
  const color: Rgb = [0, 0, 0];
  const at = {
    color,
    dry,
    green,
    /** How bright it is there, around 1. */
    rough: 1,
    on(x: number, down: number, across: number, away: number) {
      const patch = noise2(across * 0.33 + 40, away * 0.16, 23);
      const tuft = noise2(x * 0.11, down * 0.4, 24) - 0.5;
      const fine = noise2(x * 0.24, down * 0.8, 25) - 0.5;
      const blade = 0.6 * tuft + 0.4 * fine;
      const way =
        Math.abs(x - WAY.x - WAY.lean * (down - WAY.down)) / (down / HIGH);
      const trod =
        0.55 *
        ease(WAY.wide + 0.5, WAY.wide - 0.3, way + blade) *
        ease(WAY.down - 6, WAY.down, down);
      // In a desert there is only a tuft here and there.
      const grown = isBare
        ? 0.75 * ease(0.52, 0.72, patch + 0.6 * tuft)
        : ease(0.2, 0.62, patch + 0.3 * blade);
      for (let c = 0; c < 3; c++) {
        const bare = dry[c] + (green[c] - dry[c]) * grown;
        color[c] = bare + (trodden[c] - bare) * trod;
      }
      at.rough = 1 + (isBare ? 0.2 : 0.5) * blade;
    },
  };
  return at;
}

/** Something small that grows there. All but its place goes from 0 to 1. */
interface Plant {
  x: number;
  down: number;
  kind: number;
  big: number;
  /** How close together they stand there. */
  crowd: number;
}

/** Places for plants all over the ground, always the same for a land. */
const plantsOf = ({ seed }: Look, count: number, salt: number): Plant[] =>
  Array.from({ length: count }, (_, i) => {
    const [big, b, kind] = [1, 2, 3].map((j) => hash(i, j, seed + salt));
    const x = 712 + 290 * big;
    const down = ROWS[0] + (ROWS[1] - ROWS[0]) * b ** 0.8;
    const [across, away] = [((x - 500) * HIGH) / down, (HIGH * LENS) / down];
    const crowd = noise2(across * 0.42 + 9, away * 0.2, seed + 5);
    return { x, down, kind, big, crowd };
  }).filter(({ x, down }) => down >= crestAt(x) + 4);

/** The light of lamps on the ground, for the last place it was asked for. */
function lightFrom(glows: Glow[]) {
  const lamps = glows.map((glow) => ({
    ...glow,
    across: ((glow.x - 500) * HIGH) / glow.down,
    away: (HIGH * LENS) / glow.down,
    turn: Math.tan(glow.door ?? 0),
  }));
  const color: Rgb = [0, 0, 0];
  const at = {
    color,
    much: 0,
    on(across: number, away: number) {
      color.fill(0);
      at.much = 0;
      for (const lamp of lamps) {
        const [aside, near] = [across - lamp.across, lamp.away - away];
        let share =
          1 / (1 + (aside * aside + near * near) / (lamp.reach * lamp.reach));
        if (lamp.door !== undefined) {
          if (near < -0.3) continue;
          // It opens out from the door like a fan.
          const wide = 0.75 + 0.4 * Math.max(0, near);
          const middle = near * (lamp.turn - lamp.across / lamp.away);
          share *= ease(1.3, 0.5, Math.abs(aside - middle) / wide);
        }
        at.much += share;
        for (let c = 0; c < 3; c++) color[c] += lamp.color[c] * share;
      }
    },
  };
  return at;
}

/** Steps that nobody can see pack much smaller. */
const stepped = (value: number, step: number) =>
  Math.round(value / step) * step;

/** What is on a canvas, as a picture. */
function sharpOf(
  { data, width, rows, scale, top }: Canvas,
  { from }: Site,
): string {
  const wide = width - from;
  const pixels = new Uint8ClampedArray(wide * rows * 4);
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < wide; x++) {
      const i = (y * width + x + from) * 4;
      const cover = data[i + 3];
      if (cover < 0.02) continue;
      const o = (y * wide + x) * 4;
      for (let c = 0; c < 3; c++)
        pixels[o + c] = stepped(data[i + c] / cover, 6);
      pixels[o + 3] = stepped(255 * Math.min(1, cover), 15);
    }
  const at = [from / scale, top / scale] as const;
  return imageOf(at, [wide, rows], [1 / scale, 1 / scale], pixels);
}

/** A picture at a place, with the size of one of its dots in units. */
const imageOf = (
  [x, y]: readonly [x: number, y: number],
  [wide, rows]: readonly [number, number],
  [across, down]: readonly [number, number],
  pixels: Uint8ClampedArray,
) =>
  `<image x="${n(x)}" y="${n(y)}" width="${n(wide * across)}" height="${n(rows * down)}" preserveAspectRatio="none" href="${pngLink(wide, rows, pixels, true)}"/>`;
