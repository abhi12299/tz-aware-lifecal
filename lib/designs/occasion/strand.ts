import { hash } from "../land/canvas";
import type { House } from "../land/spots";
import { mix, n } from "../svg";
import { type Evening, isClear, isSeen, light, stringColor } from "./lights";
import type { Point } from "./room";

interface Hold {
  from: Point;
  to: Point;
  /** Next to one 100 units long. */
  size: number;
  air: number;
  /** How far down the two poles go, where it hangs over a street. */
  foot?: number;
  /** Which end has no pole of its own, but the top of a tree. */
  isPeakRight?: boolean;
}

/** Coloured bulbs, paper lanterns, or by day flags or a green garland. */
export type Strand = "bulbs" | "lanterns" | "flags" | "garland";

/** Flags of plain paper, and the baubles on a garland. */
const PAPERS: Partial<Record<Strand, string[]>> = {
  flags: ["#c8483a", "#e3a92f", "#2f8f86", "#e9dcc0", "#b8487e"],
  garland: ["#d8412f", "#f1e8d4", "#d8412f", "#e8b54a"],
};

/** How thick a garland is. */
const ROPE = 4;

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

/** What hangs on a strand, where it is drawn and how big. */
function marksOf(hold: Hold, kind: Strand, k: number) {
  const big = 0.55 + 0.45 * Math.min(1, hold.size);
  const [count, look, drop] =
    kind === "lanterns"
      ? [5, { wide: 3.9 * big, tall: 3.4 * big, glow: 13 * big }, 4 * big]
      : kind === "garland"
        ? [
            7 * hold.size,
            { wide: 2.4 * big, tall: 2.4 * big, glow: 0 },
            3 * big,
          ]
        : kind === "flags"
          ? [
              9 * hold.size,
              { wide: 4 * big, tall: 4.8 * big, glow: 0 },
              4.4 * big,
            ]
          : [
              10 * hold.size,
              { wide: 1.4 * big, tall: 1.4 * big, glow: 6.4 * big },
              1,
            ];
  const points = hang(hold, Math.max(5, Math.round(count)), k).map(
    ({ x, y }) => ({ x, y: y + drop }),
  );
  return { points, look };
}

const middleOf = ({ left, right, top }: House): Point => ({
  x: (left + right) / 2,
  y: top,
});

/**
 * Real things that a strand can hang from, with nothing in front of it. Over a
 * street it can also run up to the top of a tree in the middle.
 */
function findHolds(evening: Evening, kind: Strand, peak?: Point): Hold[] {
  const { spots, k } = evening;
  const { houses, trees, square, clear, landmark } = spots;
  const rope = kind === "garland" ? ROPE / 2 : 0.5;
  const isOpen = (hold: Hold, own = houses.length) => {
    const { points, look } = marksOf(hold, kind, k);
    const isInView = (p: Point) =>
      p.x > 40 && p.x < 960 && isSeen(houses, own, p);
    return (
      points.every((p) => isInView(p) && isClear(evening, p, look)) &&
      hang(hold, 24, k).every((p) =>
        isClear(evening, p, { wide: rope, glow: rope }),
      )
    );
  };
  if (square?.isStreet) {
    // In a big city it goes from pole to pole over the street.
    const y = square.foot - 0.86 * square.tall;
    const x = peak?.x ?? square.x;
    const pole = (aside: number, down: number) => ({
      x: x + aside,
      y: y + down * k,
    });
    const middle = peak ?? pole(0, -3);
    const both = { size: 0.88, air: 0.12, foot: square.foot };
    return [
      {
        from: pole(-92, 1),
        to: middle,
        ...both,
        isPeakRight: peak && true,
      },
      { from: middle, to: pole(84, 2), ...both, isPeakRight: peak && false },
      { from: pole(-180, -1), to: pole(-92, 1), ...both },
      { from: pole(84, 2), to: pole(170, 0), ...both },
      // The trees next to us would hide it at the sides.
    ].filter((hold) => hold.from.x > 190 && hold.to.x < 810 && isOpen(hold));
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
      // Not across the front of the landmark.
      if (landmark && from.x < landmark.to && to.x > landmark.from) continue;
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

/** Strands in shallow curves. */
export function drawStrands(
  evening: Evening,
  kind: Strand,
  { most = 4, peak }: { most?: number; peak?: Point } = {},
): string {
  return findHolds(evening, kind, peak)
    .slice(0, most)
    .map((hold) => drawSpan(evening, hold, kind))
    .join("");
}

function drawSpan(evening: Evening, hold: Hold, kind: Strand): string {
  const { k, seed, uid, air: haze, near } = evening;
  const { from, to, air, foot, isPeakRight } = hold;
  const papers = PAPERS[kind];
  const strength = papers ? 1 : evening.strength;
  const wood = papers ? mix(near, "#1a1c22", 0.55) : "#0a0e1c";
  const pole = ({ x, y }: Point) => `M${n(x)} ${n(y - 2)}V${n(foot ?? y)}`;
  const poles = foot
    ? `<path d="${isPeakRight === false ? "" : pole(from)}${isPeakRight ? "" : pole(to)}" stroke="${wood}" stroke-width="1.5" stroke-opacity="${n(0.8 * strength)}"/>`
    : "";
  const low = (from.y + to.y) / 2 + 2 * sagOf(hold, k);
  const line = (look: string) =>
    `<path d="M${n(from.x)} ${n(from.y)}Q${n((from.x + to.x) / 2)} ${n(low)} ${n(to.x)} ${n(to.y)}" fill="none" ${look}/>`;
  const green = (color: string) => mix(color, haze, 0.08 + 0.5 * air);
  const big = Math.min(1, hold.size);
  const wire =
    kind === "garland"
      ? line(`stroke="${green("#1f5236")}" stroke-width="${n(ROPE * big)}"`) +
        // Its needles catch the light here and there.
        line(
          `stroke="${green("#4c9a63")}" stroke-width="${n(0.6 * ROPE * big)}" stroke-dasharray="1.3 1.5"`,
        )
      : line(
          `stroke="#0c1024" stroke-width=".8" stroke-opacity="${n(0.55 * strength)}"`,
        );
  const { points, look } = marksOf(hold, kind, k);
  const marks = points.map((p, i) => {
    const dim = 0.86 + 0.14 * hash(i, 4, seed);
    if (papers) {
      const { wide, tall } = look;
      const paint = mix(papers[i % papers.length], haze, 0.1 + 0.5 * air);
      if (kind === "garland")
        return `<circle cx="${n(p.x)}" cy="${n(p.y)}" r="${n(wide)}" fill="${paint}"/>`;
      // A light wind lifts them all a little to one side.
      const tip = p.x + wide * (0.25 + 0.5 * hash(i, 5, seed));
      return `<path d="M${n(p.x - wide)} ${n(p.y - tall)}H${n(p.x + wide)}L${n(tip)} ${n(p.y + tall)}Z" fill="${paint}"/>`;
    }
    if (kind === "bulbs")
      return light(evening, p, {
        ...look,
        color: stringColor(i),
        far: air,
        dim,
      });
    const at = `cx="${n(p.x)}" cy="${n(p.y)}"`;
    return `<circle ${at} r="${n(look.glow)}" fill="url(#${uid}glow)" fill-opacity="${n(0.65 * strength)}"/><ellipse ${at} rx="${n(look.wide)}" ry="${n(look.tall)}" fill="url(#${uid}paper)" fill-opacity="${n(strength * dim * (1 - 0.3 * air))}"/>`;
  });
  return poles + wire + marks.join("");
}

export const paperOf = ({ uid }: Evening) =>
  `<radialGradient id="${uid}paper"><stop offset="0" stop-color="#ffb06a"/><stop offset=".45" stop-color="#ee5a38"/><stop offset="1" stop-color="#b52a22"/></radialGradient>`;
