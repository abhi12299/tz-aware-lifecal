import { hash } from "../land/canvas";
import type { Spots } from "../land/spots";
import { mix, n } from "../svg";
import { isFree, type Taken } from "./room";

/** The colours that are thrown at Holi. */
const POWDERS = [
  "#e23d86",
  "#f2b21f",
  "#2fa866",
  "#7a4fc0",
  "#ee6b2d",
  "#1f9fc4",
];

/** Where each handful goes up, next to the middle of the place, and how high. */
const THROWN: [aside: number, high: number][] = [
  [-8, 1.25],
  [40, 0.95],
  [-84, 1.05],
  [126, 1.15],
  [-132, 0.8],
  [172, 0.72],
];

/**
 * Handfuls of coloured powder in the air over the street on the day of Holi.
 * Each is thrown up from one spot, so it is narrow at its foot, opens as it
 * rises, and has loose grains around it. Smoke would have neither.
 */
export function drawPowder({
  spots: { square, seed, landmark, houses },
  taken,
  k,
  air,
  haze,
  hour,
  uid,
}: {
  spots: Spots;
  taken: Taken;
  k: number;
  air: string;
  haze: number;
  hour: number;
  uid: string;
}): { defs: string; body: string } | null {
  if (!square) return null;
  const turn = Math.floor(hour);
  const size = square.tall / 38;
  const lean = hash(turn, 1, seed + 760) < 0.5 ? -1 : 1;
  const foot = square.foot - 4 * k;
  const thrown = THROWN.map(([aside, high], i) => ({
    x: square.x + (aside + 16 * (hash(i, turn, seed + 761) - 0.5)) * size,
    high,
    reach: 19 * high * size,
  }));
  const drift = lean * 15 * size;
  const isBefore = ({ x, reach }: (typeof thrown)[number]) =>
    !!landmark &&
    x + Math.max(0, drift) + reach > landmark.from &&
    x + Math.min(0, drift) - reach < landmark.to;
  if (landmark && thrown.some(isBefore)) {
    // They stay below its foot. Where there is no room for that, they all make
    // way for it and go up on both sides.
    const { from, to } = landmark;
    const room = (foot - landmark.foot) / ((58 * k + 16) * size);
    for (const one of thrown)
      if (room >= 0.45) {
        if (isBefore(one)) one.high = Math.min(one.high, room);
      } else if (one.x < (from + to) / 2)
        one.x = Math.min(
          one.x - (to - from) / 2,
          from - one.reach - Math.max(0, drift),
        );
      else
        one.x = Math.max(
          one.x + (to - from) / 2,
          to + one.reach - Math.min(0, drift),
        );
  }
  // A small town ends somewhere, and there may be water next to it.
  const isInTown = (x: number) =>
    square.isStreet ||
    houses.length === 0 ||
    (houses.some(({ left }) => left < x) &&
      houses.some(({ right }) => right > x));
  const body = thrown.map(({ x, high }, i) => {
    const tall = 58 * high * size * k;
    const at = (t: number) => ({
      x: x + drift * t * t,
      y: foot - tall * (1 - (1 - t) ** 1.7),
    });
    const wide = (t: number) => (2.5 + 15 * t ** 0.9) * high * size;
    if (x < 40 || x > 960 || !isInTown(x)) return "";
    if (!isFree(taken, at(0.8), 1, wide(1) * 1.6)) return "";
    const roll = (j: number, salt: number) =>
      hash(i * 40 + j, turn, seed + salt);
    // Many small clouds of different sizes, so that its edge is never round.
    const puffs = Array.from({ length: 30 }, (_, j) => {
      const t = ((j + 0.5) / 30) ** 0.8;
      const p = at(t);
      const angle = 2 * Math.PI * roll(j, 762);
      const out = wide(t) * 0.95 * Math.sqrt(roll(j, 763));
      const r = wide(t) * (0.32 + 0.5 * roll(j, 764)) + 0.8 * size;
      return `<circle cx="${n(p.x + Math.cos(angle) * out)}" cy="${n(p.y + Math.sin(angle) * out * 0.75)}" r="${n(r)}"/>`;
    });
    const grains = Array.from({ length: 54 }, (_, j) => {
      const t = 0.25 + 0.75 * roll(j, 765);
      const p = at(t);
      const angle = 2 * Math.PI * roll(j, 766);
      const out = wide(t) * (0.35 + 1.15 * roll(j, 767));
      const r = (0.35 + 0.75 * roll(j, 768) ** 2) * Math.sqrt(size);
      return `<circle cx="${n(p.x + Math.cos(angle) * out)}" cy="${n(p.y + Math.sin(angle) * out * 0.85)}" r="${n(r)}"/>`;
    });
    const color = mix(POWDERS[i], air, 0.08 + 0.4 * haze);
    return `<g fill="url(#${uid}powder${i})">${puffs.join("")}</g><g fill="${color}" fill-opacity=".85">${grains.join("")}</g>`;
  });
  if (body.every((one) => one === "")) return null;
  return {
    defs: POWDERS.map((color, i) => {
      const paint = mix(color, air, 0.06 + 0.4 * haze);
      return `<radialGradient id="${uid}powder${i}"><stop offset="0" stop-color="${paint}" stop-opacity=".5"/><stop offset=".6" stop-color="${paint}" stop-opacity=".3"/><stop offset="1" stop-color="${paint}" stop-opacity="0"/></radialGradient>`;
    }).join(""),
    body: body.reverse().join(""),
  };
}
