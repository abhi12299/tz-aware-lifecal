import type { Rgb } from "../land/canvas";
import type { Mason, Paint, Ring } from "./kit";
import { arch, onion } from "./shapes";

/** Buildings are seen a little from the side: the front looks left of us. */
export const FRONT = -0.42;
export const SIDE = 1.12;

/** Darkens a colour in place. */
export const dim = (into: Rgb, by: number): undefined => {
  into[0] *= by;
  into[1] *= by;
  into[2] *= by;
};

/** Moves a colour toward another in place. */
export const tint = (into: Rgb, to: Rgb, share: number): undefined => {
  for (let i = 0; i < 3; i++) into[i] += (to[i] - into[i]) * share;
};

/** A block with its front and a narrow side, from `x0` to `x1` and `deep` more. */
export function block(
  m: Mason,
  [x0, y0, x1, y1]: [number, number, number, number],
  deep: number,
  paint: Paint,
) {
  m.wall(x1, y0, x1 + deep, y1, { ...paint, turn: SIDE, skin: undefined });
  m.wall(x0, y0, x1, y1, { turn: FRONT, ...paint });
}

/** A moulding that stands out from a wall, bright above and dark beneath. */
export function ledge(
  m: Mason,
  [x0, x1]: [number, number],
  y: number,
  tall: number,
  paint: Paint,
) {
  m.wall(x0, y - tall * 0.5, x1, y, {
    ...paint,
    open: 0.52,
    turn: FRONT,
    skin: undefined,
  });
  m.wall(x0, y, x1, y + tall, { ...paint, turn: FRONT, skin: undefined });
  m.wall(x0, y + tall, x1, y + tall + Math.max(m.dot * 0.6, tall * 0.2), {
    ...paint,
    tilt: 0.95,
    skin: undefined,
  });
}

/**
 * An opening right through a wall, with the side of it that we see. `deep` is
 * how much of that side shows.
 */
export function gate(m: Mason, ring: Ring, deep: number, paint: Paint) {
  m.fill([ring], { ...paint, turn: SIDE, open: 0.5, skin: undefined });
  m.cut([within(ring, deep)]);
}

/** The part of an opening that is still seen through when it moves aside. */
function within(ring: Ring, by: number): Ring {
  const [left, right] = [
    Math.min(...ring.map(([x]) => x)),
    Math.max(...ring.map(([x]) => x)),
  ];
  const middle = (left + right) / 2;
  // The left edge moves in, the right edge stays, and they meet at the crown.
  return ring.map(([x, y]) => [
    x + (Math.max(0, middle - x) / (middle - left)) * by,
    y,
  ]);
}

/** A pointed or round recess in a wall, in its own shade. */
export function niche(
  m: Mason,
  x: number,
  wide: number,
  [foot, spring, crown]: [number, number, number],
  paint: Paint,
  kind: "round" | "pointed" = "pointed",
) {
  m.fill([arch(x, wide, foot, spring, crown, kind)], { open: 0.45, ...paint });
}

/** A small open pavilion with a dome, as on many roofs in India. */
export function chhatri(
  m: Mason,
  x: number,
  foot: number,
  wide: number,
  tall: number,
  paint: Paint,
  roof: Paint = paint,
) {
  const half = wide / 2;
  const [eaves, top] = [foot + tall * 0.46, foot + tall * 0.9];
  m.wall(x - half * 0.8, foot, x + half * 0.8, eaves, { ...paint, open: 0.36 });
  for (const at of [-0.74, -0.25, 0.25, 0.74])
    m.wall(x + half * (at - 0.09), foot, x + half * (at + 0.09), eaves, paint);
  m.wall(x - half * 1.12, eaves, x + half * 1.12, eaves + tall * 0.07, {
    ...paint,
    tilt: 0.4,
  });
  m.turned(x, onion(eaves + tall * 0.07, half * 0.78, half * 0.84, top), roof);
  m.line(
    [
      [x, top - tall * 0.03],
      [x, foot + tall],
    ],
    wide * 0.05,
    roof,
  );
}

/** Bands across something round or flat, darker by a share. */
export const courses =
  (m: Mason, pitch: number, dark: number, share = 0.2) =>
  (_: number, y: number, into: Rgb) =>
    dim(into, 1 - dark * m.stripe(y, pitch, 0, share));

const heightAt = (points: Ring, x: number): number => {
  const next = points.findIndex(([at]) => at >= x);
  if (next <= 0) return points[next === 0 ? 0 : points.length - 1][1];
  const [[from, a], [to, b]] = [points[next - 1], points[next]];
  return a + ((b - a) * (x - from)) / (to - from);
};

/** Girders between an upper and a lower line, both from left to right. */
export function truss(
  m: Mason,
  top: Ring,
  low: Ring,
  panels: number,
  beam: number,
  paint: Paint,
) {
  const [from, to] = [low[0][0], low[low.length - 1][0]];
  const at = (i: number) => from + ((to - from) * i) / panels;
  for (let i = 0; i <= panels; i++) {
    const [x, next] = [at(i), at(Math.min(panels, i + 1))];
    const [y0, y1] = [heightAt(low, x), heightAt(top, x)];
    m.line(
      [
        [x, y0],
        [x, y1],
      ],
      beam * 0.5,
      paint,
    );
    if (i === panels) break;
    // The slanting ones all lean toward the middle.
    const isLeft = i < panels / 2;
    m.line(
      isLeft
        ? [
            [x, y1],
            [next, heightAt(low, next)],
          ]
        : [
            [x, y0],
            [next, heightAt(top, next)],
          ],
      beam * 0.45,
      paint,
    );
  }
  m.line(low, beam * 0.8, paint);
  m.line(top, beam, paint);
}
