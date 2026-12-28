import type { Box } from "../weather";

export interface Point {
  x: number;
  y: number;
}

/** What is in the sky already. Nothing is put in front of any of it. */
export interface Taken {
  /** The Sun, the Moon and the planets. */
  discs: (Point & { radius: number })[];
  /** Names. */
  boxes: Box[];
  stars: (Point & { radius: number })[];
  /** Lines between the stars, meteors, and the way of the Sun or Moon. */
  lines: [Point, Point][];
  /** The highest the land reaches between two places across. */
  skyline: (from: number, to?: number) => number;
}

/** Room kept around names and discs, and around small things. */
const WIDE = 12;
const NARROW = 3;

function gapTo(p: Point, [from, to]: [Point, Point]): number {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const along = (p.x - from.x) * dx + (p.y - from.y) * dy;
  const share = Math.min(1, Math.max(0, along / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - from.x - dx * share, p.y - from.y - dy * share);
}

/**
 * Whether a round mark there would touch nothing that is in the sky. Its glow
 * may pass a star, but never reach a name, the Sun, the Moon or a planet.
 */
export function isFree(
  { discs, boxes, stars, lines }: Taken,
  p: Point,
  reach: number,
  glow = reach,
): boolean {
  const gap = (q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
  return (
    discs.every((disc) => gap(disc) >= disc.radius + glow + WIDE) &&
    boxes.every(
      ([left, top, right, bottom]) =>
        p.x < left - glow - WIDE ||
        p.x > right + glow + WIDE ||
        p.y < top - glow - WIDE ||
        p.y > bottom + glow + WIDE,
    ) &&
    stars.every((star) => gap(star) >= star.radius + reach + NARROW) &&
    lines.every((line) => gapTo(p, line) >= reach + NARROW)
  );
}
