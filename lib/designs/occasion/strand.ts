import { hash } from "../land/canvas";
import type { House } from "../land/spots";
import { n } from "../svg";
import { BULB, type Evening, isSeen, light } from "./lights";
import { isFree, type Point } from "./room";

interface Hold {
  from: Point;
  to: Point;
  /** Next to one 100 units long. */
  size: number;
  air: number;
  /** How far down the two poles go, where it hangs over a street. */
  foot?: number;
}

/** Points of a strand that hangs between two places, evenly along it. */
const hang = ({ from, to }: Hold, count: number, sag: number): Point[] =>
  Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count;
    return {
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t + sag * 4 * t * (1 - t),
    };
  });

const middleOf = ({ left, right, top }: House): Point => ({
  x: (left + right) / 2,
  y: top,
});

/** Real things that a strand can hang from, with nothing in front of it. */
function findHolds({ spots, taken, k }: Evening): Hold[] {
  const { houses, trees, square, clear } = spots;
  if (square?.isStreet) {
    // In a big city it goes from pole to pole over the street.
    const y = square.foot - 0.86 * square.tall;
    const poles = [
      { x: square.x - 92, y: y + k },
      { x: square.x, y: y - 3 * k },
      { x: square.x + 84, y: y + 2 * k },
    ];
    const both = { size: 0.88, air: 0.12, foot: square.foot };
    return [
      { from: poles[0], to: poles[1], ...both },
      { from: poles[1], to: poles[2], ...both },
    ];
  }
  const isOpen = (hold: Hold, own: number) =>
    hang(hold, 12, 15 * hold.size * k).every(
      (p) =>
        p.x > 40 &&
        p.x < 960 &&
        p.y < clear + 2 &&
        isSeen(houses, own, p) &&
        // Over a roof it is part of the land. Above that it is in the sky.
        (p.y > taken.skyline(p.x) || isFree(taken, p, 4)),
    );
  // From one roof to another, over whatever is lower in between.
  const roofs = houses
    .map((house, i) => ({ i, air: house.air, at: middleOf(house) }))
    .filter(({ i, air, at }) => air < 0.7 && isSeen(houses, i, at));
  const holds: { hold: Hold; own: number; cost: number }[] = [];
  roofs.forEach((a, i) => {
    for (const b of roofs.slice(i + 1)) {
      const [from, to] = a.at.x < b.at.x ? [a.at, b.at] : [b.at, a.at];
      const long = to.x - from.x;
      if (long < 52 || long > 105 || Math.abs(to.y - from.y) > 0.36 * long)
        continue;
      holds.push({
        hold: { from, to, size: long / 100, air: Math.max(a.air, b.air) },
        own: b.i,
        cost: Math.abs(80 - long) + Math.abs(500 - from.x) / 8 + from.y / 4,
      });
    }
  });
  holds.sort((a, b) => a.cost - b.cost);
  const first = holds.find(({ hold, own }) => isOpen(hold, own))?.hold;
  if (first) {
    // Where the next roof is as good, the strand goes on to it.
    const next = holds.find(
      ({ hold, own }) =>
        (Math.abs(hold.from.x - first.to.x) < 14 ||
          Math.abs(hold.to.x - first.from.x) < 14) &&
        Math.abs(hold.from.y - first.from.y) < 24 * k &&
        isOpen(hold, own),
    )?.hold;
    return next ? [first, next] : [first];
  }

  const oak = trees.findLast(({ kind }) => kind === "oak");
  if (oak) {
    const y = oak.top + 0.42 * (oak.foot - oak.top);
    const half = 0.4 * oak.wide;
    const from = { x: oak.x - half, y };
    const to = { x: oak.x + half, y: y - 3 * k };
    return [{ from, to, size: half / 50, air: oak.air }];
  }
  const [near, far] = trees.filter(({ kind }) => kind === "palm");
  if (!near || !far) return [];
  // They lean, so the lower one is held close to its crown.
  const [from, to] = [near.trunk[5], far.trunk[7]].map(([x, y]) => ({ x, y }));
  const size = Math.hypot(to.x - from.x, to.y - from.y) / 100;
  const hold = { from, to, size, air: near.air };
  return isOpen(hold, houses.length) ? [hold] : [];
}

/** A strand in shallow curves: small bulbs, or paper lanterns. */
export function drawStrand(evening: Evening, isLanterns: boolean): string {
  // Lanterns are bigger, so one curve of them is enough.
  return findHolds(evening)
    .slice(0, isLanterns ? 1 : 2)
    .map((hold) => drawSpan(evening, hold, isLanterns))
    .join("");
}

function drawSpan(evening: Evening, hold: Hold, isLanterns: boolean): string {
  const { k, strength, seed, uid } = evening;
  const { from, to, size, air, foot } = hold;
  const sag = 15 * size * k;
  const poles = foot
    ? `<path d="M${n(from.x)} ${n(from.y - 2)}V${n(foot)}M${n(to.x)} ${n(to.y - 2)}V${n(foot)}" stroke="#0a0e1c" stroke-width="1.5" stroke-opacity="${n(0.8 * strength)}"/>`
    : "";
  const low = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 + 2 * sag };
  const wire = `<path d="M${n(from.x)} ${n(from.y)}Q${n(low.x)} ${n(low.y)} ${n(to.x)} ${n(to.y)}" fill="none" stroke="#0c1024" stroke-width=".8" stroke-opacity="${n(0.55 * strength)}"/>`;
  const big = 0.55 + 0.45 * Math.min(1, size);
  const marks = isLanterns
    ? hang(hold, 5, sag).map(({ x, y }, i) => {
        const [wide, tall] = [3.9 * big, 3.4 * big];
        const at = `cx="${n(x)}" cy="${n(y + tall + 0.6)}"`;
        const seen = strength * (0.86 + 0.14 * hash(i, 3, seed));
        return `<circle ${at} r="${n(13 * big)}" fill="url(#${uid}glow)" fill-opacity="${n(0.65 * strength)}"/><ellipse ${at} rx="${n(wide)}" ry="${n(tall)}" fill="url(#${uid}paper)" fill-opacity="${n(seen * (1 - 0.3 * air))}"/>`;
      })
    : hang(hold, Math.max(5, Math.round(10 * size)), sag).map(({ x, y }, i) => {
        const dim = 0.86 + 0.14 * hash(i, 4, seed);
        const look = { wide: 1.4 * big, glow: 6.4 * big, far: air, dim };
        return light(evening, { x, y: y + 1 }, { color: BULB, ...look });
      });
  return poles + wire + marks.join("");
}

export const paperOf = ({ uid }: Evening) =>
  `<radialGradient id="${uid}paper"><stop offset="0" stop-color="#ffb06a"/><stop offset=".45" stop-color="#ee5a38"/><stop offset="1" stop-color="#b52a22"/></radialGradient>`;
