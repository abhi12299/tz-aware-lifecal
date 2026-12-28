import { ease } from "../noise";
import { clamp } from "../svg";
import { hash, noise2, type Rgb } from "./canvas";
import { curve } from "./country";
import { blend } from "./light";
import { drawOak, drawWood } from "./trees";
import { type View, veilFor } from "./view";

const SNOW: Rgb = [236, 242, 250];
const WHEAT: Rgb = [150, 164, 86];
const GREEN: Rgb = [104, 134, 70];
const STUBBLE: Rgb = [240, 212, 142];
const EARTH: Rgb = [160, 128, 94];

/**
 * Strips of crops that open out like a fan toward us, so that flat land has a
 * near and a far without any lines running to a point.
 */
function drawFields(view: View, isMirrored: boolean) {
  const { canvas, lamp, look, horizon, k } = view;
  const { width, rows, scale } = canvas;
  const { seed, white } = look;
  const { sky, direct } = lamp;
  const veil = veilFor(view, 0.5, 6);
  // Flat ground takes a low Sun only on the tops of the crops.
  const lit = 0.16 + 0.84 * lamp.up;
  const first = Math.floor(canvas.row(horizon - 1 * k));
  const swap = hash(seed, 1, 40) < 0.5;
  const crops: [end: number, color: Rgb][] = [
    [0.024, swap ? GREEN : WHEAT],
    [0.05, swap ? WHEAT : GREEN],
    [0.062, blend(GREEN, EARTH, 0.5)],
    [0.098, STUBBLE],
    [0.17, swap ? WHEAT : GREEN],
    [Number.POSITIVE_INFINITY, swap ? EARTH : WHEAT],
  ];
  // How each column leans: the ground is not quite level, and the fan opens.
  const fold = new Float32Array(width);
  const open = new Float32Array(width);
  for (let px = 0; px < width; px++) {
    const x = isMirrored ? 1000 - px / scale : px / scale;
    fold[px] = 1.6 * (noise2(x / 190, 3.5, seed + 41) - 0.5) + 1.2;
    open[px] =
      x > 262
        ? (1 + 0.16 * ease(640, 690, x)) / (x - 250)
        : 1.35 / ((262 - x) * 0.8 + 12);
  }
  for (let y = Math.max(0, first); y < rows; y++) {
    const down = (canvas.y(y) - horizon) / k;
    const far = clamp(1 - down / 60, 0, 1);
    const air = clamp(
      1 - Math.exp(-(9 / (Math.max(0, down) + 5)) * (0.6 + 2.6 * look.haze)),
      0,
      1,
    );
    const haze = Math.max(air, look.haze * veil[y] * 0.9);
    const size = 30 + down * 2;
    const line = Math.log(down + 6) * 9;
    for (let px = 0; px < width; px++) {
      const cover = clamp((down + fold[px]) * scale * k + 0.5, 0, 1);
      if (cover === 0) continue;
      const x = isMirrored ? 1000 - px / scale : px / scale;
      const fan = (down + 1.2) * open[px];
      let next = 0;
      while (fan >= crops[next][0]) next++;
      const color = crops[next][1];
      let r1 = color[0];
      let g1 = color[1];
      let b1 = color[2];
      // A soft seam, a dot or so wide, between one crop and the next.
      const edge = ((crops[next][0] - fan) * scale) / open[px];
      if (edge < 1) {
        const other = crops[next + 1][1];
        r1 = other[0] + (r1 - other[0]) * edge;
        g1 = other[1] + (g1 - other[1]) * edge;
        b1 = other[2] + (b1 - other[2]) * edge;
      }
      const lines = noise2(fan * 900, x / 260, seed + 42) - 0.5;
      const patch = noise2(x / size, line, seed + 43) - 0.5;
      const tone = 1 + (lines * 0.2 + patch * 0.22) * (1 - 0.5 * far);
      const snow = white * clamp(0.86 + patch * 0.5, 0, 1);
      const shine = lit * (1 + patch * 0.8);
      canvas.dot(
        px,
        y,
        (r1 + (SNOW[0] - r1) * snow) *
          tone *
          (sky[0] * 0.92 + direct[0] * shine),
        (g1 + (SNOW[1] - g1) * snow) *
          tone *
          (sky[1] * 0.92 + direct[1] * shine),
        (b1 + (SNOW[2] - b1) * snow) *
          tone *
          (sky[2] * 0.92 + direct[2] * shine),
        cover,
        haze,
      );
    }
  }
}

/** Fields under a wide sky, one spreading tree, and a hedge close to us. */
export function drawPlains(view: View, isMirrored: boolean) {
  const { look } = view;
  const { seed } = look;
  const side = (x: number) => (isMirrored ? 1000 - x : x);
  drawFields(view, isMirrored);
  const belt = veilFor(view, 0.85, 8);
  const open = (x: number) => (side(x) > 530 && side(x) < 800 ? 1 : 0.12);
  drawWood(view, belt, {
    foot: () => 3,
    size: 8.5,
    count: 120,
    seed: seed + 1,
    gap: open,
  });
  drawWood(view, veilFor(view, 0.6, 14), {
    foot: (x) => 8 + 2 * Math.sin(x / 60),
    size: 10,
    count: 46,
    seed: seed + 2,
    gap: (x) => (side(x) < 250 ? 0.1 : side(x) > 860 ? 0.2 : 1),
  });
  const mid = veilFor(view, 0.3, 40);
  drawWood(view, mid, {
    foot: (x) => 22 + 0.03 * side(x),
    size: 13,
    count: 30,
    seed: seed + 3,
    gap: (x) => (side(x) < 235 ? 0.25 : 1),
  });
  drawOak(
    view,
    veilFor(view, 0.2, 60),
    side(305),
    27,
    92,
    112 * (0.92 + 0.16 * hash(seed, 9, 1)),
    seed + 4,
  );
  // The hedge comes in from one side and thins out toward the middle.
  const hedge = curve(
    [
      [600, 150],
      [660, 84],
      [760, 54],
      [890, 30],
      [1000, 20],
      [1100, 14],
    ],
    isMirrored,
  );
  drawWood(view, veilFor(view, 0.05, 130), {
    foot: hedge,
    size: 24,
    count: 24,
    seed: seed + 5,
    ...(isMirrored ? { from: -30, to: 420 } : { from: 580, to: 1030 }),
    isDense: true,
  });
}
