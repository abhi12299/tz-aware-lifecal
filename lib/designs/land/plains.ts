import { ease } from "../noise";
import { clamp } from "../svg";
import { hash, noise2, type Rgb } from "./canvas";
import { curve } from "./country";
import { growthOf, isWooded } from "./growth";
import { blend } from "./light";
import { nearEdge } from "./town";
import { drawOak, drawWood } from "./trees";
import { type View, veilFor } from "./view";

const SNOW: Rgb = [236, 242, 250];
const WHEAT: Rgb = [150, 164, 86];
const GREEN: Rgb = [104, 134, 70];
const STUBBLE: Rgb = [240, 212, 142];
const EARTH: Rgb = [160, 128, 94];
/** A pond gives back the sky. */
const POND: Rgb = [206, 220, 232];

/** A place in the fields that is kept clear for what stands there. */
export interface Clearing {
  from: number;
  to: number;
  /** Draws it, once all that is behind it is there. */
  draw: () => void;
}

/** Whether a tree there would hide it. */
const isClear = (clearing: Clearing | null, x: number) =>
  clearing && x > clearing.from - 16 && x < clearing.to + 16;

/**
 * Strips of crops that open out like a fan toward us, so that flat land has a
 * near and a far without any lines running to a point. Where nobody can farm it
 * is grass instead, in drifts, with ponds on frozen ground.
 */
function drawFields(view: View) {
  const { canvas, lamp, look, horizon, k } = view;
  const { width, rows, scale } = canvas;
  const { seed, white, isMirrored } = look;
  const { sky, direct } = lamp;
  const veil = veilFor(view, 0.5, 6);
  // Flat ground takes a low Sun only on the tops of the crops.
  const lit = 0.16 + 0.84 * lamp.up;
  const first = Math.floor(canvas.row(horizon - 1 * k));
  const swap = hash(seed, 1, 40) < 0.5;
  const growth = growthOf(look);
  const isGrass = !isWooded(look.cover);
  const isWet = look.cover === "tundra";
  const furrows = isGrass ? 0 : 0.2;
  const crops: [end: number, color: Rgb][] = isGrass
    ? [[Number.POSITIVE_INFINITY, growth.grass]]
    : [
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
      let pond = 0;
      if (isGrass) {
        const drift = noise2(x / (70 + down * 5), line * 0.42, seed + 44);
        const dry = ease(0.42, 0.66, drift);
        const tuft = 0.5 * ease(0.5, 0.8, noise2(x / size, line * 1.6, seed));
        r1 += (growth.dry[0] - r1) * dry;
        g1 += (growth.dry[1] - g1) * dry;
        b1 += (growth.dry[2] - b1) * dry;
        r1 += (growth.tint[0] - r1) * tuft;
        g1 += (growth.tint[1] - g1) * tuft;
        b1 += (growth.tint[2] - b1) * tuft;
        if (isWet) {
          const pool = noise2(x / (46 + down * 4), line * 0.6, seed + 45);
          pond = ease(0.67, 0.69, pool);
          r1 += (POND[0] - r1) * pond;
          g1 += (POND[1] - g1) * pond;
          b1 += (POND[2] - b1) * pond;
        }
      }
      const lines = noise2(fan * 900, x / 260, seed + 42) - 0.5;
      const patch = noise2(x / size, line, seed + 43) - 0.5;
      const tone =
        1 + (lines * furrows + patch * 0.22) * (1 - 0.5 * far) * (1 - pond);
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

/**
 * A river that winds toward us out of the forest. It gives back the low sky,
 * and the trees on its banks darken it along the edges.
 */
function drawRiver(view: View) {
  const { canvas, look, horizon, k, lamp } = view;
  const { seed, isMirrored } = look;
  const { width, scale, rows } = canvas;
  const veil = veilFor(view, 0.3, 40);
  const swing = 2 * Math.PI * hash(seed, 6, 50);
  const [near, far] = [64, 5];
  const first = Math.max(0, Math.ceil(canvas.row(horizon + far * k)));
  for (let y = first; y < rows; y++) {
    const down = (canvas.y(y) - horizon) / k;
    if (down > near) break;
    // Bends look shorter and closer together the farther off they are.
    const bend = Math.sin(Math.log(down) * 3.4 + swing);
    const middle = (isMirrored ? 420 : 580) + (30 + down * 3.1) * bend;
    const half = 3 + 0.052 * down ** 1.75 + 6 * ease(far, 14, down);
    const from = Math.max(0, Math.floor((middle - half) * scale));
    const to = Math.min(width, Math.ceil((middle + half) * scale));
    for (let px = from; px < to; px++) {
      const x = px / scale;
      const bank = half - Math.abs(x - middle);
      const cover = clamp(bank * scale, 0, 1) * ease(far, far + 3, down);
      const wave = noise2(x / (9 + down), down * 0.9, seed + 51) - 0.5;
      const shade = 0.62 * (1 - ease(0, 5 + half * 0.35, bank)) - wave * 0.12;
      canvas.dot(
        px,
        y,
        (POND[0] * (1 - shade) + 34 * shade) *
          (lamp.sky[0] + lamp.direct[0] * 0.3),
        (POND[1] * (1 - shade) + 52 * shade) *
          (lamp.sky[1] + lamp.direct[1] * 0.3),
        (POND[2] * (1 - shade) + 40 * shade) *
          (lamp.sky[2] + lamp.direct[2] * 0.3),
        cover,
        veil[y] * 0.7,
      );
    }
  }
}

/** Forest without an end, seen across the tops of its trees, and its river. */
function drawCanopy(view: View, clearing: Clearing | null) {
  const { seed, trees, isMirrored } = view.look;
  const isFir = trees === "fir";
  const wood = (foot: number, size: number, away: number, count: number) =>
    drawWood(view, veilFor(view, away, foot + 16), {
      // The land beneath rolls a little, and the tree tops follow it.
      foot: (x) => foot + size * 0.5 * Math.sin(x / (50 + 4 * size) + foot),
      size: isFir ? size * 1.1 : size,
      count: isFir ? Math.round(count * 1.4) : count,
      seed: seed + foot,
      kind: trees,
      isDense: true,
    });
  wood(1, 3.4, 0.95, 300);
  wood(4, 4.4, 0.8, 260);
  wood(9, 6, 0.62, 210);
  wood(16, 8.5, 0.46, 160);
  clearing?.draw();
  wood(27, 12, 0.32, 120);
  wood(43, 16, 0.2, 90);
  drawRiver(view);
  const edge = nearEdge(isMirrored);
  drawWood(view, veilFor(view, 0.05, 130), {
    foot: (x) => edge(x) + 12,
    size: isFir ? 32 : 27,
    count: isFir ? 120 : 48,
    seed: seed + 80,
    kind: trees,
    isDense: true,
  });
}

/** Grass to the horizon, with as many trees as the rain allows. */
function drawGrassland(view: View, clearing: Clearing | null) {
  const { look } = view;
  const { seed, cover, isMirrored } = look;
  const side = (x: number) => (isMirrored ? 1000 - x : x);
  drawFields(view);
  if (cover === "tundra") return clearing?.draw();
  const isSavanna = cover === "savanna";
  const thin = isSavanna ? 0.45 : 0.86;
  const row = (away: number, foot: number, size: number, count: number) =>
    drawWood(view, veilFor(view, away, foot + 6), {
      foot: (x) => foot + 2 * Math.sin(x / 60 + foot),
      size,
      count,
      seed: seed + foot,
      gap: (x) => (foot > 10 && isClear(clearing, x) ? 1 : thin),
    });
  row(0.85, 3, 7, 110);
  row(0.6, 8, 9, 60);
  clearing?.draw();
  row(0.35, 20, 13, isSavanna ? 26 : 12);
  // Where winters are hard nothing tall stands alone on the open steppe.
  if (look.trees === "fir") return;
  const oak = (
    x: number,
    foot: number,
    tall: number,
    away: number,
    i: number,
  ) =>
    drawOak(
      view,
      veilFor(view, away, foot + 33),
      side(x),
      foot,
      tall * 0.95,
      tall * (0.92 + 0.16 * hash(seed, 9, i)),
      seed + 4 + i,
    );
  if (isSavanna && !clearing) oak(705, 17, 56, 0.32, 2);
  oak(305, 27, isSavanna ? 112 : 84, 0.2, 1);
}

/** Fields under a wide sky, one spreading tree, and a hedge close to us. */
export function drawPlains(view: View, clearing: Clearing | null) {
  const { look } = view;
  const { seed, isMirrored } = look;
  if (look.cover === "forest") return drawCanopy(view, clearing);
  if (!isWooded(look.cover)) return drawGrassland(view, clearing);
  const side = (x: number) => (isMirrored ? 1000 - x : x);
  drawFields(view);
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
  clearing?.draw();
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
