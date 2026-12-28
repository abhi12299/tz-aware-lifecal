import { ease } from "../noise";
import { pngLink } from "../png";
import { clamp, n } from "../svg";
import { Canvas, hash, noise2, type Rgb, type Veil } from "./canvas";
import { blend, type Lamp, under } from "./light";
import {
  fill,
  LENS,
  NEAR_AIR,
  type Near,
  type NearPlace,
  type Words,
} from "./near";
import { bush, LEAF, stroke } from "./trees";
import { type View, veilFor } from "./view";

/**
 * Open ground below us, with the next house on one side, trees on the other and
 * a wall behind. It is a hundred metres off, so there is room on it for what is
 * as large as a house, such as a bonfire.
 */
export interface Yard extends Near {
  /** The middle of the open ground, and the units of a metre there. */
  middle: { x: number; foot: number; metre: number };
  /** The same place in the light of a fire in its middle, as a picture. */
  litBy: (fire: Fire) => string;
}

export interface Fire {
  /** Red, green and blue as shares, and how strong it is from 0 to 1. */
  color: Rgb;
  strength: number;
  /** At this many metres from it there is half of its light. */
  reach: number;
}

/** We stand so many metres above the ground. */
const HIGH = 17;
/** How far below the horizon the fire stands, in units. That is 92 metres off. */
const MIDDLE = { x: 838, down: 160 };
/** The house: its corner next to us, where its side ends, and its height. */
const HOUSE = { from: 930, down: 140, back: 128, tall: 7 };
const WALL = { from: 730, down: 113, tall: 1.9 };

const SNOW: Rgb = [238, 243, 250];
const EARTH: Rgb = [176, 146, 112];
const PLASTER: Rgb = [226, 198, 164];
const BRICK: Rgb = [186, 140, 110];

export const yard: NearPlace<Yard> = { busy: [720, 950], draw: drawYard };

/** What the light is at a place on the ground. */
type LampAt = (x: number, down: number) => Lamp;

function drawYard(view: View, words: Words | null): Yard {
  const { canvas, horizon, k, lamp } = view;
  const metre = (MIDDLE.down / HIGH) * k;
  const foot = horizon + MIDDLE.down * k;
  paintYard(view, veilFor(view, NEAR_AIR, 260), () => lamp);
  return {
    from: 700,
    to: 1010,
    foot,
    metre,
    down: HIGH,
    high: {
      from: HOUSE.from - 40,
      to: 1010,
      top: horizon + (HOUSE.down - (HOUSE.tall * HOUSE.down) / HIGH) * k,
    },
    words,
    middle: { x: MIDDLE.x, foot, metre },
    litBy: (fire) => lightUp(view, words, fire, canvas),
  };
}

/** Where a point of the ground is, in metres across and away from us. */
const onGround = (x: number, down: number, k: number) => ({
  across: ((x - 500) * HIGH) / (down * k),
  away: (HIGH * LENS) / down,
});

/**
 * Draws the place once more as the fire lights it, and keeps of that as much as
 * its light reaches. So leaves, walls and ground each take it in their own way.
 */
function lightUp(
  view: View,
  words: Words | null,
  { color, strength, reach }: Fire,
  { scale, air }: Canvas,
): string {
  const { horizon, k, lamp } = view;
  const height = horizon / 0.665;
  const left = 660;
  const top = Math.round((horizon + 40 * k) * scale);
  // The words of the next line begin just below it.
  const end = 0.758 * height;
  const rows = Math.round(end * scale) - top;
  const canvas = new Canvas(scale, top, rows, air, 1);
  const fire = onGround(MIDDLE.x, MIDDLE.down, k);
  const share = (x: number, down: number) => {
    const at = onGround(x, down, k);
    const off = Math.hypot(at.across - fire.across, at.away - fire.away);
    return 1 / (1 + (off / reach) ** 2);
  };
  const own = { ...view, canvas };
  paintYard(own, veilFor(own, NEAR_AIR, 260), (x, down) => {
    const at = onGround(x, down, k);
    const [dx, dz] = [fire.across - at.across, at.away - fire.away];
    const off = Math.hypot(dx, dz, 4);
    const near = 2 * share(x, down);
    return {
      right: dx / off,
      // It stands high over the ground near it, and shines flat over the rest.
      up: 5 / Math.hypot(dx, dz, 5),
      away: -dz / off,
      direct: color.map((v) => v * near) as Rgb,
      sky: lamp.sky,
    };
  });
  const { data, width } = canvas;
  const from = Math.round(left * scale);
  const wide = width - from;
  const pixels = new Uint8ClampedArray(wide * rows * 4);
  const start = Math.max(left + 20, words ? words.right + 4 : 0);
  for (let y = 0; y < rows; y++) {
    const at = canvas.y(y);
    const low = 1 - ease(end - 40 * k, end - 2, at);
    for (let x = 0; x < wide; x++) {
      const i = (y * width + x + from) * 4;
      const cover = data[i + 3];
      if (cover < 0.01) continue;
      const across = (x + from) / scale;
      // On the ground it ends in a round edge, and never under the words.
      const under = ease(horizon + 116 * k, horizon + 136 * k, at);
      const begin = left + under * (start - left);
      const side = ease(begin, begin + 40 + 60 * under, across);
      const down = Math.max(HOUSE.back, (at - horizon) / k);
      const lit = clamp(3.2 * share(across, down), 0, 1);
      const o = (y * wide + x) * 4;
      for (let c = 0; c < 3; c++) pixels[o + c] = data[i + c] / cover;
      pixels[o + 3] = 255 * cover * lit * low * side * strength;
    }
  }
  const link = pngLink(wide, rows, pixels);
  return `<image x="${n(from / scale)}" y="${n(top / scale)}" width="${n(wide / scale)}" height="${n(rows / scale)}" preserveAspectRatio="none" href="${link}"/>`;
}

/** From behind to the front: trees, wall, ground, house and trees. */
function paintYard(view: View, veil: Veil, lampAt: LampAt) {
  const { look, horizon, k } = view;
  const { seed } = look;
  const tree = (x: number, down: number, r: number, i: number) => {
    const metre = (down / HIGH) * k;
    const foot = horizon + down * k;
    const lamp = lampAt(x, down);
    const own = { ...view, lamp };
    const bark = under([112, 88, 66], lamp, 0.4, 0.6);
    const stem = foot - 1.5 * r * metre;
    stroke(
      view.canvas,
      [x, foot, x, stem],
      [0.5 * metre, 0.3 * metre],
      bark,
      veil,
    );
    const tint = 0.85 + 0.3 * hash(i, 5, seed + 31);
    const leaf = LEAF.map((v) => v * tint) as Rgb;
    bush(own, veil, x, foot - 0.9 * r * metre, r * metre, leaf, seed + i * 7);
  };
  tree(765, 109, 3.3, 1);
  tree(812, 107, 2.8, 2);
  tree(866, 108, 3.4, 3);
  paintGround(view, veil, lampAt);
  paintWall(view, veil, lampAt, {
    a: [WALL.from, WALL.down],
    b: [HOUSE.from - 30, WALL.down + 1],
    tall: WALL.tall,
    color: BRICK,
    facing: 0.8,
  });
  paintHouse(view, veil, lampAt);
  tree(742, 124, 3.1, 4);
  tree(716, 142, 3.3, 5);
}

/** Trodden earth, or snow. It has a few darker and paler patches. */
function paintGround(view: View, veil: Veil, lampAt: LampAt) {
  const { canvas, horizon, k, look } = view;
  const { scale } = canvas;
  const color = blend(EARTH, SNOW, look.white * 0.9);
  const top = canvas.row(horizon + WALL.down * k);
  for (let y = Math.max(0, Math.floor(top)); y < canvas.rows; y++) {
    const down = (canvas.y(y) - horizon) / k;
    for (let x = Math.floor(690 * scale); x < canvas.width; x += 3) {
      const at = x / scale;
      const lamp = lampAt(at, down);
      const away = (HIGH * LENS) / down;
      const patch = noise2(at / 17, away / 2.4, 21) - 0.5;
      const [r, g, b] = under(
        color,
        lamp,
        (0.08 + 0.72 * lamp.up) * (1 + 0.22 * patch),
        0.6 + 0.2 * patch,
      );
      // Its end on the left is lost between the trees.
      const cover = ease(694, 730, at + 18 * patch) * clamp(y + 1 - top, 0, 1);
      for (let i = 0; i < 3; i++) canvas.dot(x + i, y, r, g, b, cover, veil[y]);
    }
  }
}

interface Side {
  /** Its two ends on the ground: across, and units below the horizon. */
  a: [x: number, down: number];
  b: [x: number, down: number];
  /** In metres. */
  tall: number;
  color: Rgb;
  /** Share of the light that falls on it. */
  facing: number;
}

/** A wall that stands on the ground, column by column. */
function paintWall(
  view: View,
  veil: Veil,
  lampAt: LampAt,
  { a, b, tall, color, facing }: Side,
) {
  const { canvas, horizon, k } = view;
  const { scale } = canvas;
  const last = Math.min(canvas.width, b[0] * scale);
  for (let x = Math.floor(a[0] * scale); x < last; x++) {
    const at = x / scale;
    const t = clamp((at - a[0]) / (b[0] - a[0]), 0, 1);
    const down = a[1] + (b[1] - a[1]) * t;
    const foot = horizon + down * k;
    const metre = (down / HIGH) * k;
    const top = foot - tall * metre;
    const lamp = lampAt(at, down);
    const side = [at, at + 1 / scale] as const;
    // The light is low, so it gets weaker toward the top.
    for (let i = 0; i < 6; i++) {
      const [y0, y1] = [i, i + 1].map((j) => foot + ((top - foot) * j) / 6);
      const lit = facing * (1 - 0.07 * i);
      canvas.box(side[0], y1, side[1], y0, under(color, lamp, lit, 0.6), veil);
    }
    const rim = under(color, lamp, 0.95 * facing, 0.9);
    canvas.box(side[0], top - 0.12 * metre, side[1], top, rim, veil);
  }
}

/** The house next to it: one wall faces the open ground, and one faces us. */
function paintHouse(view: View, veil: Veil, lampAt: LampAt) {
  const { canvas, horizon, k, darkness } = view;
  const { from, down, back, tall } = HOUSE;
  const corner = 500 + ((from - 500) * back) / down;
  const color = PLASTER;
  paintWall(view, veil, lampAt, {
    a: [corner, back],
    b: [from, down],
    tall,
    color,
    facing: 1,
  });
  paintWall(view, veil, lampAt, {
    a: [from, down],
    b: [1010, down],
    tall,
    color,
    facing: 0.7,
  });
  const metre = (down / HIGH) * k;
  const foot = horizon + down * k;
  const pane = (x: number, up: number, i: number) => {
    const lamp = lampAt(x, down);
    const frame = under(PLASTER, lamp, 0.8, 0.9);
    const isLit = hash(i, 3, view.look.seed + 77) < 0.5;
    const glass = blend(
      under([70, 78, 88], lamp, 0.3, 0.7),
      [255, 196, 112],
      isLit ? 0.85 * darkness : 0,
    );
    const [w, h] = [1.1 * metre, 1.3 * metre];
    const y = foot - up * metre;
    const edge = 0.12 * metre;
    canvas.box(x - edge, y - h - edge, x + w + edge, y + edge, frame, veil);
    canvas.box(x, y - h, x + w, y, glass, veil);
  };
  for (const [floor, up] of [0.9, 4.2].entries())
    for (let i = 0; i < 3; i++)
      pane(from + (1.6 + 3 * i) * metre, up, floor * 3 + i);
  // One on the side, which is seen at a slant.
  const x = corner + 0.45 * (from - corner);
  const share = back + 0.45 * (down - back);
  const m = (share / HIGH) * k;
  const y = horizon + share * k;
  const dark = under([70, 78, 88], lampAt(x, share), 0.2, 0.6);
  for (const up of [0.9, 4.2])
    fill(
      canvas,
      [
        [x, y - (up + 1.3) * m],
        [x + 0.8 * m, y - (up + 1.3) * m + 0.1 * m],
        [x + 0.8 * m, y - up * m + 0.2 * m],
        [x, y - up * m],
      ],
      dark,
      veil,
    );
}
