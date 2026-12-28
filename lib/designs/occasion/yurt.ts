import type { Canvas, Rgb } from "../land/canvas";
import type { Spot } from "../land/meadow";
import { NEAR_AIR } from "../land/near";
import { ease } from "../noise";
import { clamp } from "../svg";
import type { Evening } from "./lights";

/** A round tent of felt, in metres. */
export interface Yurt {
  /** Half its width, the height of its wall and where the wooden ring is. */
  radius: number;
  wall: number;
  tall: number;
  /** Half the width of the ring. */
  ring: number;
  /** The colour of its bands. The ornament on them is golden. */
  band: Rgb;
  /** How many ornaments go around it. */
  count: number;
  /** Where the door is: 0 is toward us, in radians to the right. */
  door: number;
}

/** A lamp near a tent, in metres from the middle of its floor. */
export interface Bulb {
  right: number;
  toUs: number;
  up: number;
  color: Rgb;
  reach: number;
}

/** We look down on it a little, so round things are seen as flat ovals. */
export const TILT = 0.125;

/** What a dot shows. Lamplight behind a door shines by itself. */
interface Skin {
  color: Rgb;
  isLit?: boolean;
}
const FELT: Skin = { color: [244, 238, 224] };
const REED: Skin = { color: [196, 160, 104] };
const GOLD: Skin = { color: [230, 178, 74] };
const WOOD: Skin = { color: [172, 38, 34] };
const FRAME: Skin = { color: [150, 34, 30] };
const GAP: Skin = { color: [70, 16, 16] };
/** From the lamp inside to the dark corners around it. */
const INSIDE: Skin[] = Array.from({ length: 9 }, (_, i) => ({
  color: [255 - 5 * i, 222 - 14.5 * i, 150 - 14 * i],
  isLit: true,
}));
const DOOR = { half: 0.72, tall: 1.86, frame: 0.17 };

/** The same as Math.hypot, which takes many times as long. */
const length = (a: number, b: number, c = 0) =>
  Math.sqrt(a * a + b * b + c * c);

/** Half its width at a height. The roof is bent at the wall and then flat. */
export function radiusAt({ radius, wall, tall, ring }: Yurt, up: number) {
  if (up <= wall) return radius * (1 + 0.018 * Math.sin((Math.PI * up) / wall));
  const t = clamp((up - wall) / (tall - wall), 0, 1);
  return (
    ring + (radius - ring) * (0.52 * (1 - t) + 0.48 * Math.sqrt(1 - t * t))
  );
}

/**
 * A pair of ram's horns, which is the ornament of the steppe. `x` goes from -1
 * to 1 across, and `y` from 0 at its foot to 1.
 */
function isHorn(x: number, y: number): boolean {
  const side = Math.abs(x);
  if (y < 0 || y > 1 || side > 0.84) return false;
  if (side < 0.09 && y > 0.1 && y < 0.72) return true;
  if (side / 0.3 + Math.abs(y - 0.16) / 0.16 < 1) return true;
  const [dx, dy] = [side - 0.42, y - 0.6];
  const off = length(dx, dy);
  // The horn turns down and in, and is open below on the inner side.
  if (Math.abs(off - 0.3) < 0.095) return !(dx < 0.02 && dy < -0.06);
  return off < 0.1;
}

/** Whether a carved diamond is there, on a leaf of the door. */
const isCarved = (dx: number, up: number) => {
  const dy = (up % (DOOR.tall / 2)) - DOOR.tall / 4;
  const off = Math.abs(dx) / 0.2 + Math.abs(dy) / 0.32;
  return Math.abs(off - 0.85) < 0.28;
};

/** The door and its frame. Null beside it. */
function doorAt(x: number, up: number, isOpen: boolean): Skin | null {
  const { half, tall, frame } = DOOR;
  const side = Math.abs(x);
  // After dark its two leaves stand open on both sides.
  const leaf = side - half - frame - 0.3;
  if (isOpen && Math.abs(leaf) < 0.3 && up < tall)
    return isCarved(leaf, up) ? GOLD : WOOD;
  if (side > half + frame || up > tall + frame) return null;
  if (side > half || up > tall)
    return side > half + 0.06 && side < half + 0.11 ? GOLD : FRAME;
  if (isOpen) return INSIDE[Math.min(8, Math.floor(6 * length(x, up - 1.15)))];
  if (side < 0.035) return GAP;
  return isCarved(side - half / 2, up) ? GOLD : WOOD;
}

/** What it is made of at a place: along the wall in radians, and up. */
function skinAt(yurt: Yurt, band: Skin, turn: number, up: number): Skin {
  const { wall, tall, count } = yurt;
  const lot = (turn / (2 * Math.PI)) * count;
  if (up < wall) {
    if (up < 0.16) return REED;
    const low = wall - 0.62;
    if (up < low - 0.07) return FELT;
    if (up < low || up > wall - 0.07) return GOLD;
    // Twice as many small ones on the band around the wall.
    const small = 2 * (2 * lot - Math.floor(2 * lot)) - 1;
    return isHorn(small * 1.05, (up - low) / 0.55) ? GOLD : band;
  }
  const x = 2 * (lot - Math.floor(lot)) - 1;
  const t = (up - wall) / (tall - wall);
  if (t < 0.035) return band;
  // The cap around the ring has a hem of points.
  const hem = 0.8 - 0.09 * (1 - Math.abs(x));
  if (t > hem + 0.035) return band;
  if (t > hem) return GOLD;
  if (Math.abs(x) > 1 - 0.035 / (1 - 0.7 * t)) return band;
  return isHorn(x * 1.35, (t - 0.12) / 0.4) ? band : FELT;
}

/** Its half width at 256 heights, as each dot asks for it many times. */
function profileOf(yurt: Yurt) {
  const steps = 256;
  const table = Float32Array.from({ length: steps + 2 }, (_, i) =>
    radiusAt(yurt, (Math.min(i, steps) / steps) * yurt.tall),
  );
  const per = steps / yurt.tall;
  return (up: number) => {
    const at = clamp(up * per, 0, steps);
    const i = Math.floor(at);
    return table[i] + (table[i + 1] - table[i]) * (at - i);
  };
}

/**
 * Draws one dot by dot: each looks up which part of the round felt it sees, so
 * the ornament runs around it and the light does too.
 */
export function drawYurt(
  canvas: Canvas,
  evening: Evening,
  yurt: Yurt,
  { x, foot, metre }: Spot,
  bulbs: Bulb[],
) {
  const { scale } = canvas;
  const { spots, strength, haze } = evening;
  const { sky, direct, right, up: high, away } = spots.lamp;
  const { radius, wall, tall } = yurt;
  const isOpen = strength > 0.03;
  const band: Skin = { color: yurt.band };
  const radiusOf = profileOf(yurt);
  const from = Math.floor((x - 1.03 * radius * metre) * scale);
  const to = Math.ceil((x + 1.03 * radius * metre) * scale);
  const top = Math.floor(canvas.row(foot - tall * metre)) - 1;
  const end = Math.ceil(canvas.row(foot + 1.03 * radius * TILT * metre)) + 1;
  // It is much farther off than a roof, so there is more air before it.
  const veil = 1 - Math.exp(-6 * NEAR_AIR * (1.25 + 2.9 * haze));
  // The place on the felt that the last look met, in metres and radians.
  let [u, up, toUs, turn] = [0, 0, 0, 0];
  /** What is seen at a point of the picture. Null beside the tent. */
  const lookAt = (px: number, py: number): Skin | null => {
    const across = (px / scale - x) / metre;
    const v = (foot - (py + canvas.top) / scale) / metre;
    let [at, depth, half] = [v, 0, radius];
    for (let i = 0; i < 3; i++) {
      half = radiusOf(at);
      depth = Math.sqrt(Math.max(0, half * half - across * across));
      at = v + TILT * depth;
    }
    if (Math.abs(across) > half || at < 0 || at > tall) return null;
    u = across;
    up = at;
    toUs = depth;
    turn = Math.atan2(across, depth);
    const door =
      at < wall + 0.1 ? doorAt((turn - yurt.door) * radius, at, isOpen) : null;
    return door ?? skinAt(yurt, band, turn, at);
  };

  const wide = to - from;
  let above: (Skin | null)[] = new Array(wide + 1).fill(null);
  let below: (Skin | null)[] = new Array(wide + 1).fill(null);
  /** The light on the place that the last look met. */
  const light = [0, 0, 0];
  const shine = () => {
    const round = length(u, toUs) || 1;
    const slope = (radiusOf(up + 0.05) - radiusOf(up - 0.05)) / 0.1;
    const long = length(1, slope);
    const [aside, front] = [u / round / long, toUs / round / long];
    const rise = Math.max(0, -slope / long);
    // Under the edge of the roof there is a little shade, and at the foot.
    const eave = up < wall ? 1 - 0.2 * ease(wall - 0.5, wall, up) : 1;
    const low = 0.8 + 0.2 * ease(0, 0.7, up);
    // The Sun is mostly behind it, but the sky in front is bright as well.
    const lit =
      eave *
      clamp(
        0.16 +
          0.2 * high +
          0.8 * aside * right -
          0.3 * front * away +
          0.5 * rise * high,
        0.03,
        1,
      );
    const open = (0.56 + 0.36 * rise) * eave * low;
    for (let c = 0; c < 3; c++) light[c] = sky[c] * open + direct[c] * lit;
    if (!isOpen) return;
    for (const bulb of bulbs) {
      const dx = bulb.right - u;
      const dy = bulb.toUs - toUs;
      const dz = bulb.up - up;
      const off = length(dx, dy, dz) || 1;
      const meets = (dx * aside + dy * front + dz * rise) / off;
      const share =
        (strength * (0.18 + 0.82 * Math.max(0, meets))) /
        (1 + (off / bulb.reach) ** 2);
      for (let c = 0; c < 3; c++) light[c] += bulb.color[c] * share;
    }
  };

  for (let y = top; y < end; y++) {
    for (let i = 0; i <= wide; i++) below[i] = lookAt(from + i, y + 1);
    for (let i = 0; i < wide; i++) {
      // The middle of a dot counts half, and its corners the rest. Dots share
      // their corners, so smooth edges cost little.
      const middle = lookAt(from + i + 0.5, y + 0.5);
      let cover = 0;
      let [r, g, b, glow] = [0, 0, 0, 0];
      for (let part = 0; part < 5; part++) {
        const skin =
          part === 0
            ? middle
            : (part < 3 ? above : below)[part & 1 ? i : i + 1];
        if (!skin) continue;
        const share = part === 0 ? 0.5 : 0.125;
        cover += share;
        r += skin.color[0] * share;
        g += skin.color[1] * share;
        b += skin.color[2] * share;
        if (skin.isLit) glow += share;
      }
      if (cover === 0) continue;
      shine();
      const own = (strength * glow) / cover;
      const seen = (color: number, c: number) =>
        Math.min(255, (color / cover) * (light[c] * (1 - own) + own));
      canvas.dot(from + i, y, seen(r, 0), seen(g, 1), seen(b, 2), cover, veil);
    }
    [above, below] = [below, above];
  }
}

/**
 * How much light a tent leaves on the ground around it: its shadow, and the
 * dark line where it stands.
 */
export function shadeOf(
  { spots: { lamp }, strength }: Evening,
  yurt: Yurt,
  own: Spot,
): (x: number, y: number) => number {
  const flat = Math.max(0.35, lamp.up);
  const aside = clamp(-lamp.right / flat, -1.5, 1.5);
  const front = clamp(lamp.away / 0.4 / flat, -1.2, 1.4);
  const bright = clamp((lamp.direct[0] + lamp.direct[1]) * 0.9, 0, 1);
  const dark = 0.62 * bright * (1 - 0.7 * strength);
  const heights = [0, 0.8, 1.6, 2.4, 3.2, 4, 4.8]
    .filter((up) => up < yurt.tall)
    .map((up) => ({ up, radius: radiusAt(yurt, up) }));
  const reach = yurt.radius + 1.5 * yurt.tall;
  return (x, y) => {
    const dx = (x - own.x) / own.metre;
    const dz = (y - own.foot) / own.metre / TILT;
    if (Math.abs(dx) > reach || Math.abs(dz) > reach) return 1;
    let off = Number.POSITIVE_INFINITY;
    for (const { up, radius } of heights)
      off = Math.min(off, length(dx - aside * up, dz - front * up) - radius);
    const near = length(dx, dz) - yurt.radius;
    return (1 - dark * ease(0.4, -0.4, off)) * (1 - 0.4 * ease(1.1, 0, near));
  };
}
