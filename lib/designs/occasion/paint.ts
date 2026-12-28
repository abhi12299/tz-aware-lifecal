import type { Rgb } from "../land/canvas";
import { part, under } from "../land/light";
import { NEXT_DOOR, ROOF_SHADE } from "../land/roof";
import { ease } from "../noise";
import { clamp, mix } from "../svg";
import type { Evening } from "./lights";

const hex = (color: Rgb) =>
  `#${color
    .map((v) =>
      Math.round(clamp(v, 0, 255))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

/** How much of the Sun or Moon a side takes: -1 left, 1 right, 0 toward us. */
export function lightOn({ spots: { lamp } }: Evening, way: number): number {
  return way === 0
    ? 0.3 + 0.3 * lamp.up
    : Math.max(0, way * lamp.right) * 0.85 + 0.12 + 0.2 * lamp.up;
}

/**
 * A plain colour as it looks on the roof next to ours: in the light of the hour,
 * behind the little air that is before it, and in the shade if it is low down.
 */
export function paint(
  evening: Evening,
  color: string,
  y: number,
  { lit = lightOn(evening, 0), open = 0.92 } = {},
): string {
  const { spots, air, haze, near, horizon } = evening;
  const height = horizon / 0.665;
  const [from, to] = ROOF_SHADE;
  const seen = hex(under(part(color), spots.lamp, lit, open));
  const veil = 1 - Math.exp(-NEXT_DOOR * (1.25 + 2.9 * haze));
  return mix(mix(seen, air, veil), near, ease(from * height, to * height, y));
}

/**
 * How far a shadow falls to the side on the wall behind a thing that is about a
 * metre before it, in metres. A low Sun would throw it too far to belong there.
 */
export function castOf({ spots: { lamp } }: Evening): number {
  const lean = -lamp.right / Math.max(0.35, lamp.up);
  return clamp(lean, -0.7, 0.7);
}
