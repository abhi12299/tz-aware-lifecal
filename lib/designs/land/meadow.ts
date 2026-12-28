import { ease } from "../noise";
import { pngLink } from "../png";
import { clamp, n } from "../svg";
import { hash, noise2, type Rgb, type Veil } from "./canvas";
import { growthOf, isWooded } from "./growth";
import { blend, type Lamp } from "./light";
import { LENS, NEAR_AIR, type Near, type NearPlace, type Words } from "./near";
import { drawWood } from "./trees";
import { type View, veilFor } from "./view";

/**
 * A green rise in the land about seventy metres off. It is only nine metres
 * below our eyes, so what is as large as a house stands on it above the shade
 * that the words are in. To the left it falls away into that shade.
 */
export interface Meadow extends Near {
  /** Dots per unit, for pictures of what stands there. */
  scale: number;
  /** A place on it that is so many units below the horizon. */
  spot: (x: number, down: number) => Spot;
  /**
   * The grass around what stands there once more, as a picture that goes over
   * the shade behind the words. It is lit by those lamps as well.
   */
  lift: (glows: Glow[]) => string;
}

export interface Spot {
  x: number;
  foot: number;
  /** Units for one metre there. */
  metre: number;
}

/** Light that falls on the grass. */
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
/** Where its grass ends below, in units under the horizon. */
const END = 196;
/** A way that feet have made, from the door of the large tent toward us. */
const WAY = { x: 856, down: 116, lean: -0.32, wide: 0.9 };

const SNOW: Rgb = [238, 243, 250];
const FRESH: Rgb = [122, 158, 66];
const EARTH: Rgb = [178, 156, 112];
const TULIPS: Rgb[] = [
  [206, 40, 34],
  [214, 48, 36],
  [222, 74, 40],
  [198, 34, 40],
  [236, 186, 66],
];

export const meadow: NearPlace<Meadow> = {
  busy: [700, 1000],
  isBehindWords: true,
  draw: drawMeadow,
};

/** How far below the horizon its upper edge is. */
const crestAt = (x: number) =>
  81 +
  2.4 * Math.sin(x / 31) +
  1.2 * Math.sin(x / 11) +
  34 * (Math.max(0, 775 - x) / 100) ** 2;

function drawMeadow(view: View, words: Words | null): Meadow {
  const { canvas, horizon, k } = view;
  const { scale } = canvas;
  const veil = veilFor(view, NEAR_AIR, 260);
  plantBehind(view, veil);
  const lawn = growLawn(view);
  if (view.look.white < 0.5) plantTulips(view, lawn);
  layLawn(view, veil, lawn);
  const spot = (x: number, down: number): Spot => ({
    x,
    foot: horizon + down * k,
    metre: (down / HIGH) * k,
  });
  return {
    from: 690,
    to: 1010,
    foot: spot(0, 130).foot,
    metre: spot(0, 130).metre,
    down: HIGH,
    high: { from: 800, to: 1010, top: horizon + 40 * k },
    words,
    scale,
    spot,
    lift: (glows) => lightUp(view, veil, lawn, words, glows),
  };
}

/** A few trees behind the rise, where any grow, so that it is not a bare edge. */
function plantBehind(view: View, veil: Veil) {
  const { look } = view;
  const isWood = isWooded(look.cover);
  const kind = look.trees;
  const size = isWood ? (kind === "fir" ? 36 : 25) : 11;
  drawWood(view, veil, {
    foot: (x) => crestAt(x) + 3,
    size,
    count: isWood ? 9 : 5,
    seed: look.seed + 61,
    from: 884,
    to: 1016,
    kind: isWood ? kind : "broad",
  });
}

/** Where a point of the ground is, in metres across and away from us. */
const onGround = (x: number, down: number) => ({
  across: ((x - 500) * HIGH) / down,
  away: (HIGH * LENS) / down,
});

/**
 * The ground before any light falls on it, dot by dot. It is needed twice, in
 * the light of the hour and in that of the lamps, and takes long to work out.
 */
interface Lawn {
  /** Its first column and row on the canvas, and its size in dots. */
  from: number;
  top: number;
  wide: number;
  rows: number;
  /** For each dot: red, green, blue, light from above, from the sky, cover. */
  dots: Float32Array;
}
const PARTS = 6;

/** New grass between last year's straw, or snow. */
function growLawn({ canvas, horizon, k, look }: View): Lawn {
  const { scale } = canvas;
  const from = Math.floor(655 * scale);
  const top = Math.max(0, Math.floor(canvas.row(horizon + 74 * k)));
  const end = Math.min(canvas.rows, Math.ceil(canvas.row(horizon + END * k)));
  const [wide, rows] = [canvas.width - from, end - top];
  const dots = new Float32Array(wide * rows * PARTS);
  const growth = growthOf(look);
  const fresh = blend(growth.grass, FRESH, 0.72);
  const straw = blend(growth.dry, FRESH, 0.2);
  for (let px = 0; px < wide; px++) {
    const x = (from + px) / scale;
    const crest = canvas.row(horizon + crestAt(x) * k) - top;
    for (let py = Math.max(0, Math.floor(crest)); py < rows; py++) {
      const down = (canvas.y(top + py) - horizon) / k;
      const across = ((x - 500) * HIGH) / down;
      const patch = noise2(across * 0.33 + 40, (HIGH * LENS * 0.16) / down, 23);
      const cover =
        clamp(py + 1 - crest, 0, 1) * ease(672, 772, x + 40 * (patch - 0.5));
      if (cover === 0) continue;
      const tuft = noise2(x * 0.21, down * 0.62, 24) - 0.5;
      const blade = 0.6 * noise2(x * 0.9, down * 1.05, 25) - 0.3 + 0.7 * tuft;
      const way =
        Math.abs(x - WAY.x - WAY.lean * (down - WAY.down)) / (down / HIGH);
      const trod =
        0.55 *
        ease(WAY.wide + 0.5, WAY.wide - 0.3, way + blade) *
        ease(WAY.down - 6, WAY.down, down);
      const green = ease(0.2, 0.62, patch + 0.3 * blade);
      const white = look.white * (0.94 - 0.3 * trod);
      const at = (py * wide + px) * PARTS;
      for (let c = 0; c < 3; c++) {
        const grass = straw[c] + (fresh[c] - straw[c]) * green;
        const bare = grass + (EARTH[c] - grass) * trod;
        dots[at + c] = bare + (SNOW[c] - bare) * white;
      }
      dots[at + 3] = 1 + 0.5 * blade;
      dots[at + 4] = 0.62 + 0.26 * blade;
      dots[at + 5] = cover;
    }
  }
  return { from, top, wide, rows, dots };
}

/** The first tulips, a few heads to a dot. They stand together in the grass. */
function plantTulips({ canvas, horizon, k, look }: View, lawn: Lawn) {
  const { scale } = canvas;
  const { from, top, wide, rows, dots } = lawn;
  /** A box in units, laid over the grass that is there. */
  const box = (
    [left, high, right, low]: [number, number, number, number],
    color: Rgb,
    lit: number,
    open: number,
  ) => {
    const [x0, x1] = [left * scale - from, right * scale - from];
    const [y0, y1] = [canvas.row(high) - top, canvas.row(low) - top];
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(rows, y1); y++)
      for (let x = Math.max(0, Math.floor(x0)); x < Math.min(wide, x1); x++) {
        const share =
          (Math.min(x + 1, x1) - Math.max(x, x0)) *
          (Math.min(y + 1, y1) - Math.max(y, y0));
        const at = (y * wide + x) * PARTS;
        const parts = [...color, lit, open];
        for (let i = 0; i < 5; i++)
          dots[at + i] += (parts[i] - dots[at + i]) * share;
      }
  };
  for (let i = 0; i < 760; i++) {
    const [a, b, c] = [1, 2, 3].map((j) => hash(i, j, look.seed + 71));
    const x = 712 + 290 * a;
    const down = 92 + 76 * b ** 0.8;
    if (down < crestAt(x) + 4) continue;
    const { across, away } = onGround(x, down);
    if (noise2(across * 0.42 + 9, away * 0.2, look.seed + 5) < 0.6) continue;
    const metre = (down / HIGH) * k;
    const y = horizon + down * k;
    const half = (0.045 + 0.02 * a) * metre;
    box([x - 0.2, y - 0.2 * metre, x + 0.2, y], [92, 128, 58], 0.6, 0.5);
    const color = TULIPS[Math.floor(5 * c)];
    box(
      [x - half, y - 0.34 * metre, x + half, y - 0.15 * metre],
      color,
      1,
      0.95,
    );
  }
}

/** How much of the light of the hour falls on flat ground. */
const flatIn = (lamp: Lamp) => 0.1 + 0.72 * lamp.up;

/** The ground in the light of the hour, as a part of the land. */
function layLawn(view: View, veil: Veil, lawn: Lawn) {
  const { canvas, lamp } = view;
  const { sky, direct } = lamp;
  const { from, top, wide, rows, dots } = lawn;
  const flat = flatIn(lamp);
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < wide; x++) {
      const at = (y * wide + x) * PARTS;
      const cover = dots[at + 5];
      if (cover === 0) continue;
      const [lit, open] = [dots[at + 3] * flat, dots[at + 4]];
      canvas.dot(
        from + x,
        top + y,
        dots[at] * (sky[0] * open + direct[0] * lit),
        dots[at + 1] * (sky[1] * open + direct[1] * lit),
        dots[at + 2] * (sky[2] * open + direct[2] * lit),
        cover,
        veil[top + y],
      );
    }
}

/**
 * The ground once more with the light of lamps on it. Most of it comes out of
 * the shade at the tents, and elsewhere as much as that light reaches.
 */
function lightUp(
  { canvas, horizon, k, lamp }: View,
  veil: Veil,
  { from, top, wide, rows, dots }: Lawn,
  words: Words | null,
  glows: Glow[],
): string {
  const { scale, air } = canvas;
  const flat = flatIn(lamp);
  const right = words ? words.right : 0;
  const pixels = new Uint8ClampedArray(wide * rows * 4);
  const at = glows.map((glow) => ({
    ...glow,
    ...onGround(glow.x, glow.down),
    turn: Math.tan(glow.door ?? 0),
  }));
  for (let y = 0; y < rows; y++) {
    const down = (canvas.y(top + y) - horizon) / k;
    const away = (HIGH * LENS) / down;
    const low = 1 - ease(146, END - 4, down);
    const lifted = 0.86 * (1 - ease(112, 176, down));
    const mist = veil[top + y];
    for (let px = 0; px < wide; px++) {
      const i = (y * wide + px) * PARTS;
      const x = (from + px) / scale;
      const cover = dots[i + 5] * ease(right + 14, right + 80, x);
      if (cover === 0) continue;
      const across = ((x - 500) * HIGH) / down;
      let [sum, r, g, b] = [0, 0, 0, 0];
      for (const glow of at) {
        const [aside, near] = [across - glow.across, glow.away - away];
        let share =
          1 / (1 + (aside * aside + near * near) / (glow.reach * glow.reach));
        if (glow.door !== undefined) {
          if (near < -0.3) continue;
          // It opens out from the door like a fan.
          const wide = 0.75 + 0.4 * Math.max(0, near);
          const middle = near * (glow.turn - glow.across / glow.away);
          share *= ease(1.3, 0.5, Math.abs(aside - middle) / wide);
        }
        sum += share;
        r += glow.color[0] * share;
        g += glow.color[1] * share;
        b += glow.color[2] * share;
      }
      const seen = Math.max(
        clamp(2.4 * sum, 0, 1) * low,
        lifted * ease(690, 800, x),
      );
      const light = [r, g, b];
      const o = (y * wide + px) * 4;
      for (let c = 0; c < 3; c++) {
        const lit = (lamp.direct[c] * flat + 0.82 * light[c]) * dots[i + 3];
        const own = dots[i + c] * (lamp.sky[c] * dots[i + 4] + lit);
        pixels[o + c] = own + (air[(from + px) * 3 + c] - own) * mist;
      }
      pixels[o + 3] = 255 * cover * seen;
    }
  }
  const link = pngLink(wide, rows, pixels);
  return `<image x="${n(from / scale)}" y="${n((top + canvas.top) / scale)}" width="${n(wide / scale)}" height="${n(rows / scale)}" preserveAspectRatio="none" href="${link}"/>`;
}
