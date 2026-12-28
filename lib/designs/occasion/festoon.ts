import { hash } from "../land/canvas";
import { behind, type Place } from "../land/places";
import { mix, n } from "../svg";
import { type Evening, light, stringColor } from "./lights";
import { lightOn, paint } from "./paint";
import type { Point } from "./room";
import { METRES } from "./sizes";

/** Plain paper in the colours that festoons are sold in. */
const PAPERS = ["#c8483a", "#e3a92f", "#2f8f86", "#e9dcc0", "#b8487e"];

interface Span {
  from: Point;
  to: Point;
  metre: number;
  roof: Place;
}

/** How far a string is along and down after a share of its way. */
function hang({ from, to }: Span, t: number): Point {
  const sag = METRES.sag * Math.hypot(to.x - from.x, to.y - from.y);
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t + sag * 4 * t * (1 - t),
  };
}

/** Poles at the corners of the roofs next to ours, and strings between them. */
function rig(evening: Evening, roofs: Place[]) {
  const { strength } = evening;
  const poles = roofs.flatMap((roof) => {
    const { from, to, foot, metre } = roof;
    const inset = 0.35 * metre;
    return [from + inset, to - inset].map((x) => ({
      roof,
      top: { x, y: foot - METRES.pole.tall * metre },
    }));
  });
  const wood = poles.map(({ roof, top: { x, y } }) => {
    const { foot, metre } = roof;
    const wide = Math.max(1, METRES.pole.wide * metre);
    // It reaches down the front of the parapet, with two straps around it.
    const end = foot + 0.75 * metre;
    const tone = (color: string, at: number, way: number) =>
      mix(
        paint(evening, roof, color, at, { lit: lightOn(evening, way) }),
        "#8b7a66",
        0.22 * strength,
      );
    const strap = (down: number) =>
      `<path d="M${n(x - wide * 1.1)} ${n(foot + down * metre)}h${n(wide * 2.2)}" stroke="${tone("#3b3a3c", foot, 0)}" stroke-width="${n(0.06 * metre)}"/>`;
    return `<path d="M${n(x + 0.09 * metre)} ${n(foot + 0.1 * metre)}V${n(end + 0.05 * metre)}" stroke="#0b1418" stroke-opacity=".28" stroke-width="${n(wide)}"/><path d="M${n(x)} ${n(y - 0.12 * metre)}V${n(foot)}" stroke="${tone("#a58a62", y + 14, 0)}" stroke-width="${n(wide)}" stroke-linecap="round"/><path d="M${n(x)} ${n(foot)}V${n(end)}" stroke="${tone("#a58a62", foot + 6, 0)}" stroke-width="${n(wide)}"/>${strap(0.2)}${strap(0.55)}`;
  });
  const spans = poles.slice(1).map(
    ({ roof, top }, i): Span => ({
      from: poles[i].top,
      to: top,
      metre: (roof.metre + poles[i].roof.metre) / 2,
      roof,
    }),
  );
  return { poles: wood.join(""), spans };
}

function string(evening: Evening, span: Span): string {
  const { from, to, metre, roof } = span;
  const middle = hang(span, 0.5);
  const low = 2 * middle.y - (from.y + to.y) / 2;
  const tone = mix(
    paint(evening, roof, "#4b4238", from.y),
    "#6f6a72",
    0.4 * evening.strength,
  );
  return `<path d="M${n(from.x)} ${n(from.y)}Q${n(middle.x)} ${n(low)} ${n(to.x)} ${n(to.y)}" fill="none" stroke="${tone}" stroke-width="${n(0.04 * metre)}"/>`;
}

/** Paper flags on strings from roof to roof, by day. */
export function drawFlags(evening: Evening, roofs: Place[]): string {
  const { seed } = evening;
  const { poles, spans } = rig(evening, roofs);
  const { wide, tall, gap } = METRES.flag;
  let next = 0;
  const flags = spans.map((span) => {
    const { from, to, metre, roof } = span;
    const count = Math.floor((to.x - from.x) / (gap * metre));
    return Array.from({ length: count }, (_, i) => {
      const { x, y } = hang(span, (i + 0.5) / count);
      const half = (wide / 2) * metre;
      const pick = hash(i, 5, seed + next);
      const color = PAPERS[next++ % PAPERS.length];
      // A light wind lifts them, and turns some of them from the light.
      const tip = x + half * (0.15 + 0.7 * pick);
      const lit = lightOn(evening, 0) * (0.75 + 0.5 * pick);
      const fill = paint(evening, roof, color, y, { lit });
      return `<path d="M${n(x - half)} ${n(y)}H${n(x + half)}L${n(tip)} ${n(y + tall * metre * (0.92 + 0.12 * pick))}Z" fill="${fill}"/>`;
    }).join("");
  });
  return (
    spans.map((span) => string(evening, span)).join("") + flags.join("") + poles
  );
}

/** Coloured bulbs on the same strings after dark, and the light they give. */
export function drawBulbs(evening: Evening, roofs: Place[]): string {
  const { seed, uid, strength } = evening;
  const { poles, spans } = rig(evening, roofs);
  const { wide, gap } = METRES.bulb;
  let next = 0;
  const bulbs = spans.map((span) => {
    const { from, to, metre } = span;
    const count = Math.floor((to.x - from.x) / (gap * metre));
    return Array.from({ length: count }, (_, i) => {
      const { x, y } = hang(span, (i + 0.5) / count);
      return light(
        evening,
        { x, y: y + 0.09 * metre },
        {
          color: stringColor(next++),
          wide: Math.max(0.95, wide * metre * 0.72),
          glow: 0.42 * metre,
          far: 0.04,
          dim: 0.88 + 0.12 * hash(i, 4, seed),
        },
      );
    }).join("");
  });
  // They light the roof under them, and the front of its parapet.
  const pools = roofs.map(({ from, to, foot, metre }) => {
    const [x, y] = [(from + to) / 2, foot + 0.1 * metre];
    const rx = (to - from) * 0.56;
    return `<clipPath id="${uid}roof${n(from)}"><path d="M${n(behind(from))} ${n(foot - 0.47 * metre)}H${n(behind(to))}L${n(to)} ${n(foot)}V${n(foot + 4 * metre)}H${n(from)}V${n(foot)}Z"/></clipPath><ellipse clip-path="url(#${uid}roof${n(from)})" cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(1.7 * metre)}" fill="url(#${uid}pool)" fill-opacity="${n(0.8 * strength)}"/>`;
  });
  return (
    pools.join("") +
    spans.map((span) => string(evening, span)).join("") +
    poles +
    bulbs.join("")
  );
}

/** Warm light where it falls on something. */
export const poolOf = ({ uid }: Evening) =>
  `<radialGradient id="${uid}pool"><stop offset="0" stop-color="#ffc583" stop-opacity=".5"/><stop offset=".5" stop-color="#ffb870" stop-opacity=".22"/><stop offset="1" stop-color="#ffb870" stop-opacity="0"/></radialGradient>`;
