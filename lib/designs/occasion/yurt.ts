import type { Rgb } from "../land/canvas";
import { noise2 } from "../land/canvas";
import { blend, part } from "../land/light";
import type { Spot } from "../land/meadow";
import { NEAR_AIR, NEAR_SHADE } from "../land/near";
import { ease } from "../noise";
import { pngLink } from "../png";
import { clamp, n } from "../svg";
import type { Evening } from "./lights";

/** A round tent of felt, in metres. */
export interface Yurt {
  /** Half its width, the height of its wall and where the wooden ring is. */
  radius: number;
  wall: number;
  tall: number;
  /** Half the width of the ring. */
  ring: number;
  /** The colour of its bands, and of the ornament on them. */
  band: Rgb;
  gold: Rgb;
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
const FELT: Rgb = [244, 238, 224];
const REED: Rgb = [196, 160, 104];
const WOOD: Rgb = [172, 38, 34];
const DOOR = { half: 0.72, tall: 1.86, frame: 0.17 };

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
  if (side < 0.09 && y > 0.1 && y < 0.72) return true;
  if (side / 0.3 + Math.abs(y - 0.16) / 0.16 < 1) return true;
  const [dx, dy] = [side - 0.42, y - 0.6];
  const off = Math.hypot(dx, dy);
  // The horn turns down and in, and is open below on the inner side.
  if (Math.abs(off - 0.3) < 0.095) return !(dx < 0.02 && dy < -0.06);
  return off < 0.1;
}

/** The door and its frame. Null beside it. */
function doorAt(
  x: number,
  up: number,
  strength: number,
): { color: Rgb; glow: number } | null {
  const { half, tall, frame } = DOOR;
  const side = Math.abs(x);
  const gold: Rgb = [232, 182, 84];
  // After dark its two leaves stand open on both sides.
  const leaf = side - half - frame - 0.3;
  if (strength > 0.03 && Math.abs(leaf) < 0.3 && up < tall) {
    const diamond = Math.abs(leaf) / 0.2 + Math.abs((up % 0.93) - 0.46) / 0.32;
    const isCarved = Math.abs(diamond - 0.85) < 0.28;
    return { color: isCarved ? gold : WOOD, glow: 0 };
  }
  if (side > half + frame || up > tall + frame) return null;
  if (side > half || up > tall) {
    const isLine = side > half + 0.06 && side < half + 0.11;
    return { color: isLine ? gold : blend(WOOD, [90, 20, 20], 0.2), glow: 0 };
  }
  if (strength > 0.03) {
    // It is open in the evening, and the lamp inside hangs high.
    const near = clamp(1 - Math.hypot(x, up - 1.15) / 1.5, 0, 1);
    const color = blend([214, 104, 36], [255, 224, 150], near);
    return { color, glow: 1 };
  }
  // Two leaves with a carved diamond in a frame on each.
  if (side < 0.035) return { color: [70, 16, 16], glow: 0 };
  const [dx, dy] = [side - half / 2, (up % (tall / 2)) - tall / 4];
  const diamond = Math.abs(dx) / 0.2 + Math.abs(dy) / 0.32;
  const isCarved = Math.abs(diamond - 0.85) < 0.28;
  return { color: isCarved ? gold : WOOD, glow: 0 };
}

/** What it is made of at a place: along the wall in radians, and up. */
function skinAt(yurt: Yurt, turn: number, up: number): Rgb {
  const { wall, tall, band, gold, count } = yurt;
  const lot = (turn / (2 * Math.PI)) * count;
  const x = 2 * (lot - Math.floor(lot)) - 1;
  if (up < wall) {
    if (up < 0.16) return REED;
    const low = wall - 0.62;
    if (up < low - 0.07) return FELT;
    if (up < low || up > wall - 0.07) return gold;
    // Twice as many small ones on the band around the wall.
    const small = 2 * (2 * lot - Math.floor(2 * lot)) - 1;
    return isHorn(small * 1.05, (up - low) / 0.55) ? gold : band;
  }
  const t = (up - wall) / (tall - wall);
  if (t < 0.035) return band;
  // The cap around the ring has a hem of points.
  const hem = 0.8 - 0.09 * (1 - Math.abs(x));
  if (t > hem + 0.035) return band;
  if (t > hem) return gold;
  if (Math.abs(x) > 1 - 0.035 / (1 - 0.7 * t)) return band;
  if (isHorn(x * 1.35, (t - 0.12) / 0.4)) return band;
  return FELT;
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
  evening: Evening,
  yurt: Yurt,
  { x, foot, metre }: Spot,
  scale: number,
  bulbs: Bulb[],
): string {
  const { spots, strength, air, haze, near, horizon } = evening;
  const { lamp } = spots;
  const { radius, wall, tall } = yurt;
  const radiusOf = profileOf(yurt);
  const left = Math.floor((x - 1.04 * radius * metre) * scale);
  const right = Math.ceil((x + 1.04 * radius * metre) * scale);
  const top = Math.floor((foot - tall * metre) * scale) - 1;
  const end = Math.ceil((foot + 1.05 * radius * TILT * metre) * scale) + 1;
  const [wide, rows] = [right - left, end - top];
  const pixels = new Uint8ClampedArray(wide * rows * 4);
  const [airColor, nearColor] = [part(air), part(near)];
  // It is much farther off than a roof, so there is more air before it.
  const veil = 1 - Math.exp(-6 * NEAR_AIR * (1.25 + 2.9 * haze));
  const height = horizon / 0.665;
  for (let py = 0; py < rows; py++) {
    const y = (top + py) / scale;
    const shade =
      ease(NEAR_SHADE[0] * height, NEAR_SHADE[1] * height, y) *
      (1 - 0.6 * strength);
    for (let px = 0; px < wide; px++) {
      // Four looks at the pattern make its edges smooth.
      let [hits, r, g, b, glow] = [0, 0, 0, 0, 0];
      let [u, up, toUs, turn] = [0, 0, 0, 0];
      for (let look = 0; look < 4; look++) {
        const across =
          ((left + px + 0.25 + 0.5 * (look & 1)) / scale - x) / metre;
        const v =
          (foot - (top + py + 0.25 + 0.5 * (look >> 1)) / scale) / metre;
        let high = v;
        let depth = 0;
        let half = radius;
        for (let i = 0; i < 4; i++) {
          half = radiusOf(high);
          depth = Math.sqrt(Math.max(0, half * half - across * across));
          high = v + TILT * depth;
        }
        if (Math.abs(across) > half || high < 0 || high > tall) continue;
        [u, up, toUs] = [across, high, depth];
        turn = Math.atan2(u, toUs);
        const door =
          up < wall + 0.1
            ? doorAt((turn - yurt.door) * radius, up, strength)
            : null;
        const color = door?.color ?? skinAt(yurt, turn, up);
        r += color[0];
        g += color[1];
        b += color[2];
        glow += door?.glow ?? 0;
        hits++;
      }
      if (hits === 0) continue;
      const round = Math.hypot(u, toUs) || 1;
      const slope = (radiusOf(up + 0.05) - radiusOf(up - 0.05)) / 0.1;
      const long = Math.hypot(1, slope);
      const [aside, front] = [u / round / long, toUs / round / long];
      const high = Math.max(0, -slope / long);
      const fold = noise2(turn * radius * 1.6, up * 0.7 + 7, 31) - 0.5;
      // Under the edge of the roof there is a little shade, and at the foot.
      const eave = up < wall ? 1 - 0.2 * ease(wall - 0.5, wall, up) : 1;
      const low = 0.8 + 0.2 * ease(0, 0.7, up);
      // The Sun is mostly behind it, but the sky in front is bright as well.
      const lit =
        eave *
        clamp(
          0.16 +
            0.2 * lamp.up +
            0.8 * aside * lamp.right -
            0.3 * front * lamp.away +
            0.5 * high * lamp.up,
          0.03,
          1,
        );
      const open = (0.56 + 0.36 * high) * eave * low;
      let [red, green, blue] = [0, 1, 2].map(
        (c) => lamp.sky[c] * open + lamp.direct[c] * lit,
      );
      if (strength > 0)
        for (const bulb of bulbs) {
          const [dx, dy, dz] = [bulb.right - u, bulb.toUs - toUs, bulb.up - up];
          const off = Math.hypot(dx, dy, dz) || 1;
          const meets = (dx * aside + dy * front + dz * high) / off;
          const share =
            (strength * (0.18 + 0.82 * Math.max(0, meets))) /
            (1 + (off / bulb.reach) ** 2);
          red += bulb.color[0] * share;
          green += bulb.color[1] * share;
          blue += bulb.color[2] * share;
        }
      const own = (strength * glow) / hits;
      const cloth = (1 + 0.09 * fold) * (1 - own);
      const o = (py * wide + px) * 4;
      const seen = [
        (r / hits) * (red * cloth + own),
        (g / hits) * (green * cloth + own),
        (b / hits) * (blue * cloth + own),
      ];
      for (let c = 0; c < 3; c++) {
        const far = Math.min(255, seen[c]) * (1 - veil) + airColor[c] * veil;
        pixels[o + c] = far + (nearColor[c] - far) * shade;
      }
      pixels[o + 3] = (255 * hits) / 4;
    }
  }
  const link = pngLink(wide, rows, pixels);
  return `<image x="${n(left / scale)}" y="${n(top / scale)}" width="${n(wide / scale)}" height="${n(rows / scale)}" preserveAspectRatio="none" href="${link}"/>`;
}

/** The shadow it throws on the grass, and the dark line where it stands. */
export function drawYurtShadow(
  { spots: { lamp }, strength }: Evening,
  yurt: Yurt,
  { x, foot, metre }: Spot,
): string {
  const flat = Math.max(0.35, lamp.up);
  const aside = clamp(-lamp.right / flat, -1.5, 1.5);
  const toUs = clamp(lamp.away / 0.4 / flat, -1.2, 1.4);
  const oval = (up: number, grow = 0) => {
    const r = radiusAt(yurt, up) + grow;
    return `<ellipse cx="${n(x + aside * up * metre)}" cy="${n(foot + toUs * up * TILT * metre)}" rx="${n(r * metre)}" ry="${n(r * TILT * metre)}"/>`;
  };
  const cast = [0.5, 1, 1.5, 2, 2.6, 3.2, 3.8, 4.4]
    .filter((up) => up < yurt.tall)
    .map((up) => oval(up))
    .join("");
  const bright = clamp((lamp.direct[0] + lamp.direct[1]) * 0.9, 0, 1);
  return `<g fill="#16202a"><g opacity="${n(0.46 * bright * (1 - 0.7 * strength))}">${cast}</g><g opacity=".3">${oval(0, 0.22)}</g></g>`;
}
