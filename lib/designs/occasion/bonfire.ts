import { hash } from "../land/canvas";
import { beside } from "../land/spots";
import { ease } from "../noise";
import { n } from "../svg";
import { type Evening, light } from "./lights";

const BLAZE = "#ff8f3d";
const CORE = "#ffcf86";

/**
 * A fire as one shape, to the right and up from the middle of its foot: a tall
 * tongue with a short one on each side that parts from it halfway up.
 */
const OUTER = [
  [-6.2, 0],
  [-9, 3.6, -7.4, 6.6, -7.2, 10.2],
  [-5.9, 8.9, -5, 7.8, -4.3, 7],
  [-4.4, 11.4, -0.6, 13.4, 1.4, 20],
  [3.1, 16.4, 3.2, 12.8, 3.3, 9.6],
  [4.3, 10.6, 5, 11.8, 5.2, 13.6],
  [7.6, 9.6, 8.6, 4.2, 6.2, 0],
];
const INNER = [
  [-3.2, 0],
  [-4.9, 3.2, -2.4, 5.4, 0.5, 11],
  [1.6, 7.8, 4.8, 4, 3.2, 0],
];

/**
 * The fire of the evening before Holi. It needs open ground: a field, or a gap
 * between the trees of a street, where its foot is lost in the dark.
 */
export function drawBonfire(evening: Evening): string {
  const { spots, k, strength, hour, isRaining, uid, haze, seed } = evening;
  if (!spots.square || isRaining) return "";
  // It burns down before midnight, and glows for a while after.
  const flames = hour < 12 ? 0 : 1 - ease(22.5, 24, hour);
  const embers = hour < 12 ? 1 - ease(0.5, 3, hour) : 1;
  if (embers < 0.05) return "";
  const { foot, tall, isStreet } = spots.square;
  // In a street it burns far below the foot of a landmark.
  const aside = (x: number) => (isStreet ? x : beside(spots, x, 0.9 * tall));
  const middle = aside(spots.square.x);
  // Next to a street lamp it would look like a part of that.
  const x = [0, 26, -30, 52, -58, 78]
    .map((step) => aside(middle + step))
    .reduce((best, at) => (gapAt(at) > gapAt(best) + 12 ? at : best));
  function gapAt(at: number) {
    return Math.min(60, ...spots.lamps.map((lamp) => Math.abs(lamp.x - at)));
  }
  const size = (tall / 38) * (0.9 + 0.75 * flames);
  const y = foot - (isStreet ? 0.02 : 0.1) * tall;
  const shown = strength * embers;
  const parts = [
    // Its light on the ground and the leaves around it.
    `<ellipse cx="${n(x)}" cy="${n(y - 5 * size)}" rx="${n(54 * size)}" ry="${n(33 * size)}" fill="url(#${uid}glow)" fill-opacity="${n(shown * (0.55 + 0.3 * haze))}"/>`,
    isStreet
      ? ""
      : `<ellipse cx="${n(x)}" cy="${n(y + 0.6 * k)}" rx="${n(15 * size)}" ry="${n(2.2 * size)}" fill="${BLAZE}" fill-opacity="${n(0.32 * shown)}"/>`,
    isStreet && flames > 0.05
      ? ""
      : `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(6 * size)}" ry="${n(1.3 * size)}" fill="#ff6a2c" fill-opacity="${n(0.9 * shown)}"/>`,
  ];
  if (flames > 0.05) {
    const way = hash(1, 7, seed) < 0.5 ? -1 : 1;
    const shape = (points: number[][]) =>
      points
        .map(
          (numbers, i) =>
            (i === 0 ? "M" : "C") +
            numbers
              .map((value, j) =>
                n(j % 2 === 0 ? x + value * way * size : y - value * size),
              )
              .join(" "),
        )
        .join("");
    const seen = strength * flames * (1 - 0.35 * haze);
    parts.push(
      `<path d="${shape(OUTER)}Z" fill="${isStreet ? `url(#${uid}blaze)` : BLAZE}" fill-opacity="${n(0.88 * seen)}"/><path d="${shape(INNER)}Z" fill="${isStreet ? `url(#${uid}core)` : CORE}" fill-opacity="${n(0.78 * seen)}"/>`,
    );
    for (let i = 0; i < 12; i++) {
      const spark = {
        x: x + (hash(i, 8, seed) - 0.35) * (13 + 1.6 * i) * size,
        y: y - (16 + 2.6 * i) * size,
      };
      const dim = flames * (0.9 - 0.055 * i);
      parts.push(
        light(evening, spark, { color: "#ffb35a", wide: 0.6, glow: 2, dim }),
      );
    }
  }
  return parts.join("");
}

/** Flames that fade towards their foot. */
export const blazeOf = ({ uid }: Evening) =>
  [
    ["blaze", BLAZE],
    ["core", CORE],
  ]
    .map(
      ([id, color]) =>
        `<linearGradient id="${uid}${id}" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="${color}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient>`,
    )
    .join("");
