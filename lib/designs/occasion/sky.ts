import { hash } from "../land/canvas";
import type { Spots } from "../land/spots";
import { mix, n, WIDTH } from "../svg";
import { isFree, type Point, type Taken } from "./room";

/** The part of the sky these may use, just above the roofs. */
export interface Air {
  taken: Taken;
  landmark: Spots["landmark"];
  height: number;
  /** Units of height for one unit of the design. */
  k: number;
  /** The colour of the sky just above the land. */
  air: string;
  seed: number;
  uid: string;
}

const TOP = 0.55;

interface Flying {
  at: [dx: number, dy: number];
  /** Half its size, with some room. */
  reach: number;
}

/**
 * A place for things that fly close together, just above the roofs. It is
 * another one each hour, not close by the Sun and not over the highest roofs.
 */
function findPlace(
  { taken, height, k, seed }: Air,
  things: Flying[],
  { sunX, hour }: { sunX: number; hour: number },
): Point | null {
  const top = TOP * height;
  let best: Point | null = null;
  let least = Number.POSITIVE_INFINITY;
  for (let i = 0; i < 240; i++) {
    const at = {
      x: 170 + 660 * hash(i, Math.floor(hour), seed + 741),
      y: top + 0.1 * height * hash(i, Math.floor(hour), seed + 742),
    };
    const isClear = things.every(({ at: [dx, dy], reach }) => {
      const p = { x: at.x + dx, y: at.y + dy };
      return (
        p.x > 60 &&
        p.x < WIDTH - 60 &&
        p.y - reach > top &&
        p.y + reach + 10 * k < taken.skyline(p.x - reach, p.x + reach) &&
        isFree(taken, p, reach)
      );
    });
    if (!isClear) continue;
    const cost =
      Math.max(0, 300 - Math.abs(at.x - sunX)) / 100 +
      Math.max(0, 90 * k - (taken.skyline(at.x) - at.y)) / (50 * k) +
      Math.abs(at.x - 500) / 700;
    if (cost < least) [best, least] = [at, cost];
  }
  return best;
}

export interface Day {
  sunX: number;
  hour: number;
}
export type Drawing = { defs: string; body: string } | null;

/** Where each balloon is next to the first, how wide, and its colour. */
const BALLOONS: { at: [number, number]; wide: number; color: string }[] = [
  { at: [0, 0], wide: 15, color: "#cf4636" },
  { at: [-26, -17], wide: 13.5, color: "#e2a62c" },
  { at: [22, -25], wide: 13, color: "#2f8f9a" },
  { at: [-7, -46], wide: 11.5, color: "#c04f86" },
  { at: [42, -54], wide: 10.5, color: "#e9d9b4" },
  { at: [-40, -60], wide: 10, color: "#5a7fc0" },
  { at: [14, -76], wide: 9, color: "#dd7a3a" },
];

/** A few balloons that got away, smaller the higher they are. */
export function drawBalloons(options: Air & Day): Drawing {
  const { k, air, sunX, uid } = options;
  const all = BALLOONS.map(
    ({ at: [dx, dy], wide }): Flying => ({ at: [dx, dy * k], reach: wide }),
  );
  for (const count of [7, 5, 3]) {
    const best = findPlace(options, all.slice(0, count), options);
    if (!best) continue;
    const balloons = BALLOONS.slice(0, count).map(({ at, wide, color }, i) => {
      const [x, y] = [best.x + at[0], best.y + at[1] * k];
      const w = wide / 2;
      const paint = mix(color, air, 0.1 + 0.035 * i);
      const shine = `<ellipse cx="${n(w * 0.32 * (sunX > x ? 1 : -1))}" cy="${n(-w * 0.45)}" rx="${n(w * 0.26)}" ry="${n(w * 0.36)}" fill="#fff" fill-opacity=".4"/>`;
      return `<g transform="translate(${n(x)} ${n(y)})"><path d="M0 ${n(w * 1.3)}q${n(w * 0.5)} ${n(w * 0.8)} 0 ${n(w * 1.6)}" fill="none" stroke="#43352f" stroke-width=".5" stroke-opacity=".45"/><path d="M0 ${n(w * 1.36)}C${n(-w * 0.7)} ${n(w * 0.75)} ${n(-w)} ${n(w * 0.3)} ${n(-w)} ${n(-w * 0.1)}A${n(w)} ${n(w * 1.08)} 0 0 1 ${n(w)} ${n(-w * 0.1)}C${n(w)} ${n(w * 0.3)} ${n(w * 0.7)} ${n(w * 0.75)} 0 ${n(w * 1.36)}Z" fill="${paint}"/><path d="M0 ${n(w * 1.36)}C${n(-w * 0.7)} ${n(w * 0.75)} ${n(-w)} ${n(w * 0.3)} ${n(-w)} ${n(-w * 0.1)}A${n(w)} ${n(w * 1.08)} 0 0 1 ${n(w)} ${n(-w * 0.1)}C${n(w)} ${n(w * 0.3)} ${n(w * 0.7)} ${n(w * 0.75)} 0 ${n(w * 1.36)}Z" fill="url(#${uid}round)"/>${shine}</g>`;
    });
    return {
      defs: `<radialGradient id="${uid}round" cx="${sunX > 500 ? ".66" : ".34"}" cy=".3" r=".85"><stop offset=".35" stop-color="#1b1430" stop-opacity="0"/><stop offset="1" stop-color="#1b1430" stop-opacity=".34"/></radialGradient>`,
      body: balloons.reverse().join(""),
    };
  }
  return null;
}
