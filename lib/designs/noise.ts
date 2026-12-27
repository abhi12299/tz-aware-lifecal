import { clamp } from "./svg";

/** Eases from 0 to 1 as `value` goes from `from` to `to`. */
export function ease(from: number, to: number, value: number): number {
  const share = clamp((value - from) / (to - from), 0, 1);
  return smooth(share);
}

function random(x: number, y: number, z: number): number {
  let h =
    Math.imul(x, 374761393) ^
    Math.imul(y, 668265263) ^
    Math.imul(z, 1103515245);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/**
 * Smooth random values from 0 to 1 that fill space, one bump per unit. Written
 * out in full because it runs for every pixel, and lists and loops are slow.
 */
export function noise(x: number, y: number, z: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const k = Math.floor(z);
  const a = smooth(x - i);
  const b = smooth(y - j);
  const c = smooth(z - k);
  const p = random(i, j, k);
  const q = random(i, j + 1, k);
  const r = random(i, j, k + 1);
  const s = random(i, j + 1, k + 1);
  const pq = p + (random(i + 1, j, k) - p) * a;
  const qq = q + (random(i + 1, j + 1, k) - q) * a;
  const rq = r + (random(i + 1, j, k + 1) - r) * a;
  const sq = s + (random(i + 1, j + 1, k + 1) - s) * a;
  const near = pq + (qq - pq) * b;
  return near + (rq + (sq - rq) * b - near) * c;
}
