import { hash } from "../land/canvas";
import { BENCH, type Court } from "../land/court";
import { LENS } from "../land/near";
import { mix, n } from "../svg";
import type { Evening } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import { litAt, toneOf, WARM } from "./silklight";

/** Sizes in metres. */
const SIZE = {
  /** A round table with bent legs, and the dish on it. */
  table: { wide: 0.5, tall: 0.24, dish: 0.4 },
  /** A rice cake in the shape of half a moon. */
  cake: { wide: 0.09, tall: 0.05 },
};
/** Where the table stands on the bench. */
const PLACE = { right: 1.56, away: 3.4 };

/** A small table with bent legs, and half-moon rice cakes in a heap on a dish. */
export function drawTable(evening: Evening, { at }: Court): string {
  const { k, strength } = evening;
  const tone = toneOf(evening);
  const metre = (LENS * k) / PLACE.away;
  const { wide, tall, dish } = SIZE.table;
  const [x, foot] = at(PLACE.right, BENCH.up, PLACE.away);
  const y = foot - tall * metre;
  const half = (wide / 2) * metre;
  const flat = 5.5 * k;
  const wood = (color: string, at: number, way = 0, by = 1) =>
    tone(color, at, way, by);

  const shade = `<ellipse cx="${n(x + castOf(evening) * 0.12 * metre * (1 - strength) + 22 * strength)}" cy="${n(foot + 1)}" rx="${n(1.02 * half)}" ry="${n(12 * k)}" fill="#1d1016" fill-opacity=".34"/>`;
  /** A leg bends out below the table and in again above its foot. */
  const leg = (way: number, share: number, base: number, color: string) => {
    const [a, b, c] = [x + way * share * half, y + 4 * k, base];
    // Its outer line, and its inner one, which is where it gets its shape.
    const h = c - b;
    const line = (off: number, bend: number) =>
      [
        [a - way * off, b],
        [a - way * (off - bend), b + 0.34 * h],
        [a - way * (off + 0.1 * half), b + 0.62 * h],
        [a - way * (off * 0.7 + 0.03 * half), c - 2 * k],
      ].map(([x, y]) => `${n(x)} ${n(y)}`);
    const [p0, p1, p2, p3] = line(0, 0.12 * half);
    const [q0, q1, q2, q3] = line(0.17 * half, 0.1 * half);
    const toe = n(a + way * 0.05 * half);
    return `<path d="M${p0}C${p1} ${p2} ${p3}L${toe} ${n(c)}H${n(a - way * 0.13 * half)}L${q3}C${q2} ${q1} ${q0}Z" fill="${color}"/>`;
  };
  const low = foot + 5 * k;
  const legs =
    leg(-1, 0.55, foot - 6 * k, wood("#4c2415", foot, 1, 0.6)) +
    leg(1, 0.55, foot - 6 * k, wood("#4c2415", foot, 1, 0.6)) +
    `<path d="M${n(x - 0.8 * half)} ${n(low - 7 * k)}H${n(x + 0.8 * half)}" stroke="${wood("#6e3420", low)}" stroke-width="${n(0.016 * metre)}"/>` +
    leg(-1, 0.86, low, wood("#8f4a2c", low - 20 * k, -1)) +
    leg(1, 0.86, low, wood("#7a3c24", low - 20 * k, 1));
  const apron = `<path d="M${n(x - 0.93 * half)} ${n(y + 2 * k)}H${n(x + 0.93 * half)}V${n(y + 12 * k)}Q${n(x + 0.72 * half)} ${n(y + 20 * k)} ${n(x + 0.6 * half)} ${n(y + 13 * k)}Q${n(x + 0.3 * half)} ${n(y + 11 * k)} ${n(x)} ${n(y + 17 * k)}Q${n(x - 0.3 * half)} ${n(y + 11 * k)} ${n(x - 0.6 * half)} ${n(y + 13 * k)}Q${n(x - 0.72 * half)} ${n(y + 20 * k)} ${n(x - 0.93 * half)} ${n(y + 12 * k)}Z" fill="${wood("#7a3c24", y)}"/>`;
  const board =
    `<path d="M${n(x - half)} ${n(y)}V${n(y + 5 * k)}A${n(half)} ${n(flat)} 0 0 0 ${n(x + half)} ${n(y + 5 * k)}V${n(y)}Z" fill="${wood("#8f4a2c", y, 0, 1.1)}"/>` +
    `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(half)}" ry="${n(flat)}" fill="${wood("#b8673c", y, 0, 1.3)}"/>`;

  // A dish of pale green glaze on a low foot.
  const rim = y - 0.045 * metre;
  const reach = (dish / 2) * metre;
  const glaze = tone("#a9c9b8", rim, 0, 1.15);
  const plate =
    `<ellipse cx="${n(x + 3)}" cy="${n(y + 0.5)}" rx="${n(0.7 * reach)}" ry="${n(3 * k)}" fill="#1d1016" fill-opacity=".35"/>` +
    `<path d="M${n(x - reach)} ${n(rim)}Q${n(x - 0.7 * reach)} ${n(y - 2 * k)} ${n(x - 0.42 * reach)} ${n(y - 1 * k)}V${n(y + 1.5 * k)}H${n(x + 0.42 * reach)}V${n(y - 1 * k)}Q${n(x + 0.7 * reach)} ${n(y - 2 * k)} ${n(x + reach)} ${n(rim)}Z" fill="${glaze}"/>` +
    `<ellipse cx="${n(x)}" cy="${n(rim)}" rx="${n(reach)}" ry="${n(4 * k)}" fill="${tone("#d3e6d8", rim, -1, 1.1)}"/>`;
  return (
    shade + legs + apron + board + plate + drawCakes(evening, x, rim, metre)
  );
}

/** White, pink and green, on pine needles as they were steamed. */
function drawCakes(evening: Evening, x: number, y: number, metre: number) {
  const { k, seed } = evening;
  const tone = toneOf(evening);
  const { wide, tall } = SIZE.cake;
  const [half, high] = [(wide / 2) * metre, tall * metre];
  const colors = ["#fff8ea", "#ff9fb0", "#a5b588"];
  /** They look up, so they get more of the light than a wall does. */
  const bright = (color: string, y: number, by: number) =>
    mix(
      paint(evening, color, y, { lit: lightOn(evening, 0) * by, open: 1.1 }),
      mix(color, WARM, 0.22),
      0.92 * litAt(evening, y),
    );
  const needles = Array.from({ length: 26 }, (_, i) => {
    const way = i % 2 ? 1 : -1;
    const from = x + way * (0.05 + 0.1 * hash(i, 1, 71)) * metre;
    const to = x + way * (0.15 + 0.075 * hash(i, 2, 71)) * metre;
    return `M${n(from)} ${n(y - 1)}L${n(to)} ${n(y + (4 - 11 * hash(i, 3, 71)) * k)}`;
  });
  const cake = (at: number, foot: number, i: number) => {
    const color = colors[(i + (hash(i, 5, seed + 9) < 0.25 ? 1 : 0)) % 3];
    const turn = Math.round((hash(i, 6, 72) - 0.5) * 22);
    // Half a moon with pointed ends. Its round edge is pressed thin.
    const moon = (share: number, low: number) =>
      `M${n(-half * share)} ${n(-low * high)}C${n(-0.78 * half * share)} ${n(-(low + 1.3 * share) * high)} ${n(0.78 * half * share)} ${n(-(low + 1.3 * share) * high)} ${n(half * share)} ${n(-low * high)}Q0 ${n((0.36 * share - low) * high)} ${n(-half * share)} ${n(-low * high)}Z`;
    return (
      `<g transform="translate(${n(at)} ${n(foot)})rotate(${turn})"><path d="${moon(1, 0)}" fill="${tone(mix(color, "#7d4a48", 0.4), foot, 1, 0.9)}"/>` +
      `<path d="${moon(0.93, 0.07)}" fill="${bright(color, foot, 1.25)}"/>` +
      `<path d="M${n(-0.66 * half)} ${n(-0.34 * high)}Q0 ${n(-1.12 * high)} ${n(0.66 * half)} ${n(-0.34 * high)}" fill="none" stroke="${tone(mix(color, "#7a4a4a", 0.34), foot, 0, 1)}" stroke-width="1.3" stroke-linecap="round"/></g>`
    );
  };
  // Those farther up are farther back, so the lowest row comes last.
  const rows = [5, 4, 4, 3, 2];
  const heap = rows
    .map((count, row) =>
      Array.from({ length: count }, (_, i) => {
        const aside = (i - (count - 1) / 2) * 1.72 * half;
        const off = (hash(i, row, 73) - 0.5) * 0.5 * half;
        return cake(x + aside + off, y + 1 - row * 0.72 * high, row * 7 + i);
      }).join(""),
    )
    .reverse();
  return `<path d="${needles.join("")}" stroke="${tone("#3f6b35", y, -1)}" stroke-width="1.7" stroke-linecap="round"/>${heap.join("")}`;
}
