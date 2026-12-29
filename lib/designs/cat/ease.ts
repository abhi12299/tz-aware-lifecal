import { clamp } from "../svg";

/** Eases from 0 to 1 as `value` goes from `from` to `to`, up or down. */
export function smooth(from: number, to: number, value: number): number {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
}
