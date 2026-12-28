import { hash } from "../land/canvas";
import {
  facesOf,
  onTop,
  type Parapet,
  parapet,
  type Spot,
} from "../land/parapet";
import { channels, clamp, n } from "../svg";
import { diyaShapes, drawDiya } from "./diya";
import { glassBefore, glassBehind } from "./glass";
import { type Evening, glowOf } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import type { Festive } from "./scene";
import { drawThali, type Shine, THALI, type Tone } from "./thali";

/**
 * Sizes in metres. A larger plate would reach up to where a low Sun shines
 * through the trees. The lamp is smaller than those of Diwali, by this share.
 */
const SIZE = { plate: 0.214, marigold: 0.045, lamp: 0.72 };
/**
 * How far off things are on the wall, in metres, and where across it. The plate
 * is as far as it can be while its rakhis are still more than dots. On a short
 * screen all is smaller, so things stand nearer to us there.
 */
const PLACE = {
  plate: { away: 2.75, short: 2.3, across: 0.5 },
  marigold: { away: 2.5, short: 2.19, across: 0.86 },
  lamp: { away: 2.17, short: 1.97, across: 0.62 },
};

/** Raksha Bandhan: a plate with rakhis and sweets on the wall of our terrace. */
export const rakhi: Festive = {
  place: () => parapet,
  draw({ evening, isFalling, onNear }) {
    const wall = onNear(parapet, drawLight);
    // The shade behind the words would take the colour out of the threads.
    const { land } = onNear(parapet, (own, near) =>
      drawThings(own, near, isFalling),
    );
    return [
      { defs: glowOf(evening) + softOf(evening) + diyaShapes(evening) },
      wall,
      { over: land },
    ];
  },
};

/** A shadow with a soft edge, and the light of the lamp on the wall. */
const softOf = ({ uid }: Evening) =>
  `<radialGradient id="${uid}soft"><stop offset=".25" stop-color="#17131f" stop-opacity=".62"/><stop offset=".65" stop-color="#17131f" stop-opacity=".28"/><stop offset="1" stop-color="#17131f" stop-opacity="0"/></radialGradient><radialGradient id="${uid}warm"><stop offset="0" stop-color="#ffc070" stop-opacity=".9"/><stop offset=".45" stop-color="#ff9d48" stop-opacity=".42"/><stop offset="1" stop-color="#ff8a3a" stop-opacity="0"/></radialGradient>`;

/** The lamp burns from dusk until people go to bed. Then there is the full moon. */
const isLit = ({ strength, hour }: Evening) => strength > 0.08 && hour > 12;

const placeOn = (
  wall: Parapet,
  { away, short, across }: (typeof PLACE)["plate"],
): Spot => onTop(wall, wall.k < 0.9 ? short : away, across);

const greyOf = ([r, g, b]: number[]) => 0.3 * r + 0.59 * g + 0.11 * b;

const hex = (color: number[]) =>
  `#${color
    .map((v) =>
      Math.round(clamp(v, 0, 255))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

/** What the lamp adds to red, green and blue. */
const LAMPLIGHT = [0.64, 0.44, 0.25];

/**
 * Colours on the wall in the light of the hour, like all on the land, with a
 * fifth less colour than they have. The lamp only adds to that. `open` is the
 * share of the sky's light that a thing gets, and `own` how much of its own hue
 * it keeps when that light is grey or red.
 */
function toneFor(evening: Evening, open: number, own = 0): Tone {
  const { strength, horizon } = evening;
  const flame = isLit(evening) ? strength : 0;
  return (color, lit = lightOn(evening, 0)) => {
    const grey = greyOf(channels(color));
    const plain = channels(color).map((c) => c + 0.2 * (grey - c));
    const seen = channels(paint(evening, hex(plain), horizon, { lit, open }));
    const all = seen.map(
      (c, i) => c + plain[i] * LAMPLIGHT[i] * lit * open * flame,
    );
    const level = greyOf(all) / Math.max(1, grey);
    return hex(all.map((c, i) => c + own * (plain[i] * level - c)));
  };
}

/** How the light falls: from the Sun or Moon, and after dark from the lamp. */
function shineOn(evening: Evening): Shine {
  const { strength, spots } = evening;
  const flame = isLit(evening) ? strength : 0;
  const blend = (day: number, night: number) => day + (night - day) * flame;
  const [r, g, b] = spots.lamp.direct;
  return {
    left: blend(lightOn(evening, -1), 0.26),
    front: blend(lightOn(evening, 0), 0.62),
    right: blend(lightOn(evening, 1), 0.95),
    cast: blend(castOf(evening), -0.5),
    // Under clouds there is hardly a shadow.
    shade: blend(0.4 + 0.6 * clamp((r + g + b) / 1.5, 0, 1), 0.85),
  };
}

const outline = (corners: [x: number, y: number][]) =>
  `M${corners.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;

/** Warm light on the top of the wall and on its side, inside their edges. */
function drawLight(evening: Evening, wall: Parapet): string {
  const { uid, strength } = evening;
  if (!isLit(evening)) return "";
  const { x, y, metre } = placeOn(wall, PLACE.lamp);
  const { top, slab, side } = facesOf(wall);
  const pool = (
    id: string,
    corners: [x: number, y: number][],
    [down, rx, ry]: [down: number, rx: number, ry: number],
    share: number,
  ) =>
    `<clipPath id="${uid}${id}"><path d="${outline(corners)}"/></clipPath><ellipse clip-path="url(#${uid}${id})" cx="${n(x)}" cy="${n(y + down * metre)}" rx="${n(rx * metre)}" ry="${n(Math.min(ry * metre, wall.low - y - down * metre))}" fill="url(#${uid}warm)" fill-opacity="${n(share * strength)}"/>`;
  return (
    pool("top", top, [0, 0.42, 0.1], 1) +
    pool("edge", slab, [0.02, 0.44, 0.16], 0.7) +
    pool("side", side, [0.08, 0.46, 0.24], 0.42)
  );
}

/** The plate, a marigold and one lamp. */
function drawThings(evening: Evening, wall: Parapet, isWet: boolean): string {
  const { uid, seed } = evening;
  const tone = toneFor(evening, 0.92);
  const warm = toneFor(evening, 0.96, 0.6);
  const shine = shineOn(evening);
  const plate = placeOn(wall, PLACE.plate);
  const lamp = placeOn(wall, PLACE.lamp);
  const put = ({ x, y, metre }: Spot, unit: number, drawing: string) =>
    `<g transform="translate(${n(x)} ${n(y)}) scale(${(metre * unit).toFixed(4)})">${drawing}</g>`;
  const glass = (drawing: string) => (isWet ? put(plate, 0.001, drawing) : "");
  const kit = {
    ...{ uid, tone, warm, shine },
    bright: toneFor(evening, 1.1),
    isCovered: isWet,
  };
  return (
    glass(glassBehind(tone)) +
    put(plate, SIZE.plate / THALI, drawThali(kit)) +
    glass(glassBefore(uid, tone, shine, seed)) +
    put(
      placeOn(wall, PLACE.marigold),
      SIZE.marigold / 100,
      marigold(uid, warm, shine),
    ) +
    // In the rain it is only there while it burns, under a cover of clay.
    (isWet && !isLit(evening)
      ? ""
      : drawDiya(evening, {
          spot: { ...lamp, metre: SIZE.lamp * lamp.metre },
          isLit: isLit(evening),
          isCovered: isWet,
        }))
  );
}

/** A marigold from the side, 100 across, with its foot at 0. */
function marigold(
  uid: string,
  tone: Tone,
  { left, front, right, cast, shade }: Shine,
): string {
  const ring = (count: number, out: number, size: number, color: string) =>
    Array.from({ length: count }, (_, i) => {
      const a = ((i + 0.3 * hash(i, count, 5)) / count) * 2 * Math.PI;
      // The petals toward the light are the brighter ones.
      const lit = front + (Math.cos(a) * (right - left)) / 2;
      return `<circle cx="${n(out * Math.cos(a))}" cy="${n(0.74 * out * Math.sin(a) - 34)}" r="${size}" fill="${tone(color, clamp(lit, 0.1, 1))}"/>`;
    }).join("");
  return `<ellipse cx="${n(24 * cast)}" rx="60" ry="11" fill="url(#${uid}soft)" fill-opacity="${n(shade)}"/>${ring(8, 34, 17, "#c25c10")}${ring(6, 17, 16, "#e68a26")}<circle cy="-38" r="12" fill="${tone("#f3ab48", front)}"/>`;
}
