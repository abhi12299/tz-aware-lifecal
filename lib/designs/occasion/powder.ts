import { hash, noise2 } from "../land/canvas";
import { LENS } from "../land/near";
import { ease } from "../noise";
import { pngLink } from "../png";
import { channels, clamp, mix, n } from "../svg";
import type { Evening } from "./lights";
import { paint } from "./paint";
import type { Point } from "./room";

/** The colours that are thrown and heaped up at Holi. */
export const POWDERS = {
  pink: "#e8267f",
  yellow: "#f7b512",
  green: "#23a455",
  blue: "#1b84d1",
  orange: "#f2641c",
  violet: "#8a45c4",
};
const { pink, yellow, green, blue, orange, violet } = POWDERS;
/** Neighbours in this order give a clean colour where they meet. */
const ROW = [yellow, orange, pink, violet, blue, green];

/** Some handfuls that went up together. */
interface Burst extends Point {
  /** Units of a metre there. */
  metre: number;
  /** In metres: how high it goes, how wide it opens, and how far it drifts. */
  high: number;
  wide: number;
  drift: number;
  color: string;
  /** How thick it is, about 1. */
  thick: number;
  /** 1 while people throw it, and 0 once the last of it has blown away. */
  fresh: number;
  salt: number;
}

/** A soft lump of powder on the way of a burst. */
interface Puff extends Point {
  rx: number;
  ry: number;
  thick: number;
}

/** We stand so many metres above the ground. */
const HIGH = 17;
/** One dot of the powder is so many units wide, for it has no hard edges. */
const DOT = 2.5;

/** People are out from about eight, and stop so many hours before sunset. */
const OUT = { from: 6, all: 8, stop: 3.5 };

/**
 * How much of the party there is, from 0 to 1: a little of it in the early
 * morning, all of it through the day, and the last is gone as the Sun goes down.
 * Holi is always near the equinox, when the height of the Sun alone tells how
 * long it is until sunset, or since sunrise.
 */
export function partyAt(
  altitude: number,
  latitude: number,
  hour: number,
): number {
  if (altitude <= 0) return 0;
  const [up, across] = [altitude, latitude].map((v) => (v * Math.PI) / 180);
  const sine = Math.min(1, Math.sin(up) / Math.cos(across));
  const left = (Math.asin(sine) * 12) / Math.PI;
  return hour < 12
    ? (0.25 + 0.75 * ease(OUT.from, OUT.all, hour)) * ease(0, 0.6, left)
    : clamp(left / OUT.stop, 0, 1);
}

/**
 * Powder in the air on the day of Holi. It is thrown up from lanes, fields,
 * sand and roofs, and from the terrace right behind our wall. It opens as it
 * rises, the wind takes it to one side, and one sees through it. With less of a
 * party there are fewer clouds, and those are smaller and thinner.
 */
export function drawPowder(evening: Evening, party: number): string {
  const { spots } = evening;
  if (!spots.isHome) return "";
  const wind = windOf(evening);
  const bursts = [
    ...onRoofs(evening),
    ...onGround(evening),
    ...behindWall(evening),
  ].flatMap((burst) => fading(burst, party, evening));
  const puffs = bursts.map((burst) => puffsOf(burst, wind));
  return (
    clipOf(evening) +
    `<g clip-path="url(#${evening.uid}air)">${field(evening, bursts, puffs, wind)}${grains(evening, bursts, puffs)}</g>`
  );
}

/** It blows away from the wall next to us, into the picture. */
const windOf = ({ spots: { near } }: Evening) => (near?.isFlipped ? 1 : -1);

/**
 * Other handfuls go up each hour. Those of the early morning are the first of
 * eight o'clock, and those of the evening the last of two o'clock.
 */
const turnOf = ({ hour, seed }: Evening) =>
  seed + 31 * clamp(Math.floor(hour), OUT.all, 14);

/** What there is of a burst: they come and go at different times, but slowly. */
function fading(burst: Burst, party: number, evening: Evening): Burst[] {
  if (party >= 1) return [burst];
  const last = 0.4 * hash(burst.salt, 6, turnOf(evening) + 864);
  const fresh = ease(last, last + 0.6, party);
  if (fresh < 0.04) return [];
  // In the morning it has not risen far, and later it hangs there and sinks.
  const isEarly = evening.hour < 12;
  const size = isEarly ? 0.4 + 0.6 * fresh : 0.75 + 0.25 * fresh;
  return [
    {
      ...burst,
      high: burst.high * size,
      wide: burst.wide * (isEarly ? size : 1),
      thick: burst.thick * fresh ** 0.8,
      fresh,
    },
  ];
}

/** From the ground, the nearest last. None behind our wall. */
function onGround(evening: Evening): Burst[] {
  const { spots, horizon, k } = evening;
  const { near, landmark, sites } = spots;
  const turn = turnOf(evening);
  const first = Math.floor(6 * hash(turn, 1, 861));
  return sites
    .flatMap(([x, down], i): Burst[] => {
      const [a, b, c, d] = [2, 3, 4, 5].map((j) => hash(i, j, turn + 862));
      const y = horizon + down * k;
      const metre = (down / HIGH) * k;
      // A few are large and the others small, or they would stand like a fence.
      const big = 0.5 + 0.85 * c ** 1.6;
      let high = 20 * big;
      const at = x + 60 * (b - 0.5);
      // Before a landmark it stays below its foot.
      if (landmark && at > landmark.from - 50 && at < landmark.to + 50)
        high = Math.min(high, (y - landmark.foot) / metre - 1);
      const one = {
        x: at,
        y,
        metre,
        high,
        wide: 15 * big,
        drift: 10 + 9 * a,
        color: ROW[(first + i) % ROW.length],
        thick: 0.6 + 0.45 * d,
        fresh: 1,
        salt: i,
      };
      if (d < 0.45) return [one];
      // Somebody next to them has another colour.
      const other = {
        ...one,
        x: at + (a < 0.5 ? -1 : 1) * 0.5 * one.wide * metre,
        high: high * 0.72,
        wide: one.wide * 0.8,
        color: ROW[(first + i + 1) % ROW.length],
        salt: 40 + i,
      };
      return [other, one];
    })
    .filter(({ x, high }) => {
      const at = near?.isFlipped ? 1000 - x : x;
      return high > 3 && !(near && at > near.near.from - 20);
    })
    .sort((a, b) => a.y - b.y);
}

/** From a few flat roofs, all along their edge. */
function onRoofs(evening: Evening): Burst[] {
  const { spots, k } = evening;
  const { houses, landmark, clear } = spots;
  const turn = turnOf(evening);
  const found: Burst[] = [];
  const roofs = houses
    .filter(
      ({ left, right, isFlat, air, top }) =>
        isFlat && air < 0.62 && right - left > 14 && top < clear,
    )
    .map((house, i) => ({ house, pick: hash(i, 7, turn + 863) }))
    .sort((a, b) => a.pick - b.pick);
  for (const { house, pick } of roofs) {
    if (found.length === 4) break;
    const x = (house.left + house.right) / 2;
    if (found.some((one) => Math.abs(one.x - x) < 110)) continue;
    if (landmark && x > landmark.from - 40 && x < landmark.to + 40) continue;
    // A floor is three metres high.
    const metre = clamp(house.floor / 3, 1.2 * k, 5 * k);
    found.push({
      x,
      y: house.top + 0.5 * metre,
      metre,
      high: 6 + 3 * pick,
      wide: Math.min(9, (house.right - house.left) / metre),
      drift: 9,
      color: ROW[(found.length * 2 + Math.floor(6 * pick)) % ROW.length],
      thick: 0.8,
      fresh: 1,
      salt: 20 + found.length,
    });
  }
  return found;
}

/** On the terrace behind our wall, nine metres off, there is a party as well. */
function behindWall(evening: Evening): Burst[] {
  const { spots, horizon, k } = evening;
  if (!spots.near) return [];
  const { near, isFlipped } = spots.near;
  const metre = (LENS / 9) * k;
  return [
    [812, 1.45, orange],
    [964, 1.5, violet],
    [896, 1.85, pink],
  ].map(([x, high, color], i) => ({
    x: isFlipped ? 1000 - Number(x) : Number(x),
    y: Math.max(near.foot, horizon + 80 * k) + 0.15 * metre,
    metre,
    high: Number(high),
    wide: 1.15,
    drift: 0.75,
    color: String(color),
    thick: 0.85,
    fresh: 1,
    salt: 30 + i,
  }));
}

/** The lumps along its way: up at first, and then along with the wind. */
function puffsOf(burst: Burst, wind: number): Puff[] {
  const { metre, high, wide, drift, thick, salt } = burst;
  const count = 22;
  const lumps = Array.from({ length: count }, (_, i): Puff => {
    const [a, b, c] = [1, 2, 3].map((j) => hash(i, j, 870 + salt * 7));
    const t = (i + 0.5) / count;
    const open = (0.1 + 0.9 * t ** 0.8) * wide;
    const r = (0.16 + 0.34 * t) * wide * (0.7 + 0.6 * c);
    return {
      x:
        burst.x +
        (wind * drift * t ** 1.7 + (a - 0.5) * open * (1 - 0.3 * t)) * metre,
      y: burst.y - (high * t ** 0.62 * (0.8 + 0.3 * b) - 0.1 * r) * metre,
      // Drawn out along the wind, and more so the longer it has been in it.
      rx: r * (1.05 + 0.75 * t) * metre,
      ry: r * (0.95 - 0.2 * t) * metre,
      thick: thick * (1 - 0.74 * t) * (0.7 + 0.6 * b),
    };
  });
  // What went up before is a thin haze by now, and farther along the wind.
  const haze = [0.9, 1.9].map(
    (t, i): Puff => ({
      x: burst.x + wind * drift * t * metre,
      y: burst.y - high * (0.66 + 0.1 * i) * metre,
      rx: wide * (1.3 + 0.5 * i) * metre,
      ry: wide * 0.5 * metre,
      thick: 0.2 - 0.07 * i,
    }),
  );
  return [...lumps, ...haze];
}

/**
 * All of the powder as one soft picture. Every dot adds up how much of each
 * colour is before it, so colours mix where two of them meet.
 */
function field(
  evening: Evening,
  bursts: Burst[],
  puffs: Puff[][],
  wind: number,
): string {
  const { horizon, k, haze, air } = evening;
  const turn = turnOf(evening) % 997;
  const top = horizon - 190 * k;
  const width = 1000 / DOT;
  const rows = Math.ceil((290 * k) / DOT);
  const sums = new Float32Array(width * rows * 4);
  bursts.forEach((burst, index) => {
    // Bright in the light of the hour, but always a strong colour.
    const lit = paint(evening, burst.color, 0, { lit: 0.62, open: 1.05 });
    const pale = 0.3 * haze + 0.3 * (1 - burst.fresh);
    const tone = channels(mix(mix(lit, burst.color, 0.5), air, pale));
    const size = burst.wide * burst.metre;
    const salt = turn + burst.salt * 3;
    const all = puffs[index];
    const side = (list: number[], most: number) => [
      Math.max(0, Math.floor(Math.min(...list))),
      Math.min(most, Math.ceil(Math.max(...list))),
    ];
    const [left, right] = side(
      all.flatMap(({ x, rx }) => [(x - rx) / DOT, (x + rx) / DOT]),
      width,
    );
    const [high, low] = side(
      all.flatMap(({ y, ry }) => [(y - ry - top) / DOT, (y + ry - top) / DOT]),
      rows,
    );
    if (right <= left || low <= high) return;
    const wide = right - left;
    const own = new Float32Array(wide * (low - high));
    for (const puff of all) addPuff(own, puff, { left, right, high, low, top });
    // Threads of powder, long in the direction of the wind.
    const [fx, fy] = [2.1 / size, 3.7 / size];
    for (let i = 0; i < own.length; i++) {
      if (own[i] < 0.01) continue;
      const [px, py] = [left + (i % wide), high + Math.floor(i / wide)];
      const at = top + (py + 0.5) * DOT;
      const p = ((px + 0.5) * DOT + wind * 0.5 * (at - burst.y)) * fx;
      const q = at * fy;
      const bend = noise2(p * 1.1, q * 0.6, salt) * 1.3;
      const thread =
        0.64 * noise2(p + bend, q + bend, salt + 1) +
        0.36 * noise2(p * 2.6 + bend, q * 2.4, salt + 2);
      const much = own[i] * (0.24 + 1.3 * ease(0.24, 0.8, thread));
      const to = (py * width + px) * 4;
      for (let c = 0; c < 3; c++) sums[to + c] += tone[c] * much;
      sums[to + 3] += much;
    }
  });
  const pixels = new Uint8ClampedArray(width * rows * 4);
  const keep = keepOut(evening);
  for (let i = 0; i < sums.length; i += 4) {
    const much = sums[i + 3];
    if (much < 0.012) {
      // The colour next to it, so that no other one shows at its edge.
      if (i > 0) for (let c = 0; c < 3; c++) pixels[i + c] = pixels[i + c - 4];
      continue;
    }
    // In steps that nobody can see, which pack much smaller.
    for (let c = 0; c < 3; c++)
      pixels[i + c] = Math.round(sums[i + c] / much / 6) * 6;
    const px = (i / 4) % width;
    const py = Math.floor(i / 4 / width);
    const free = keep((px + 0.5) * DOT, top + (py + 0.5) * DOT);
    pixels[i + 3] = Math.round(112 * (1 - Math.exp(-1.15 * much)) * free) * 2;
  }
  const link = pngLink(width, rows, pixels, true);
  return `<image y="${n(top)}" width="1000" height="${n(rows * DOT)}" preserveAspectRatio="none" href="${link}"/>`;
}

/** Adds one lump to the powder of its burst, thick in the middle. */
function addPuff(
  own: Float32Array,
  { x, y, rx, ry, thick }: Puff,
  box: Record<"left" | "right" | "high" | "low" | "top", number>,
) {
  const { left, right, high, low, top } = box;
  const lastY = Math.min(low - 1, Math.ceil((y + ry - top) / DOT));
  const lastX = Math.min(right - 1, Math.ceil((x + rx) / DOT));
  for (
    let py = Math.max(high, Math.floor((y - ry - top) / DOT));
    py <= lastY;
    py++
  ) {
    const v = (top + (py + 0.5) * DOT - y) / ry;
    for (
      let px = Math.max(left, Math.floor((x - rx) / DOT));
      px <= lastX;
      px++
    ) {
      const u = ((px + 0.5) * DOT - x) / rx;
      const off = u * u + v * v;
      if (off < 1)
        own[(py - high) * (right - left) + px - left] += thick * (1 - off) ** 2;
    }
  }
}

/** How much powder may be at a point: none before names, discs or a landmark. */
function keepOut({ taken, spots: { landmark, near } }: Evening) {
  const { discs, boxes } = taken;
  const words = near?.near.words;
  return (x: number, y: number): number => {
    let free = 1;
    for (const disc of discs) {
      const off = Math.hypot(x - disc.x, y - disc.y) - disc.radius;
      if (off < 40) free *= ease(6, 40, off);
    }
    for (const [left, top, right, bottom] of boxes) {
      const off = Math.max(left - x, x - right, top - y, y - bottom);
      if (off < 30) free *= ease(6, 30, off);
    }
    if (landmark && y < landmark.foot + 1.5 * DOT) {
      const off = Math.max(landmark.from - x, x - landmark.to);
      if (off < 26) free *= ease(3, 26, off);
    }
    // The words are in the middle, so they end as far off on both sides.
    if (words && y > words.top - 26 && Math.abs(x - 500) < words.right - 476)
      free *= ease(words.top - 6, words.top - 26, y);
    return free;
  };
}

/** Loose grains, most of them at the edges, as one path for each colour. */
function grains(evening: Evening, bursts: Burst[], puffs: Puff[][]): string {
  const keep = keepOut(evening);
  const turn = turnOf(evening);
  return bursts
    .map(({ metre, color, fresh, salt }, index) => {
      const isNear = metre > 40;
      const count = Math.round((isNear ? 90 : 34) * fresh);
      const dots = Array.from({ length: count }, (_, i) => {
        const [a, b, c] = [1, 2, 3].map((j) => hash(i, j, turn + salt * 11));
        const puff = puffs[index][Math.floor(a * 22)];
        const angle = 2 * Math.PI * b;
        const out = 0.45 + 0.6 * c;
        const p = {
          x: puff.x + Math.cos(angle) * puff.rx * out,
          y: puff.y + Math.sin(angle) * puff.ry * out,
        };
        return keep(p.x, p.y) > 0.9 ? `M${n(p.x)} ${n(p.y)}h0` : "";
      });
      const wide = isNear ? 1.9 : 1.15;
      const tone = mix(color, evening.air, 0.1 + 0.4 * evening.haze);
      return `<path d="${dots.join("")}" stroke="${tone}" stroke-width="${wide}" stroke-linecap="round" stroke-opacity=".7"/>`;
    })
    .join("");
}

/** All but the wall next to us, which stands before the powder. */
function clipOf({ spots: { near: spot }, horizon, uid }: Evening): string {
  const bottom = horizon / 0.665;
  if (!spot)
    return `<clipPath id="${uid}air"><path d="M0 0H1000V${n(bottom)}H0Z"/></clipPath>`;
  const { near, isFlipped } = spot;
  const side = (x: number) => n(isFlipped ? 1000 - x : x);
  const { from, foot, high } = near;
  const deep = "deep" in near ? Number(near.deep) : 0;
  return `<clipPath id="${uid}air"><path d="M${side(0)} 0H${side(1000)}V${n(foot - deep)}H${side(high.to + 7)}V${n(high.top)}H${side(from - 22)}V${n(bottom)}H${side(0)}Z"/></clipPath>`;
}
