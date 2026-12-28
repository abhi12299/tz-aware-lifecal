import { hash } from "../land/canvas";
import { ease } from "../noise";
import { n } from "../svg";
import { type Evening, light } from "./lights";

const BLAZE = "#ff8f3d";
const CORE = "#ffe2a2";

/** One tongue of a fire, from its foot to its bent tip. */
function tongue(
  [x, y]: [x: number, y: number],
  wide: number,
  tall: number,
  bend: number,
): string {
  const at = (dx: number, up: number) => `${n(x + dx)} ${n(y - up)}`;
  return `M${at(-wide, 0)}C${at(-wide * 1.25, tall * 0.4)} ${at(bend * 0.2 - wide * 0.35, tall * 0.55)} ${at(bend, tall)}C${at(bend * 0.5 + wide * 0.3, tall * 0.62)} ${at(wide * 1.3, tall * 0.42)} ${at(wide, 0)}Z`;
}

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
  const { x: middle, foot, tall, isStreet } = spots.square;
  // Next to a street lamp it would look like a part of that.
  const x = [0, 26, -30, 52, -58, 78]
    .map((aside) => middle + aside)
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
    const bend = (i: number) => (hash(i, 7, seed) - 0.35) * 5 * size;
    const at = (dx: number): [number, number] => [x + dx * size, y];
    const outer = [
      tongue(at(-4.4), 1.9 * size, 8 * size, bend(1)),
      tongue(at(-1.7), 2.6 * size, 15 * size, bend(2)),
      tongue(at(1.5), 2.4 * size, 18.5 * size, bend(3)),
      tongue(at(4.3), 1.8 * size, 10 * size, bend(4)),
    ].join("");
    const inner = [
      tongue(at(-1.5), 1.4 * size, 8 * size, bend(2) / 2),
      tongue(at(1.3), 1.4 * size, 10.5 * size, bend(3) / 2),
    ].join("");
    const seen = strength * flames * (1 - 0.35 * haze);
    parts.push(
      `<path d="${outer}" fill="${isStreet ? `url(#${uid}blaze)` : BLAZE}" fill-opacity="${n(0.88 * seen)}"/><path d="${inner}" fill="${isStreet ? `url(#${uid}core)` : CORE}" fill-opacity="${n(0.92 * seen)}"/>`,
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
