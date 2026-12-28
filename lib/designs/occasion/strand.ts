import { hash } from "../land/canvas";
import type { House } from "../land/spots";
import { n } from "../svg";
import { BULB, type Evening, isClear, isSeen, light } from "./lights";
import type { Point } from "./room";

interface Hold {
  from: Point;
  to: Point;
  /** Next to one 100 units long. */
  size: number;
  air: number;
  /** How far down the two poles go, where it hangs over a street. */
  foot?: number;
}

const sagOf = ({ size }: Hold, k: number) => 15 * size * k;

/** Points of a strand that hangs between two places, evenly along it. */
const hang = (hold: Hold, count: number, k: number): Point[] =>
  Array.from({ length: count }, (_, i) => {
    const { from, to } = hold;
    const t = (i + 0.5) / count;
    return {
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t + sagOf(hold, k) * 4 * t * (1 - t),
    };
  });

/** The bulbs or lanterns of a strand, where they are drawn and how big. */
function marksOf(hold: Hold, isLanterns: boolean, k: number) {
  const big = 0.55 + 0.45 * Math.min(1, hold.size);
  const count = isLanterns ? 5 : Math.max(5, Math.round(10 * hold.size));
  const look = isLanterns
    ? { wide: 3.9 * big, tall: 3.4 * big, glow: 13 * big }
    : { wide: 1.4 * big, tall: 1.4 * big, glow: 6.4 * big };
  const drop = isLanterns ? look.tall + 0.6 : 1;
  const points = hang(hold, count, k).map(({ x, y }) => ({ x, y: y + drop }));
  return { points, look };
}

const middleOf = ({ left, right, top }: House): Point => ({
  x: (left + right) / 2,
  y: top,
});

/** Real things that a strand can hang from, with nothing in front of it. */
function findHolds(evening: Evening, isLanterns: boolean): Hold[] {
  const { spots, k } = evening;
  const { houses, trees, square, clear } = spots;
  const isOpen = (hold: Hold, own = houses.length) => {
    const { points, look } = marksOf(hold, isLanterns, k);
    const isInView = (p: Point) =>
      p.x > 40 && p.x < 960 && isSeen(houses, own, p);
    return (
      points.every((p) => isInView(p) && isClear(evening, p, look)) &&
      hang(hold, 24, k).every((p) =>
        isClear(evening, p, { wide: 0.5, glow: 0.5 }),
      )
    );
  };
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
    ].filter((hold) => isOpen(hold));
  }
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
      if (Math.max(from.y, to.y) + 4 * k > clear) continue;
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
    const hold = { from, to, size: half / 50, air: oak.air };
    return isOpen(hold) ? [hold] : [];
  }
  const [near, far] = trees.filter(({ kind }) => kind === "palm");
  if (!near || !far) return [];
  // They lean, so the lower one is held close to its crown.
  const [from, to] = [near.trunk[5], far.trunk[7]].map(([x, y]) => ({ x, y }));
  const size = Math.hypot(to.x - from.x, to.y - from.y) / 100;
  const hold = { from, to, size, air: near.air };
  return isOpen(hold) ? [hold] : [];
}

/** A strand in shallow curves: small bulbs, or paper lanterns. */
export function drawStrand(evening: Evening, isLanterns: boolean): string {
  // Lanterns are bigger, so one curve of them is enough.
  return findHolds(evening, isLanterns)
    .slice(0, isLanterns ? 1 : 2)
    .map((hold) => drawSpan(evening, hold, isLanterns))
    .join("");
}

function drawSpan(evening: Evening, hold: Hold, isLanterns: boolean): string {
  const { k, strength, seed, uid } = evening;
  const { from, to, air, foot } = hold;
  const poles = foot
    ? `<path d="M${n(from.x)} ${n(from.y - 2)}V${n(foot)}M${n(to.x)} ${n(to.y - 2)}V${n(foot)}" stroke="#0a0e1c" stroke-width="1.5" stroke-opacity="${n(0.8 * strength)}"/>`
    : "";
  const low = (from.y + to.y) / 2 + 2 * sagOf(hold, k);
  const wire = `<path d="M${n(from.x)} ${n(from.y)}Q${n((from.x + to.x) / 2)} ${n(low)} ${n(to.x)} ${n(to.y)}" fill="none" stroke="#0c1024" stroke-width=".8" stroke-opacity="${n(0.55 * strength)}"/>`;
  const { points, look } = marksOf(hold, isLanterns, k);
  const marks = points.map((p, i) => {
    const dim = 0.86 + 0.14 * hash(i, 4, seed);
    if (!isLanterns)
      return light(evening, p, { ...look, color: BULB, far: air, dim });
    const at = `cx="${n(p.x)}" cy="${n(p.y)}"`;
    return `<circle ${at} r="${n(look.glow)}" fill="url(#${uid}glow)" fill-opacity="${n(0.65 * strength)}"/><ellipse ${at} rx="${n(look.wide)}" ry="${n(look.tall)}" fill="url(#${uid}paper)" fill-opacity="${n(strength * dim * (1 - 0.3 * air))}"/>`;
  });
  return poles + wire + marks.join("");
}

export const paperOf = ({ uid }: Evening) =>
  `<radialGradient id="${uid}paper"><stop offset="0" stop-color="#ffb06a"/><stop offset=".45" stop-color="#ee5a38"/><stop offset="1" stop-color="#b52a22"/></radialGradient>`;
