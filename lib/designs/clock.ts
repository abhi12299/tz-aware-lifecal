import { clamp, WIDTH } from "./svg";

/** The band where the phone writes the date and time, as shares of the height. */
const TOP = 0.08;
const BOTTOM = 0.25;
/** How gradually it begins, in units across and as a share of the height. */
const SIDE = 60;
const EDGE = 0.05;

/**
 * 1 right behind the clock, 0 well away from it. Small bright things are drawn
 * fainter there, or a star would read as part of a numeral.
 */
export function behindClock(x: number, y: number, height: number): number {
  const across = clamp(
    (WIDTH / 2 - 100 + SIDE - Math.abs(x - WIDTH / 2)) / SIDE,
    0,
    1,
  );
  const place = y / height;
  const down = clamp(
    Math.min(place - (TOP - EDGE), BOTTOM + EDGE - place) / EDGE,
    0,
    1,
  );
  return across * down;
}
