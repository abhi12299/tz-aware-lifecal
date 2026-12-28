import { hash } from "../land/canvas";
import { ease } from "../noise";
import { n } from "../svg";
import { type Evening, light } from "./lights";

/** The fire that every quarter lights on the evening before Holi. */
export function drawBonfire(evening: Evening): string {
  const { spots, k, strength, hour, isRaining, uid, haze, seed } = evening;
  if (!spots.square || isRaining) return "";
  // It burns down before midnight, and glows for a while after.
  const flames = hour < 12 ? 0 : 1 - ease(22.5, 24, hour);
  const embers = hour < 12 ? 1 - ease(0.5, 3, hour) : 1;
  if (embers < 0.05) return "";
  const { x: middle, foot, tall } = spots.square;
  const x = middle - 34 * (middle < 500 ? -1 : 1);
  const size = (tall / 38) * (0.55 + 0.45 * flames);
  const y = foot - 0.18 * tall;
  const glow = `<ellipse cx="${n(x)}" cy="${n(y - 4 * size)}" rx="${n(46 * size)}" ry="${n(34 * size)}" fill="url(#${uid}glow)" fill-opacity="${n(strength * embers * (0.6 + 0.25 * haze))}"/>`;
  const coals = `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(5.6 * size)}" ry="${n(1.5 * k)}" fill="#ff7a35" fill-opacity="${n(0.85 * strength * embers)}"/>`;
  if (flames < 0.05) return glow + coals;
  const tongue = (dx: number, wide: number, high: number, fill: string) =>
    `<path d="M${n(x + dx - wide)} ${n(y)}C${n(x + dx - wide * 1.2)} ${n(y - high * 0.45)} ${n(x + dx - wide * 0.1)} ${n(y - high * 0.55)} ${n(x + dx + wide * 0.15)} ${n(y - high)}C${n(x + dx + wide * 0.5)} ${n(y - high * 0.6)} ${n(x + dx + wide * 1.25)} ${n(y - high * 0.4)} ${n(x + dx + wide)} ${n(y)}Z" fill="${fill}" fill-opacity="${n(strength * flames * 0.95)}"/>`;
  const high = 15 * size;
  const sparks = [0, 1, 2].map((i) =>
    light(
      evening,
      {
        x: x + (hash(i, 8, seed) - 0.4) * 13 * size,
        y: y - high * (1.25 + 0.42 * i),
      },
      { color: "#ffb35a", wide: 0.55, glow: 0, dim: flames * (0.8 - 0.2 * i) },
    ),
  );
  return [
    glow,
    coals,
    tongue(-2.6 * size, 2.8 * size, high * 0.68, "#ff8a3c"),
    tongue(2.4 * size, 2.7 * size, high * 0.78, "#ff8a3c"),
    tongue(0, 3.4 * size, high, "#ff9f48"),
    tongue(0.2 * size, 1.8 * size, high * 0.62, "#ffe0a0"),
    ...sparks,
  ].join("");
}
