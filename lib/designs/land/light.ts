import type { Light } from "../landscape";
import { ease } from "../noise";
import { channels, clamp, mix } from "../svg";
import type { Canvas, Rgb } from "./canvas";

const DEGREES = 180 / Math.PI;

/** The Sun or Moon as the land sees it. */
export interface Source {
  /** Which way it is, as parts of a step toward it. */
  right: number;
  up: number;
  away: number;
  /** Where it is drawn, in units across. */
  x: number;
  color: string;
  /** How strongly it shines, from 0 to 1. */
  strength: number;
}

/** What the light does to a surface. Each part multiplies its own colour. */
export interface Lamp {
  right: number;
  up: number;
  away: number;
  direct: Rgb;
  /** Light from the whole sky, which is all that shade gets. */
  sky: Rgb;
}

export const part = (hex: string) => channels(hex) as Rgb;

const share = (hex: string, by: number) =>
  channels(hex).map((value) => (value / 255) * by) as Rgb;

/**
 * The Sun while it is up and its glow for a while after, then the Moon. Shade
 * keeps to the colours of the hour, so that land and sky stay one picture.
 */
export function lampFor(light: Light, sun: Source, moon: Source | null): Lamp {
  const altitude = Math.asin(sun.up) * DEGREES;
  const shade = mix(light.far, light.near, 0.16);
  // Under a high Sun the shade is nearly grey, or sand would turn green in it.
  const [r, g, b] = channels(shade);
  const level = Math.round(0.3 * r + 0.59 * g + 0.11 * b)
    .toString(16)
    .padStart(2, "0");
  const plain = 0.62 * ease(4, 30, altitude);
  const sky = share(mix(shade, `#${level}${level}${level}`, plain), 1.16);
  const glow = sun.strength * ease(-9, -1, altitude);
  if (moon && moon.strength > glow * 0.5)
    return {
      // Straight behind, it would leave every slope we see in the dark.
      ...{ right: moon.right, up: moon.up, away: moon.away * 0.4 },
      direct: share(moon.color, moon.strength),
      sky,
    };
  const isUp = ease(-1.5, 4, altitude);
  return {
    right: sun.right,
    up: Math.max(0.05, sun.up),
    away: sun.away * 0.4,
    direct: share(
      mix(light.low, light.sun, 0.35 + 0.65 * isUp),
      glow * (0.24 + 0.5 * isUp),
    ),
    sky,
  };
}

/** The air is as bright as the sky just above it, and warmer near a low Sun. */
export function fillAir(
  { air, width, scale }: Canvas,
  color: string,
  sun: Source,
  warmth: string,
) {
  const base = channels(color);
  const warm = channels(warmth);
  const altitude = Math.asin(sun.up) * DEGREES;
  const low = 0.5 * ease(17, 3, altitude) * ease(-9, -1, altitude);
  for (let x = 0; x < width; x++) {
    const off = (x / scale - sun.x) / 250;
    const near = low * sun.strength * Math.exp(-off * off);
    for (let i = 0; i < 3; i++)
      air[x * 3 + i] = base[i] + (warm[i] - base[i]) * near;
  }
}

/** A colour under that light: `lit` from the source, `open` from the sky. */
export function under(
  [r, g, b]: Rgb,
  { direct, sky }: Lamp,
  lit: number,
  open: number,
): Rgb {
  return [
    r * (sky[0] * open + direct[0] * lit),
    g * (sky[1] * open + direct[1] * lit),
    b * (sky[2] * open + direct[2] * lit),
  ];
}

export const blend = (from: Rgb, to: Rgb, amount: number): Rgb => {
  const t = clamp(amount, 0, 1);
  return [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t,
    from[2] + (to[2] - from[2]) * t,
  ];
};
