import { hash } from "../land/canvas";
import { n } from "../svg";
import type { Shine, Tone } from "./thali";

/**
 * A cover of clear glass that keeps the rain off a plate, 26 cm wide. It is
 * drawn in millimetres, with the middle of its foot at 0. Three of them are one
 * dot of the phone, so nothing here is smaller than five.
 */
const WIDE = 130;
/** How flat the ring of its foot is, as we see it on the wall. */
const DEEP = 8;
const TALL = 158;

const BODY = `M${-WIDE} 0V-74C${-WIDE} -126 -80 ${-TALL} 0 ${-TALL}S${WIDE} -126 ${WIDE} -74V0`;

/** Half its width at a height, from 0 at the foot to `TALL`. */
const halfAt = (up: number) =>
  up < 74 ? WIDE : WIDE * Math.sqrt(1 - ((up - 74) / (TALL - 74)) ** 2.4);

/** The far side of its foot, which is behind the plate. */
export const glassBehind = (tone: Tone): string =>
  `<path d="M${-WIDE} 0A${WIDE} ${DEEP} 0 0 1 ${WIDE} 0" fill="none" stroke="${tone("#eef4f8", 1)}" stroke-opacity=".5" stroke-width="5"/>`;

/** What is before the plate: the glass, its knob, and the rain on it. */
export function glassBefore(
  uid: string,
  tone: Tone,
  { left, right }: Pick<Shine, "left" | "right">,
  seed: number,
): string {
  const pale = tone("#f6fafc", 1);
  const stop = (at: number, share: number) =>
    `<stop offset="${at}" stop-color="${pale}" stop-opacity="${share}"/>`;
  const side = left > right ? 1 : -1;
  // Glass is clear where we look straight through it, and bright at its sides.
  const defs = `<linearGradient id="${uid}glass">${stop(0, 0.6)}${stop(0.035, 0.26)}${stop(0.13, 0.08)}${stop(0.3, 0.03)}${stop(0.7, 0.03)}${stop(0.87, 0.08)}${stop(0.965, 0.26)}${stop(1, 0.6)}</linearGradient>`;
  // Rain on it, but not where it would hide the rakhis.
  const drops = Array.from({ length: 22 }, (_, i) => {
    const [a, b, c] = [1, 2, 3].map((j) => hash(i, j, seed + 860));
    const up = 20 + (TALL - 26) * Math.sqrt(b);
    const x = halfAt(up) * 0.93 * Math.sin((2 * a - 1) * 1.5);
    return { x, y: -up, r: 2.6 + 2 * c };
  })
    .filter(({ x, y }) => Math.abs(x) > 104 || y < -96)
    .map(
      ({ x, y, r }) =>
        `M${n(x - r)} ${n(y)}a${n(r)} ${n(1.25 * r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(1.25 * r)} 0 1 0 ${n(-2 * r)} 0Z`,
    )
    .join("");
  return (
    defs +
    `<path d="${BODY}A${WIDE} ${DEEP} 0 0 1 ${-WIDE} 0Z" fill="url(#${uid}glass)"/>` +
    `<g fill="none" stroke="${pale}" stroke-linecap="round"><path d="${BODY}" stroke-opacity=".5" stroke-width="3.500"/><path d="M${-WIDE} 0A${WIDE} ${DEEP} 0 0 0 ${WIDE} 0" stroke-opacity=".7" stroke-width="5"/><path d="M${-108 * side} -62C${-110 * side} -104 ${-84 * side} -130 ${-50 * side} -141" stroke-opacity=".6" stroke-width="8"/></g>` +
    `<path d="${drops}" fill="${pale}" fill-opacity=".75"/>` +
    `<circle cy="${-TALL - 11}" r="11" fill="${pale}" fill-opacity=".6"/>`
  );
}
