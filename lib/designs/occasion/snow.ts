import { hash } from "../land/canvas";
import { type Roof, spotOn } from "../land/roof";
import { ease } from "../noise";
import { clamp, mix, n } from "../svg";
import type { Evening } from "./lights";
import { lightOn } from "./paint";
import type { Point } from "./room";
import { tone } from "./warm";

/** Snow that lies on a place close to us and on what stands there. */

export const SNOW = "#eef3fa";

/** How big all of it is, in metres. */
const SIZE = {
  /** How high it lies on the room, on the kerb before it and on the far one. */
  lies: { room: 0.13, kerb: 0.1, far: 0.07 },
  /** Its three balls from below: how wide, and where their middles are. */
  man: {
    across: 6.75,
    back: 4.5,
    balls: [0.52, 0.4, 0.28],
    at: [0.22, 0.56, 0.83],
  },
} as const;

/**
 * Two colours of snow from left to right: warm where the tree is and cool away
 * from it, on top and in the shade below.
 */
export function snowOf(
  evening: Evening,
  { x }: Pick<Point, "x">,
  y: number,
): string {
  const { uid, spots } = evening;
  const lit = lightOn(evening, 0) + 0.35 * spots.lamp.up;
  const colors = (color: string, id: string, most: number) => {
    const at = (warm: number) => tone(evening, color, y, { lit, warm });
    const stops = [0.12, 0.35, 0.8, 1, 0.8, 0.35, 0.12].map(
      (share, i) =>
        `<stop offset="${n(i / 6)}" stop-color="${at(share * most)}"/>`,
    );
    return `<linearGradient id="${uid}${id}" gradientUnits="userSpaceOnUse" x1="${n(x - 300)}" x2="${n(x + 300)}" y1="0" y2="0">${stops.join("")}</linearGradient>`;
  };
  return colors(SNOW, "snow", 0.72) + colors("#c3cfdf", "slush", 0.5);
}

/** Snow along an edge, never quite level, and thin at both ends. */
export function drift(
  { uid }: Evening,
  [from, to]: [Point, Point],
  high: number,
  seed: number,
): string {
  const long = to.x - from.x;
  const count = Math.max(3, Math.round(Math.abs(long) / 11));
  const at = (i: number, up: number): Point => {
    const t = i / count;
    const end = ease(-0.6, 1.4, Math.min(i, count - i));
    return {
      x: from.x + long * t,
      y:
        from.y +
        (to.y - from.y) * t -
        up * high * end * (0.72 + 0.5 * hash(i, seed, 41)),
    };
  };
  /** A soft line through the middles between its points. */
  const soft = (points: Point[]) =>
    points
      .slice(1)
      .map((p, i) => {
        const q = points[i];
        return `Q${n(q.x)} ${n(q.y)} ${n((p.x + q.x) / 2)} ${n((p.y + q.y) / 2)}`;
      })
      .join("");
  const body = (up: number, down: number) => {
    const tops = Array.from({ length: count + 1 }, (_, i) => at(i, up));
    const last = tops[count];
    // Here and there it hangs over the edge.
    const below = Array.from({ length: count + 1 }, (_, i) => {
      const { x, y } = at(count - i, 0);
      return { x, y: y + down * high * hash(i, seed, 42) };
    });
    return `M${n(from.x)} ${n(from.y)}${soft(tops)}L${n(last.x)} ${n(last.y)}${soft(below)}Z`;
  };
  return `<path d="${body(1, 0.55)}" fill="url(#${uid}slush)"/><path d="${body(1, -0.35)}" fill="url(#${uid}snow)"/>`;
}

/** The floor under snow, and what lies on the far kerb and the one at the side. */
export function snowyFloor(evening: Evening, roof: Roof, hole: string): string {
  const { uid } = evening;
  const { floor, room, metre } = roof;
  const [[ax, ay], [bx, by], [cx, cy], [dx, dy]] = floor;
  const high = SIZE.lies.far * metre;
  const side = `<path d="M${n(dx)} ${n(dy - 0.4 * high)}L${n(ax)} ${n(ay - 0.4 * high)}" stroke="url(#${uid}snow)" stroke-width="${n(1.7 * high)}" stroke-linecap="round"/>`;
  return (
    `<path fill-rule="evenodd" d="M${n(ax)} ${n(ay)}L${n(bx)} ${n(by)}L${n(cx)} ${n(cy)}L${n(dx)} ${n(dy)}Z${hole}" fill="url(#${uid}slush)"/>` +
    drift(
      evening,
      [
        { x: ax, y: ay },
        { x: room.side, y: ay },
      ],
      high,
      1,
    ) +
    drift(
      evening,
      [
        { x: room.to, y: by },
        { x: bx, y: by },
      ],
      high,
      2,
    ) +
    side
  );
}

/** On the slab over the room. */
export function snowyTop(evening: Evening, { room }: Roof): string {
  const { metre, from, to, top } = room;
  const out = 0.14 * metre;
  const y = top - 0.13 * metre;
  return drift(
    evening,
    [
      { x: from - out, y },
      { x: to + out, y },
    ],
    SIZE.lies.room * metre,
    3,
  );
}

/** On the kerb on our side, which hides the feet of what is behind it. */
export function snowyKerb(evening: Evening, roof: Roof): string {
  const { from, foot, metre } = roof;
  const y = foot - 0.05 * metre;
  // It goes on beyond the side of the picture, like the kerb.
  return drift(
    evening,
    [
      { x: from - 0.05 * metre, y },
      { x: 1024, y },
    ],
    SIZE.lies.kerb * metre,
    4,
  );
}

/** Snow on something small, so wide on both sides of its middle. */
export const snowOn = (
  evening: Evening,
  { x, y }: Point,
  half: number,
  metre: number,
) =>
  `<path d="M${n(x - half)} ${n(y + 0.015 * metre)}Q${n(x - half)} ${n(y - 0.07 * metre)} ${n(x - 0.5 * half)} ${n(y - 0.06 * metre)}T${n(x + 0.3 * half)} ${n(y - 0.07 * metre)}Q${n(x + half)} ${n(y - 0.07 * metre)} ${n(x + half)} ${n(y + 0.015 * metre)}Q${n(x + 0.6 * half)} ${n(y + 0.05 * metre)} ${n(x)} ${n(y + 0.02 * metre)}T${n(x - half)} ${n(y + 0.015 * metre)}Z" fill="${tone(evening, SNOW, y, { lit: 0.6, warm: 0.62 })}"/>`;

/** A small snowman on the free side of the roof, about as tall as a child. */
export function snowman(evening: Evening, roof: Roof): string {
  const { uid, strength, spots } = evening;
  const { across, back, balls, at } = SIZE.man;
  const { x, foot, metre } = spotOn(roof, across, back);
  const y = (up: number) => foot - up * metre;
  // By day the Sun is on one side of it, and after dark the tree is.
  const way = strength > 0.5 ? -1 : clamp(2 * spots.lamp.right, -1, 1);
  const color = (hue: string, lit: number, warm: number) =>
    tone(evening, hue, foot, { lit, warm });
  const [bright, plain, dark] = [
    color(SNOW, 0.75, 0.68),
    color("#dfe7f2", 0.4, 0.34),
    color("#93a3bd", 0.12, 0.06),
  ];
  const round = `<radialGradient id="${uid}ball" cx="${n(0.5 + 0.2 * way)}" cy=".34" r=".72"><stop offset="0" stop-color="${bright}"/><stop offset=".5" stop-color="${plain}"/><stop offset="1" stop-color="${dark}"/></radialGradient>`;
  const [low, middle, head] = balls.map(
    (wide, i) =>
      `<ellipse cx="${n(x)}" cy="${n(y(at[i]))}" rx="${n((wide / 2) * metre)}" ry="${n((wide / 2) * metre * 0.95)}" fill="url(#${uid}ball)"/>`,
  );
  const wood = color("#5a4030", 0.3, 0.3);
  const arm = (side: number) =>
    `M${n(x + side * 0.16 * metre)} ${n(y(0.6))}l${n(side * 0.27 * metre)} ${n(-0.15 * metre)}m${n(-side * 0.08 * metre)} ${n(0.045 * metre)}l${n(side * 0.03 * metre)} ${n(-0.12 * metre)}`;
  const arms = `<path d="${arm(-1)}${arm(1)}" fill="none" stroke="${wood}" stroke-width="${n(0.034 * metre)}" stroke-linecap="round"/>`;
  const coal = (px: number, up: number, r: number) =>
    `<circle cx="${n(x + px * metre)}" cy="${n(y(up))}" r="${n(r * metre)}" fill="${color("#22252c", 0.3, 0.12)}"/>`;
  const nose = `<path d="M${n(x - 0.02 * metre)} ${n(y(0.865))}l${n(-0.17 * metre)} ${n(0.055 * metre)}l${n(0.17 * metre)} ${n(0.005 * metre)}Z" fill="${color("#ee7a24", 0.6, 0.7)}"/>`;
  const red = color("#c9252b", 0.45, 0.6);
  const scarf =
    `<path d="M${n(x + 0.07 * metre)} ${n(y(0.71))}l${n(0.1 * metre)} ${n(0.24 * metre)}l${n(-0.09 * metre)} ${n(0.03 * metre)}l${n(-0.07 * metre)} ${n(-0.25 * metre)}Z" fill="${mix(red, "#1a0c14", 0.2)}"/>` +
    `<path d="M${n(x - 0.14 * metre)} ${n(y(0.72))}q${n(0.14 * metre)} ${n(0.07 * metre)} ${n(0.28 * metre)} 0" fill="none" stroke="${red}" stroke-width="${n(0.082 * metre)}" stroke-linecap="round"/>`;
  const shade = `<ellipse cx="${n(x - 0.12 * way * metre)}" cy="${n(foot)}" rx="${n(0.42 * metre)}" ry="${n(0.05 * metre)}" fill="#0b1418" fill-opacity=".26"/>`;
  return (
    round +
    shade +
    low +
    arms +
    middle +
    head +
    scarf +
    coal(-0.07, 0.885, 0.019) +
    coal(0.035, 0.885, 0.019) +
    coal(-0.01, 0.58, 0.018) +
    coal(-0.01, 0.48, 0.018) +
    nose
  );
}
