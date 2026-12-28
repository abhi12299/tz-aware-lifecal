import { hash, type Rgb, type Veil } from "./canvas";
import { under } from "./light";
import { bush, stroke } from "./trees";
import type { View } from "./view";

/** The pale green of birches in June. */
const LEAF: Rgb = [168, 196, 84];
const BARK: Rgb = [240, 236, 226];
const MARK: Rgb = [58, 52, 50];

/** Each part of its crown: across and up as shares of its height, and half as wide. */
const BACK = [
  [-0.13, 0.36, 0.13],
  [0.14, 0.4, 0.13],
  [0, 0.5, 0.17],
];
const FRONT = [
  [-0.09, 0.6, 0.14],
  [0.1, 0.63, 0.13],
  [0, 0.76, 0.13],
  [0.01, 0.9, 0.085],
];

/**
 * A birch: a thin white stem with dark marks, and a light crown that is taller
 * than wide. `foot` and `tall` are in units of the picture.
 */
export function drawBirch(
  view: Pick<View, "canvas" | "lamp" | "look">,
  veil: Veil,
  {
    x,
    foot,
    tall,
    seed,
  }: { x: number; foot: number; tall: number; seed: number },
) {
  const { canvas, lamp } = view;
  const lean = (hash(seed, 1, 61) - 0.5) * 0.06 * tall;
  const wide = 0.036 * tall;
  const at = (up: number) => [x + lean * up, foot - up * tall] as const;
  const crown = (parts: number[][], salt: number) =>
    parts.forEach(([dx, up, half], i) => {
      const tint = 0.88 + 0.24 * hash(i, salt, seed);
      const leaf = LEAF.map((v) => v * tint) as Rgb;
      const [cx, cy] = at(up);
      const r = half * tall;
      const own = seed + salt * 9 + i * 3;
      bush(view, veil, cx + dx * tall, cy + 0.55 * r, r, leaf, own);
    });
  crown(BACK, 2);
  // The white stem comes through between the leaves.
  const thick = (up: number) => wide * (1.1 - 0.9 * up);
  const [[x0, y0], [x1, y1]] = [at(0), at(0.62)];
  const bark = under(BARK, lamp, 0.3 + 0.35 * Math.abs(lamp.right), 0.95);
  stroke(canvas, [x0, y0, x1, y1], [thick(0), thick(0.62)], bark, veil);
  const off = (lamp.right > 0 ? -0.3 : 0.3) * wide;
  const shade = under(BARK, lamp, 0.05, 0.55);
  stroke(canvas, [x0 + off, y0, x1, y1], [0.4 * wide, 0.2 * wide], shade, veil);
  const dark = under(MARK, lamp, 0.1, 0.6);
  for (let i = 0; i < 8; i++) {
    const [mx, my] = at(0.03 + 0.5 * hash(i, 3, seed));
    const half = wide * (0.2 + 0.25 * hash(i, 4, seed));
    const from = mx + (hash(i, 5, seed) - 0.5) * wide * 0.5;
    const down = 0.012 * tall;
    canvas.box(from - half, my, from + half, my + down, dark, veil, 0.8);
  }
  crown(FRONT, 6);
}
