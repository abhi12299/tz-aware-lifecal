import { hash } from "../land/canvas";
import { ease } from "../noise";
import { type Evening, isClear, isSeen, light } from "./lights";
import type { Point } from "./room";

/** Clay lamps burn down in the night. */
const burning = (hour: number) =>
  hour < 12 ? 0.18 + 0.82 * ease(3, 0, hour) : 1;

/**
 * Diwali means a row of lamps, and that is what is drawn: a few short rows on
 * roof edges and balconies, never a grid. Where the houses are small a few roofs
 * have some each. By a lone tree or on a beach there is one row on the ground.
 */
export function drawLamps(evening: Evening): string {
  const { hour, isEve, isFalling, seed, k, horizon, spots } = evening;
  const { near, landmark } = spots;
  const left = burning(hour);
  /** Whether it would stand before the landmark, which has light of its own. */
  const isBefore = ({ x }: Point) =>
    landmark !== null && x > landmark.from - 6 && x < landmark.to + 6;
  /** Whether the wall close to us stands before a place below the horizon. */
  const isHidden = ({ x, y }: Point) =>
    near !== null &&
    (near.isFlipped ? 1000 - x : x) > near.near.from - 10 &&
    y > horizon + 8 * k;
  // In rain or snow only those under a roof stay lit, and there are few on the eve.
  const rows = placeRows(evening).filter(
    ({ isSheltered }) => isSheltered || !isFalling,
  );
  return (isEve ? rows.slice(0, Math.ceil(rows.length / 3)) : rows)
    .flatMap(({ points, size, air, isWet }, row) =>
      points.map((p, i) => {
        if (isBefore(p) || isHidden(p) || hash(i, row, seed + 700) > left)
          return "";
        const dim = 0.74 + 0.26 * hash(i, row, seed + 701);
        const wide = 1.12 * size;
        const glow = 7.5 * size;
        const look = { wide, tall: wide * 1.35, glow, far: air, dim };
        const lamp = light(evening, p, look);
        if (!isWet) return lamp;
        // The water gives each one back, broken by its waves.
        const shine = [6, 10, 15].map((down, j) =>
          isHidden({ x: p.x, y: p.y + down * k })
            ? ""
            : light(
                evening,
                { x: p.x + 2 * hash(i, j, seed) - 1, y: p.y + down * k },
                {
                  wide: 1.6 - 0.2 * j,
                  tall: 0.55,
                  glow: 0,
                  dim: dim * (0.5 - 0.13 * j),
                },
              ),
        );
        return lamp + shine.join("");
      }),
    )
    .join("");
}

interface Row {
  points: Point[];
  size: number;
  air: number;
  /** Under the balcony above it, or by the water. */
  isSheltered?: boolean;
  isWet?: boolean;
}

function placeRows(evening: Evening): Row[] {
  const { spots, seed, k, horizon } = evening;
  const { houses, trees, square, clear } = spots;
  const inView = houses
    .map((house, i) => ({ house, i }))
    .filter(({ house }) => house.left > 40 && house.right < 960);
  const rows: Row[] = [];
  /** Lamps side by side on a ledge, but for those that could not be seen. */
  const along = (
    own: number,
    { from, to, y }: { from: number; to: number; y: number },
    most: number,
    pitch: number,
  ) => {
    const count = Math.min(most, Math.floor((to - from - 4) / pitch) + 1);
    const spare = to - from - 4 - (count - 1) * pitch;
    const start = from + 2 + spare * hash(own, most, seed + 711);
    return Array.from({ length: Math.max(0, count) }, (_, j) => ({
      x: start + j * pitch + (hash(j, own, seed + 710) - 0.5) * 0.16 * pitch,
      y,
    })).filter(
      (p) =>
        p.y < clear &&
        isSeen(houses, own, p) &&
        isClear(evening, p, { wide: 1.2, glow: 7.5 }),
    );
  };

  const tall = inView
    .filter(({ house }) => house.floor > 7 * k && house.to - house.from > 38)
    .reverse();
  if (tall.length > 1) {
    const [first, second] = tall;
    const other = tall.find(
      ({ house }) => Math.abs(house.left - first.house.left) > 260,
    );
    const onRoof = ({ house, i }: (typeof tall)[number], most: number) => {
      const edge = { from: house.left, to: house.right, y: house.top - 1.4 };
      const points = along(i, edge, most, 8.4);
      rows.push({ points, size: 1, air: house.air });
    };
    onRoof(first, 10);
    // On the rail of a balcony, which is dark between two rows of windows.
    const { top, floor, from, to, air } = second.house;
    const storey = 3 + Math.floor(hash(2, 1, seed) * 2);
    const rail = { from, to, y: top + floor * (storey + 1.04) };
    const points = along(second.i, rail, 7, 8.4);
    rows.push({ points, size: 1, air, isSheltered: true });
    if (other) onRoof(other, 6);
    return rows.filter(({ points }) => points.length > 2);
  }

  if (inView.length > 0 && square) {
    const near = inView
      .filter(({ house }) => house.isFlat)
      .sort(
        (a, b) =>
          Math.abs(a.house.left - square.x) - Math.abs(b.house.left - square.x),
      );
    const isBySea = Math.abs(square.foot - horizon) < 3 * k;
    for (const spot of near) {
      if (rows.length === (isBySea ? 2 : 7)) break;
      const { top, left, right, air } = spot.house;
      const pitch = right - left > 22 ? 5.6 : 4.4;
      const edge = { from: left, to: right, y: top - 1 };
      const points = along(spot.i, edge, 5, pitch);
      const isApart = rows.every(
        ({ points: [p] }) => Math.abs(p.x - left) > 18,
      );
      // Two lamps side by side would look like a pair of eyes.
      if (points.length > 2 && isApart)
        rows.push({ points, size: pitch / 5.6, air });
    }
    // The wall along the water is the best place of all for a row.
    if (isBySea)
      rows.unshift({
        points: Array.from({ length: 8 }, (_, i) => ({
          x: square.x + (i - 3.5) * 9.5 + hash(i, 9, seed + 712),
          y: horizon - 1.6 * k,
        })),
        size: 0.85,
        air: 0.3,
        isWet: true,
      });
    return rows;
  }

  const tree = trees.findLast(({ kind }) => kind !== "fir");
  if (!tree) return rows;
  const way = tree.x < 500 ? 1 : -1;
  // Away from the trunk and toward us, each a little farther from the last.
  const points = Array.from({ length: 6 }, (_, i) =>
    tree.kind === "palm"
      ? { x: tree.x + way * (34 + 11 * i), y: horizon + (50 + 1.3 * i) * k }
      : {
          x: tree.x + way * (12 + 8 * i + 1.3 * i * i),
          y: tree.foot + (3 + 1.2 * i + 0.75 * i * i) * k,
        },
  );
  return [{ points, size: 1, air: tree.air }];
}
