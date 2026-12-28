import { ease } from "../noise";
import { pngLink } from "../png";
import { clamp, n } from "../svg";
import { BANK_FROM, bankAt, drawBank } from "./bank";
import { Canvas, hash, noise2, type Rgb } from "./canvas";
import type { Look } from "./country";
import { growthOf, isWooded } from "./growth";
import { blend } from "./light";
import { LENS, type Near, type NearPlace, type Words } from "./near";
import type { View } from "./view";

/**
 * A low rise in the land about seventy metres off, with new grass, or sand in a
 * desert. It is only nine metres below our eyes, so what is as large as a house
 * stands on it higher than the words. It is a part of the land: behind it the
 * plain goes on, or trees stand, and the shade of the words begins lower there.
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
/** The left edge of the ground, and of the tents and flowers. */
const LEFT = { wood: 600, open: 500, coast: BANK_FROM, tents: 700 };
/** Their first rows, in units under the horizon. */
const TOP = { ground: 14, tents: 42 };
/** Where it ends, as shares of the height. On a short screen the words are higher. */
const END = { tall: 0.756, short: 0.744 };
/** Without a line about the weather all other words are higher by this share. */
const LIFT = { tall: 0.018, short: 0.014 };
/** So many dots of the phone are one of the ground, across and down. */
const COARSE = { wood: [3, 2], open: [4, 3], coast: [5, 4] } as const;
/**
 * Where the two tents stand: across, units under the horizon, and half their
 * width and their height in metres. What they hide is not drawn.
 */
export const TENTS = {
  large: { x: 868, down: 109, radius: 5, tall: 5 },
  small: { x: 962, down: 97, radius: 3.1, tall: 3.7 },
};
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
  // The beach goes on into it, and open water does not. That counts a little more
  // than the Sun or the Moon behind it, which stand higher than the tents.
  minds({ spots: { sea }, at }) {
    if (!sea) return 0;
    const middle = at(850);
    return middle > sea.from && middle < sea.to ? 3.5 : 0;
  },
  seen(view, words) {
    const { k } = view;
    const horizon = view.horizon - liftOf(view, words);
    const day = daylight({ ...view, horizon }, words);
    const edge = edgeOf(view);
    return (y, plain) => {
      const down = (y - horizon) / k;
      const isHidden = hiddenIn(down, k);
      return (x) => {
        if (isHidden(x)) return 0;
        const light = day(x, down);
        // The grass comes over it later, so only what that leaves is needed.
        // Below the grass it is plain, and packs smaller.
        const grass = light * edge(x, down);
        return (Math.max(plain, light) - grass) / (1 - grass);
      };
    };
  },
  draw(bare, words) {
    const { k } = bare;
    const height = bare.horizon / 0.665;
    const up = liftOf(bare, words);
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
      high: { from: 800, to: 1010, top: horizon + TOP.tents * k },
      words,
      spot,
      picture: (scenery) =>
        paintMeadow(view, scenery, words, END[sizeOf(k)] * height - up),
    };
  },
};

const sizeOf = (k: number) => (k < 0.9 ? "short" : "tall");

/** How much higher it is, as all words are without a line about the weather. */
const liftOf = (
  { horizon, k }: Pick<View, "horizon" | "k">,
  words: Words | null,
) => (words ? 0 : (LIFT[sizeOf(k)] * horizon) / 0.665);

/**
 * Where trees stand behind it, it goes back to their feet: so far below the
 * horizon. To the left it falls away.
 */
const crestOf =
  ({ woodAt }: Pick<View, "woodAt">) =>
  (x: number) =>
    Math.min(78, (woodAt?.(x) ?? 78) + 5) +
    1.8 * Math.sin(x / 31) +
    1.2 * Math.sin(x / 11) +
    0.8 * Math.sin(x / 4.3) +
    12 * (Math.max(0, 770 - x) / 100) ** 2;

/**
 * What the tents hide in a row, a little less than they really do: from where to
 * where for each of them. These loops run for all of the ground, so all that can
 * be is worked out once for a row or a column.
 */
function hiddenIn(down: number, k: number): (x: number) => boolean {
  const half = ({ down: foot, radius, tall }: (typeof TENTS)["large"]) => {
    const metre = foot / HIGH;
    const up = (foot - down) / metre / tall;
    if (up <= 0 || up >= 0.7) return -1;
    return (up < 0.36 ? 0.88 : 0.58) * radius * metre * k;
  };
  const { large, small } = TENTS;
  const [a, b] = [half(large), half(small)];
  return (x) => Math.abs(x - large.x) < a || Math.abs(x - small.x) < b;
}

/** The values of something for each unit across. */
function columns(valueAt: (x: number) => number): (x: number) => number {
  const values = Float32Array.from({ length: 1024 }, (_, x) => valueAt(x));
  return (x) => values[x | 0];
}

/** Over a plain or sand the grass runs back into the land, but not into the sea. */
const isOpen = ({ look, hasSea }: Pick<View, "look" | "hasSea">) =>
  !hasSea && !isWooded(look.cover);

/**
 * How much of the ground is its own and not the land behind it, from 0 to 1. In
 * front of trees and the sea it has an edge, for there it would look like glass.
 */
function edgeOf(
  view: Pick<View, "look" | "woodAt" | "hasSea">,
): (x: number, down: number) => number {
  const { look, hasSea } = view;
  if (!isOpen(view)) {
    const crest = columns(hasSea ? bankAt : crestOf(view));
    return (x, down) => clamp((down - crest(x)) / 1.6, 0, 1);
  }
  // Dunes are seen down to the camp, for each has its own light and shade.
  const back = look.cover === "bare" ? 48 : 20;
  const uneven = columns((x) => 5 * Math.sin(x / 23) + 4 * Math.sin(x / 9));
  const side = columns((x) => ease(505, 660, x));
  return (x, down) => ease(back, back + 34, down + uneven(x)) * side(x);
}

/**
 * How much is seen of the ground, from 0 in the shade to 1. The shade that the
 * words stand on begins at one height beside them, and lower down at the tents.
 * That line runs out of the picture, so that the light has no shape of its own.
 */
function daylight(
  view: Pick<View, "horizon" | "k" | "look" | "hasSea">,
  words: Words | null,
) {
  const { horizon, k } = view;
  // Trees take many bytes, so fewer of them come out of the shade. Over water it
  // comes slowly, or there would be an upright line in it.
  const land = isOpen(view) ? [310, 480] : [500, 670];
  const [from, until] = view.hasSea ? [430, 710] : land;
  const start = Math.max(590, words?.right ?? 0) + 6;
  const wide = clamp(850 - start, 120, 230);
  // It keeps above the words, and goes down only after them.
  const above = words ? (words.top - horizon) / k - SOFT : 80;
  const beside = clamp(above, 46, 70);
  const line = columns(
    (x) =>
      46 +
      (beside - 46) * ease(330, 620, x) +
      (142 - beside) * ease(start + 6, start + wide, x) +
      8 * ease(800, 1000, x) +
      2 * Math.sin(x / 26),
  );
  const most = columns((x) => 0.9 * ease(from, until, x));
  return (x: number, down: number) =>
    most(x) * ease(line(x) + SOFT, line(x) - SOFT, down);
}
/** Half the way from light to shade, in units of height. */
const SOFT = 50;

/** From how many units below the horizon plants are drawn, and to where. */
const ROWS = [92, 168] as const;

/** What the parts of the picture share. */
interface Site {
  view: View;
  /** Its first column, first row and number of rows, in dots of the phone. */
  from: number;
  coarse: readonly [across: number, down: number];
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
  const land = isOpen(view) ? "open" : "wood";
  const kind = view.hasSea ? "coast" : land;
  const top = Math.round((horizon + TOP.ground * k) * scale);
  const rows = Math.round(end * scale) - top;
  const last = (end - horizon) / k;
  const start = Math.max(LEFT.tents, (words?.right ?? 0) + 14);
  const day = daylight(view, words);
  const edge = edgeOf(view);
  const site: Site = {
    view,
    from: Math.floor(LEFT[kind] * scale),
    coarse: COARSE[kind],
    top,
    rows,
    mist: 0.03 + 0.5 * look.haze,
    shine: lightFrom(glows),
    ground: groundOf(view),
    flat: 0.1 + 0.72 * lamp.up,
    seenAt(x, down, much) {
      const lit = clamp(2.4 * much, 0, 1) * ease(start, start + 84, x);
      return (
        edge(x, down) *
        Math.max(day(x, down), lit) *
        (1 - ease(last - 50, last - 2, down))
      );
    },
  };
  const ground = paintGround(site, shade);
  // Only what has sharp edges needs every dot of the phone.
  const high = Math.round((horizon + TOP.tents * k) * scale);
  const canvas = new Canvas(scale, high, top + rows - high, air, 1);
  if (view.hasSea) {
    drawBank({ ...view, canvas }, site.mist);
    fade(canvas, (x, y) => day(x, (y - horizon) / k));
  }
  plant(site, canvas);
  stand(canvas);
  const sharp = view.hasSea
    ? sharpOf(canvas, BANK_FROM, 5)
    : sharpOf(canvas, LEFT.tents, 15);
  return ground + sharp;
}

/**
 * The ground is a coarse picture of its own, as it has no sharp edges. No new
 * arrays are made in this loop, for it runs for all of the ground.
 */
function paintGround(
  { view, from, coarse, top, rows, mist, shine, ground, flat, seenAt }: Site,
  shade: Scenery["shade"],
): string {
  const { canvas, horizon, k, lamp } = view;
  const { scale, air } = canvas;
  const { sky, direct } = lamp;
  const wide = Math.ceil((canvas.width - from) / coarse[0]);
  const high = Math.ceil(rows / coarse[1]);
  const pixels = new Uint8ClampedArray(wide * high * 4);
  // Sand turns green in much light from the sky.
  const skylight = view.look.cover === "bare" ? 0.06 : 0.28;
  for (let row = 0; row < high; row++) {
    const y = (top + (row + 0.5) * coarse[1]) / scale;
    const down = (y - horizon) / k;
    if (down < TOP.ground) continue;
    const away = (HIGH * LENS) / down;
    const isHidden = hiddenIn(down, k);
    for (let column = 0; column < wide; column++) {
      const dot = from + (column + 0.5) * coarse[0];
      const x = dot / scale;
      const o = (row * wide + column) * 4;
      if (isHidden(x)) {
        // The same as the dot before it, which packs to nothing.
        pixels.copyWithin(o, o - 4, o);
        continue;
      }
      const across = ((x - 500) * HIGH) / down;
      shine.on(across, away);
      const seen = seenAt(x, down, shine.much);
      if (seen < 0.004) continue;
      ground.on(x, down, across, away);
      const { color, rough } = ground;
      const left = shade(x, y);
      // Farther back it is as bright as the plain is.
      const { far } = ground;
      const lit = (flat + (0.08 + 0.1 * lamp.up) * far) * rough * left;
      const open = (0.62 + skylight * far) * rough * (0.7 + 0.3 * left);
      const veiled = Math.min(canvas.width - 1, Math.floor(dot)) * 3;
      for (let c = 0; c < 3; c++) {
        const own =
          color[c] *
          (sky[c] * open + direct[c] * lit + 0.8 * shine.color[c] * rough);
        pixels[o + c] = stepped(own + (air[veiled + c] - own) * mist, 4);
      }
      pixels[o + 3] = stepped(255 * seen, 5);
    }
  }
  const at = [from / scale, top / scale] as const;
  const size = [coarse[0] / scale, coarse[1] / scale] as const;
  return imageOf(at, [wide, high], size, pixels);
}

/** Tufts of grass and the first tulips, each in the light where it stands. */
function plant(
  { view, mist, shine, ground, flat, seenAt }: Site,
  canvas: Canvas,
) {
  const { horizon, k, lamp, look } = view;
  const { scale } = canvas;
  const { sky, direct } = lamp;
  const veil = new Float32Array(canvas.rows).fill(mist);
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
    if (seen < 0.1 || hiddenIn(down, k)(x)) return;
    const foot = horizon + down * k;
    const metre = (down / HIGH) * k;
    const own = color.map((v, c) => {
      const light =
        sky[c] * open + direct[c] * flat + 0.9 * shine.color[c] * open;
      return stepped(v * light, 12);
    }) as Rgb;
    // On whole dots they are sharp, and pack smaller.
    const dots = (units: number) => Math.round(units * scale);
    const left = dots(x);
    const right = left + Math.max(1, dots(wide * metre));
    const [top, end] = [dots(foot - high * metre), dots(foot - low * metre)];
    canvas.box(
      left / scale,
      top / scale,
      right / scale,
      Math.max(top + 1, end) / scale,
      own,
      veil,
      stepped(seen, 0.2),
    );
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
  for (const tulip of plantsOf(look, 600, 71)) {
    if (tulip.crowd < least) continue;
    const color = TULIPS[Math.floor(5 * tulip.kind)];
    grow(tulip, [0.13, 0.34], 0.09 + 0.04 * tulip.big, color, 0.95);
  }
}

/** What the ground is like. Its values are for the last place it was asked for. */
function groundOf(view: View) {
  const { look } = view;
  const { white } = look;
  const growth = growthOf(look);
  const isBare = look.cover === "bare";
  const hasLandBehind = isOpen(view);
  const snowy = (color: Rgb) => blend(color, SNOW, 0.94 * white);
  const [dry, green, trodden] = [
    isBare ? blend(growth.grass, SAND, 0.6) : blend(growth.dry, FRESH, 0.2),
    isBare ? SCRUB : blend(growth.grass, FRESH, 0.72),
    isBare ? SAND : EARTH,
  ].map(snowy);
  const land = snowy(blend(growth.grass, growth.dry, 0.4));
  const color: Rgb = [0, 0, 0];
  const at = {
    color,
    dry,
    green,
    /** How bright it is there, around 1. */
    rough: 1,
    /** How far it has become the open land behind it, from 0 to 1. */
    far: 0,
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
      at.far = hasLandBehind ? ease(98, 44, down) : 0;
      for (let c = 0; c < 3; c++) {
        const bare = dry[c] + (green[c] - dry[c]) * grown;
        const own = bare + (trodden[c] - bare) * trod;
        color[c] = own + (land[c] - own) * 0.8 * at.far;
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
  });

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

/** Leaves only a share of what is on a canvas so far. */
function fade(
  { data, width, rows, scale, ...canvas }: Canvas,
  shareAt: (x: number, y: number) => number,
) {
  for (let row = 0; row < rows; row++) {
    const y = (row + 0.5 + canvas.top) / scale;
    for (let x = Math.floor(BANK_FROM * scale); x < width; x++) {
      const at = (row * width + x) * 4;
      if (data[at + 3] === 0) continue;
      const share = shareAt(x / scale, y);
      for (let c = 0; c < 4; c++) data[at + c] *= share;
    }
  }
}

/**
 * What is on a canvas from a place across on, as a picture. Its opacity goes in
 * steps, which must be small where wide and pale things sink into the shade.
 */
function sharpOf(
  { data, width, rows, scale, top }: Canvas,
  left: number,
  step: number,
): string {
  const from = Math.floor(left * scale);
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
      pixels[o + 3] = stepped(255 * Math.min(1, cover), step);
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
