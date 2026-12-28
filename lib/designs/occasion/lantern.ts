import { mix, n } from "../svg";
import type { Evening } from "./lights";
import { lightOn, paint } from "./paint";
import type { Point } from "./room";

/** How a lantern looks. All sizes are in metres. */
export interface LanternKind {
  /** Makes the names of its colours differ from those of another kind. */
  id: string;
  wide: number;
  tall: number;
  /** How wide it is at its caps, from 0 for a ball to 1 for a drum. */
  full: number;
  /** The cord above it, and the tassel below it. */
  cord: number;
  tassel: number;
  /** Silk or paper by day, and lit from inside: at its heart and at its edge. */
  skin: string;
  heart: string;
  glow: string;
  edge: string;
  /** Caps and fringe, and the tassel. */
  trim: string;
  thread: string;
}

/** What the lanterns of one kind share. */
export function lanternDefs(evening: Evening, kind: LanternKind): string {
  const { uid, strength, horizon } = evening;
  const { id, skin, heart, glow, edge } = kind;
  const tone = (way: number, by: number, lit: string) =>
    mix(
      paint(evening, skin, horizon - 40, {
        lit: lightOn(evening, way) * by,
        open: 0.98,
      }),
      lit,
      strength,
    );
  const stops = (all: [at: number, color: string, opacity?: number][]) =>
    all
      .map(
        ([at, color, opacity = 1]) =>
          `<stop offset="${at}" stop-color="${color}"${opacity < 1 ? ` stop-opacity="${n(opacity)}"` : ""}/>`,
      )
      .join("");
  const { right } = evening.spots.lamp;
  const day = 1 - strength;
  // By day one side is bright. After dark the light inside takes over.
  const side = `<linearGradient id="${uid}${id}side">${stops([
    [0, tone(-1, 0.7, edge)],
    [right < 0 ? 0.28 : 0.4, tone(right < 0 ? -1 : 0, 1.35, edge)],
    [right < 0 ? 0.6 : 0.72, tone(right < 0 ? 0 : 1, 1.35, edge)],
    [1, tone(1, 0.7, edge)],
  ])}</linearGradient>`;
  const round = `<linearGradient id="${uid}${id}round" x2="0" y2="1">${stops([
    [0, "#ffffff", 0.16 * day],
    [0.35, "#ffffff", 0],
    [0.55, "#2a0610", 0],
    [1, "#2a0610", 0.38 * day],
  ])}</linearGradient>`;
  const inside = `<radialGradient id="${uid}${id}lit" cy=".56">${stops([
    [0, heart],
    [0.24, mix(heart, glow, 0.55)],
    [0.55, glow],
    [1, edge],
  ])}</radialGradient>`;
  return side + round + inside;
}

/** One lantern on its cord. `metre` is how many units one has where it hangs. */
export function drawLantern(
  evening: Evening,
  { x, y }: Point,
  metre: number,
  kind: LanternKind,
  /** How far the wind moves its tassel to the side, in metres. */
  sway = 0,
): string {
  const { uid, strength } = evening;
  const { id, skin, trim, thread, edge } = kind;
  const [rx, ry] = [(kind.wide / 2) * metre, (kind.tall / 2) * metre];
  const cap = 0.045 * metre;
  const neck = 0.42 * rx;
  const top = y + kind.cord * metre;
  const high = top + 0.8 * cap;
  const middle = high + ry;
  const low = middle + ry;
  const warm = (color: string, by: number) =>
    mix(paint(evening, color, middle), mix(color, "#5a1410", by), strength);

  /** Its outline, or a pair of the wires that run down it. */
  const bow = (share: number, isWire = false) => {
    const [out, start] = [rx * share, rx * share * kind.full];
    const pull = (4 * out - start) / 3;
    const half = (way: number, from: number, to: number) =>
      `C${n(x + way * pull)} ${n(from)} ${n(x + way * pull)} ${n(to)} ${n(x + way * start)} ${n(to)}`;
    const top = `M${n(x - start)} ${n(high)}`;
    return isWire
      ? `${top}${half(-1, high, low)}M${n(x + start)} ${n(high)}${half(1, high, low)}`
      : `${top}${half(-1, high, low)}H${n(x + start)}${half(1, low, high)}Z`;
  };
  const body = bow(1);
  // Seen from the front, the wires of a ball stand closer toward its sides.
  const wires = [0.27, 0.52, 0.74, 0.9]
    .map((share) => bow(share, true))
    .join("");
  const wire = mix(mix(skin, "#3a0509", 0.5), edge, 0.55 * strength);
  const skinned =
    `<path d="${body}" fill="url(#${uid}${id}side)"/>` +
    `<path d="${body}" fill="url(#${uid}${id}round)"/>` +
    (strength > 0
      ? `<path d="${body}" fill="url(#${uid}${id}lit)" fill-opacity="${n(strength)}"/>`
      : "") +
    `<path d="${wires}M${n(x)} ${n(high)}V${n(low)}" fill="none" stroke="${wire}" stroke-width="${n(0.009 * metre)}" stroke-opacity="${n(0.5)}"/>`;

  const gold = warm(trim, 0.12);
  const dim = mix(gold, "#4a2408", 0.42);
  const lid = (at: number, way: number) =>
    `<path d="M${n(x - neck * 1.12)} ${n(at)}h${n(neck * 2.24)}l${n(-way * 0.18 * neck)} ${n(-cap)}h${n(-neck * 2.24 + way * 0.36 * neck)}Z" fill="${gold}"/>`;
  const caps =
    lid(top + cap, 1) +
    `<path d="M${n(x - neck * 1.02)} ${n(low - 0.1 * cap)}h${n(neck * 2.04)}v${n(1.05 * cap)}h${n(-neck * 2.04)}Z" fill="${gold}"/>` +
    `<path d="M${n(x - neck * 1.02)} ${n(low + 0.72 * cap)}h${n(neck * 2.04)}M${n(x - neck * 1.1)} ${n(top + cap)}h${n(neck * 2.2)}" stroke="${dim}" stroke-width="${n(0.012 * metre)}"/>`;

  // The tassel hangs from a knot, and the wind takes its end to one side.
  const from = low + 0.95 * cap;
  const end = from + kind.tassel * metre;
  const knot = from + 0.24 * (end - from);
  const aside = sway * metre;
  const red = warm(thread, 0.1);
  const threads = [-1, -0.5, 0, 0.5, 1].map(
    (t) =>
      `M${n(x + 0.08 * aside + t * 0.014 * metre)} ${n(knot)}Q${n(x + 0.3 * aside + t * 0.04 * metre)} ${n((knot + end) / 2)} ${n(x + aside + t * 0.05 * metre)} ${n(end - Math.abs(t) * 0.02 * metre)}`,
  );
  const tassel =
    `<path d="M${n(x)} ${n(from)}L${n(x + 0.08 * aside)} ${n(knot)}" stroke="${gold}" stroke-width="${n(0.018 * metre)}"/>` +
    `<path d="${threads.join("")}" fill="none" stroke="${red}" stroke-width="${n(0.026 * metre)}" stroke-linecap="round"/>` +
    `<circle cx="${n(x + 0.06 * aside)}" cy="${n(knot - 0.01 * metre)}" r="${n(0.03 * metre)}" fill="${gold}"/>`;
  const cord = `<path d="M${n(x)} ${n(y)}V${n(top + 0.2 * cap)}" stroke="${warm("#6b2a1c", 0.5)}" stroke-width="${n(0.02 * metre)}"/>`;
  return cord + tassel + skinned + caps;
}
