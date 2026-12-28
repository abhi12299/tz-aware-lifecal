import type { Rgb } from "../land/canvas";
import { part, under } from "../land/light";
import type { Place } from "../land/places";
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
 * A plain colour as it looks out there: in the light of the hour, behind as much
 * air as its place, and in the shade that the words stand on if it is low down.
 */
export function paint(
  evening: Evening,
  { away, shade: [from, to] }: Pick<Place, "away" | "shade">,
  color: string,
  y: number,
  { lit = lightOn(evening, 0), open = 0.92 } = {},
): string {
  const { spots, air, haze, near, horizon } = evening;
  const height = horizon / 0.665;
  const shade = ease(from * height, to * height, y);
  const seen = hex(under(part(color), spots.lamp, lit, open));
  const veil = 1 - Math.exp(-away * (1.25 + 2.9 * haze));
  return mix(mix(seen, air, veil), near, shade);
}
