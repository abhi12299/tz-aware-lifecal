import { clamp } from "../svg";
import { type Canvas, hash, noise2, type Rgb, type Veil } from "./canvas";
import { under } from "./light";
import type { Ground, Relief } from "./relief";
import type { View } from "./view";

export const LEAF: Rgb = [84, 104, 52];
export const NEEDLE: Rgb = [58, 80, 58];
const BARK: Rgb = [96, 80, 66];
const SNOW: Rgb = [238, 243, 250];

/** Leaves as light and dark around 0, in eight kinds of crown. */
const TEXTURE = 112;
const REACH = 1.22;
let textures: Float32Array[] | null = null;
const leaves = (seed: number): Float32Array => {
  textures ??= Array.from({ length: 8 }, (_, kind) =>
    Float32Array.from({ length: TEXTURE * TEXTURE }, (_, i) => {
      const u = ((i % TEXTURE) / TEXTURE) * 2 * REACH;
      const v = (Math.floor(i / TEXTURE) / TEXTURE) * 2 * REACH;
      return noise2(u * 7.2, v * 7.2, 40 + kind) - 0.5;
    }),
  );
  return textures[seed & 7];
};

interface Crown {
  x: number;
  y: number;
  r: number;
  bare: Rgb;
  seed: number;
}

/** One mass of leaves, lit from the side that the light is on. */
function crown(
  { canvas, lamp, look }: Pick<View, "canvas" | "lamp" | "look">,
  veil: Veil | number,
  { x, y, r, bare, seed }: Crown,
) {
  const { scale } = canvas;
  const [cx, cy] = [x * scale, canvas.row(y)];
  const [rx, ry] = [r * scale, r * 0.88 * scale];
  const side = clamp(lamp.right * 1.2, -1, 1);
  const texture = leaves(seed);
  const step = TEXTURE / (2 * REACH);
  const lastY = Math.min(canvas.rows, cy + ry * REACH);
  const lastX = Math.min(canvas.width, cx + rx * REACH);
  const { sky, direct } = lamp;
  const [r0, g0, b0] = bare;
  const rise = 0.35 + 0.5 * lamp.up;
  for (let py = Math.max(0, Math.floor(cy - ry * REACH)); py < lastY; py++) {
    const v = (py + 0.5 - cy) / ry;
    const row = clamp(((v + REACH) * step) | 0, 0, TEXTURE - 1) * TEXTURE;
    const air = typeof veil === "number" ? veil : veil[py];
    for (let px = Math.max(0, Math.floor(cx - rx * REACH)); px < lastX; px++) {
      const u = (px + 0.5 - cx) / rx;
      const away = Math.sqrt(u * u + v * v);
      if (away > 1.21) continue;
      const leaf =
        texture[row + clamp(((u + REACH) * step) | 0, 0, TEXTURE - 1)];
      const cover = clamp((1 + leaf * 0.42 - away) * rx * 0.8, 0, 1);
      if (cover === 0) continue;
      const lit = clamp((u * side - v * rise) * 0.72 + leaf * 0.9 + 0.04, 0, 1);
      const open = 0.6 - 0.3 * v + 0.3 * leaf;
      const white = look.white * clamp(0.3 - v * 1.1 + leaf, 0, 0.85);
      canvas.dot(
        px,
        py,
        (r0 + (SNOW[0] - r0) * white) * (sky[0] * open + direct[0] * lit),
        (g0 + (SNOW[1] - g0) * white) * (sky[1] * open + direct[1] * lit),
        (b0 + (SNOW[2] - b0) * white) * (sky[2] * open + direct[2] * lit),
        cover,
        air,
      );
    }
  }
}

/** A broad tree without its trunk, for trees that stand among others. */
export function bush(
  view: Pick<View, "canvas" | "lamp" | "look">,
  veil: Veil | number,
  x: number,
  foot: number,
  r: number,
  bare: Rgb,
  seed: number,
) {
  const y = foot - r * 0.55;
  const lean = (hash(seed, 4, 1) - 0.5) * 0.4;
  crown(view, veil, {
    x: x - r * 0.52,
    y: y + r * 0.24,
    r: r * 0.6,
    bare,
    seed,
  });
  crown(view, veil, {
    x: x + r * 0.55,
    y: y + r * 0.2,
    r: r * 0.58,
    bare,
    seed: seed + 1,
  });
  crown(view, veil, {
    x: x + r * lean,
    y: y - r * 0.16,
    r: r * 0.72,
    bare,
    seed: seed + 2,
  });
}

/** A fir: rows of drooping branches, narrow at the top. */
export function fir(
  view: Pick<View, "canvas" | "lamp" | "look">,
  veil: Veil | number,
  x: number,
  foot: number,
  tall: number,
  bare: Rgb,
  seed: number,
) {
  const { canvas, lamp, look } = view;
  const { scale } = canvas;
  const [cx, y0, y1] = [x * scale, canvas.row(foot - tall), canvas.row(foot)];
  const wide = tall * scale * (0.17 + 0.06 * hash(seed, 1, 2));
  const rows = 5 + Math.floor(hash(seed, 2, 2) * 3);
  const { sky, direct } = lamp;
  const [r0, g0, b0] = bare;
  const side = clamp(lamp.right * 1.2, -1, 1);
  for (
    let py = Math.max(0, Math.floor(y0));
    py < Math.min(canvas.rows, y1);
    py++
  ) {
    const t = clamp((py + 0.5 - y0) / (y1 - y0), 0, 1);
    const at = t * rows + 0.15;
    const air = typeof veil === "number" ? veil : veil[py];
    const branch = at - Math.floor(at);
    const half = wide * (0.05 + 0.95 * t) * (0.5 + 0.5 * branch);
    for (let px = Math.floor(cx - half - 1); px <= cx + half + 1; px++) {
      if (px < 0 || px >= canvas.width) continue;
      const u = (px + 0.5 - cx) / Math.max(1, half);
      const leaf = hash(px, py >> 1, seed) - 0.5;
      const cover = clamp(
        half * (1 + leaf * 0.5) - Math.abs(px + 0.5 - cx) + 0.5,
        0,
        1,
      );
      if (cover === 0) continue;
      const lit = clamp(u * side * 0.6 + 0.12 + leaf * 0.35, 0, 1);
      const open = 0.62 - 0.22 * branch + 0.2 * leaf;
      const white =
        look.white * clamp(0.75 - branch * 1.1 + leaf * 0.5, 0, 0.9);
      canvas.dot(
        px,
        py,
        (r0 + (SNOW[0] - r0) * white) * (sky[0] * open + direct[0] * lit),
        (g0 + (SNOW[1] - g0) * white) * (sky[1] * open + direct[1] * lit),
        (b0 + (SNOW[2] - b0) * white) * (sky[2] * open + direct[2] * lit),
        cover,
        air,
      );
    }
  }
}

export type Kind = "broad" | "fir";

export interface Wood {
  /** Where the trees stand, in units below the horizon. */
  foot: (x: number) => number;
  size: number;
  count: number;
  seed: number;
  kind?: Kind;
  color?: Rgb;
  /** The part of the screen they fill. */
  from?: number;
  to?: number;
  /** How many are missing at a place, from 0 to 1. */
  gap?: (x: number) => number;
  /** Fills in all the land below them. */
  isDense?: boolean;
}

/** Only a tree big enough to be told from the others is worth a note. */
function noteFir(
  { spots, k }: View,
  x: number,
  foot: number,
  tall: number,
  air: number,
) {
  if (tall < 20 * k) return;
  const top = foot - tall;
  const wide = tall * 0.4;
  spots?.trees.push({ kind: "fir", x, foot, top, wide, trunk: [], air });
}

/** A row of trees at one distance, no two the same. */
export function drawWood(view: View, veil: Veil, wood: Wood) {
  const { canvas, horizon, k, lamp } = view;
  const {
    foot,
    size,
    count,
    seed,
    kind = "broad",
    from = -30,
    to = 1030,
  } = wood;
  const color = wood.color ?? (kind === "fir" ? NEEDLE : LEAF);
  if (wood.isDense) {
    const [r, g, b] = under(color, lamp, 0.04, 0.4);
    for (let x = 0; x < canvas.width; x++) {
      const at = x / canvas.scale;
      if (at < from || at > to) continue;
      const top = canvas.row(horizon + (foot(at) - size * 0.3) * k);
      for (let y = Math.max(0, Math.floor(top)); y < canvas.rows; y++)
        canvas.dot(x, y, r, g, b, clamp(y + 1 - top, 0, 1), veil[y]);
    }
  }
  for (let i = 0; i < count; i++) {
    const x = from + ((i + hash(i, 1, seed)) / count) * (to - from);
    if (wood.gap && hash(i, 7, seed) < wood.gap(x)) continue;
    const big = (kind === "fir" ? 0.42 : 0.6) + 0.8 * hash(i, 2, seed) ** 1.7;
    const tint = 0.85 + 0.3 * hash(i, 3, seed);
    const bare: Rgb = [
      color[0] * tint,
      color[1] * tint,
      color[2] * (1.85 - tint),
    ];
    const y = horizon + foot(x) * k;
    if (kind === "fir") {
      const [stem, tall] = [y + size * 0.2 * k, size * 1.7 * big * k];
      fir(view, veil, x, stem, tall, bare, seed + i * 13);
      noteFir(view, x, stem, tall, veil[Math.max(0, canvas.row(y) | 0)] ?? 0);
    } else bush(view, veil, x, y, size * big * k, bare, seed + i * 13);
  }
}

/** A line with a width at each end, in units of the drawing. */
export function stroke(
  canvas: Canvas,
  [x0, y0, x1, y1]: [number, number, number, number],
  [wide0, wide1]: [number, number],
  [r, g, b]: Rgb,
  veil: Veil,
) {
  const { scale } = canvas;
  const [ax, ay, bx, by] = [
    x0 * scale,
    canvas.row(y0),
    x1 * scale,
    canvas.row(y1),
  ];
  const [half0, half1] = [(wide0 * scale) / 2, (wide1 * scale) / 2];
  const room = Math.max(half0, half1) + 1;
  const [dx, dy] = [bx - ax, by - ay];
  const long = dx * dx + dy * dy || 1;
  for (
    let y = Math.max(0, Math.floor(Math.min(ay, by) - room));
    y < Math.min(canvas.rows, Math.max(ay, by) + room);
    y++
  )
    for (
      let x = Math.max(0, Math.floor(Math.min(ax, bx) - room));
      x < Math.min(canvas.width, Math.max(ax, bx) + room);
      x++
    ) {
      const t = clamp(((x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy) / long, 0, 1);
      const off = Math.hypot(x + 0.5 - ax - dx * t, y + 0.5 - ay - dy * t);
      const cover = clamp(half0 + (half1 - half0) * t - off + 0.5, 0, 1);
      if (cover > 0)
        canvas.dot(x, y, r, g, b, Math.min(cover, half0 * 2 + 0.3), veil[y]);
    }
}

/**
 * Darkens the ground where something stands on it, and a longer way on the side
 * that a low light does not reach.
 */
function castShadow(
  { canvas, lamp, horizon, k }: View,
  veil: Veil,
  {
    x,
    foot,
    wide,
    tall,
  }: { x: number; foot: number; wide: number; tall: number },
) {
  const { scale } = canvas;
  const [cx, cy] = [x * scale, canvas.row(horizon + foot * k)];
  const low = Math.min(2.2, Math.abs(lamp.right) / Math.max(0.16, lamp.up));
  const strong = Math.min(1, (lamp.direct[0] + lamp.direct[1]) * 0.9);
  const away = lamp.right > 0 ? -1 : 1;
  const long = Math.max(1, tall * low * k * scale);
  const [rx, ry] = [wide * scale, wide * 0.2 * scale];
  const reach = Math.max(rx, long);
  for (
    let y = Math.max(0, Math.floor(cy - ry * 2));
    y < Math.min(canvas.rows, cy + ry * 2);
    y++
  ) {
    const v = (y + 0.5 - cy) / ry;
    for (
      let px = Math.max(0, Math.floor(cx - reach));
      px < Math.min(canvas.width, cx + reach);
      px++
    ) {
      const u = (px + 0.5 - cx) / rx;
      const contact = Math.max(0, 1 - u * u - v * v) * 0.5;
      const along = ((px + 0.5 - cx) * away) / long;
      const thin = 0.45 + 0.75 * along;
      const cast =
        along > 0 && along < 1
          ? strong * 0.34 * (1 - along) * Math.max(0, 1 - (v / thin) ** 2)
          : 0;
      canvas.dim(px, y, (1 - (1 - contact) * (1 - cast)) * (1 - veil[y]));
    }
  }
}

/** One tree that stands alone, with daylight under its branches. */
export function drawOak(
  view: View,
  veil: Veil,
  x: number,
  foot: number,
  tall: number,
  wide: number,
  seed: number,
) {
  const { canvas, lamp, horizon, k } = view;
  const y = horizon + foot * k;
  const wood = under(BARK, lamp, 0.12, 0.5);
  const high = tall * k;
  view.spots?.trees.push({
    kind: "oak",
    x,
    foot: y,
    top: y - high,
    wide,
    trunk: [],
    air: veil[Math.max(0, canvas.row(y - high / 2) | 0)],
  });
  castShadow(view, veil, { x, foot, wide: wide * 0.2, tall });
  stroke(
    canvas,
    [x, y - 3 * k, x + 1, y - high * 0.5],
    [7.5 * k, 4.5 * k],
    wood,
    veil,
  );
  // Its roots spread where it goes into the ground.
  for (const way of [-1, 1])
    stroke(
      canvas,
      [x + way * 1.4, y - 5 * k, x + way * 7, y + 0.4 * k],
      [5 * k, 0.8 * k],
      wood,
      veil,
    );
  for (const [dx, up] of [
    [-0.32, 0.62],
    [0.3, 0.66],
    [-0.1, 0.78],
    [0.14, 0.8],
  ])
    stroke(
      canvas,
      [x, y - high * 0.26, x + wide * dx, y - high * up],
      [3.6 * k, 1.4 * k],
      wood,
      veil,
    );
  // Its leaves gather in flat shelves, wide in the middle.
  const clumps = [
    [-0.36, 0.56, 0.17],
    [0.35, 0.58, 0.18],
    [-0.18, 0.66, 0.2],
    [0.16, 0.68, 0.21],
    [-0.42, 0.68, 0.13],
    [0.43, 0.7, 0.12],
    [-0.26, 0.8, 0.17],
    [0.24, 0.82, 0.17],
    [0, 0.76, 0.22],
    [-0.04, 0.92, 0.16],
  ];
  clumps.forEach(([dx, up, r], i) => {
    const tint = 0.88 + 0.24 * hash(i, 3, seed);
    crown(view, veil, {
      x: x + dx * wide,
      y: y - up * high,
      r: r * wide * 0.92,
      bare: [LEAF[0] * tint, LEAF[1] * tint, LEAF[2]],
      seed: seed + i * 5,
    });
  });
}

/** A palm that leans, with torn leaves hanging from their ribs. */
export function drawPalm(
  view: View,
  veil: Veil,
  x: number,
  foot: number,
  tall: number,
  lean: number,
  seed: number,
) {
  const { canvas, lamp, horizon, k } = view;
  const y = horizon + foot * k;
  const high = tall * k;
  const wood = under(
    BARK,
    lamp,
    0.3 * Math.max(0.2, Math.abs(lamp.right)),
    0.6,
  );
  castShadow(view, veil, { x, foot, wide: tall * 0.17, tall });
  let [px, py] = [x, y - 2 * k];
  for (const way of [-1, 1])
    stroke(
      canvas,
      [x + way, y - 4 * k, x + way * tall * 0.055, y + 0.6 * k],
      [tall * 0.04 * k, 0.8 * k],
      wood,
      veil,
    );
  const parts = 9;
  const trunk: [number, number][] = [];
  for (let i = 1; i <= parts; i++) {
    const t = i / parts;
    const [qx, qy] = [x + lean * t ** 1.7, y - high * t];
    const wide = (tall * 0.05 + 1.4) * (1.25 - 0.55 * t) * k;
    stroke(canvas, [px, py, qx, qy], [wide, wide * 0.94], wood, veil);
    [px, py] = [qx, qy];
    trunk.push([px, py]);
  }
  view.spots?.trees.push({
    kind: "palm",
    x,
    foot: y,
    top: py,
    wide: high,
    trunk,
    air: veil[Math.max(0, canvas.row(y) | 0)] ?? 0,
  });
  const leaves = 11;
  for (let i = 0; i < leaves; i++) {
    const spread = (i / (leaves - 1)) * 2 - 1;
    const angle = spread * 1.75 + (hash(i, 1, seed) - 0.5) * 0.3;
    const long = high * (0.4 + 0.16 * hash(i, 2, seed));
    const droop = long * (0.42 + 0.35 * Math.abs(spread));
    const isLit = Math.sin(angle) * lamp.right > 0;
    const green = under([80, 104, 54], lamp, isLit ? 0.55 : 0.08, 0.62);
    const at = (t: number): [number, number] => [
      px + Math.sin(angle) * long * t,
      py - Math.cos(angle) * long * t * (1 - 0.45 * t) + droop * t * t,
    ];
    let [x0, y0] = at(0);
    for (let step = 1; step <= 15; step++) {
      const t = step / 15;
      const [x1, y1] = at(t);
      stroke(canvas, [x0, y0, x1, y1], [1.5 * k, 1.1 * k], green, veil);
      const blade =
        long * 0.3 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.12)) ** 0.7;
      const torn = 0.7 + 0.5 * hash(i, step, seed + 3);
      for (const way of [-1, 1])
        stroke(
          canvas,
          [
            x1,
            y1,
            x1 + way * blade * 0.34 * torn + Math.sin(angle) * blade * 0.35,
            y1 + blade * 0.72 * torn,
          ],
          [1.7 * k, 0.4 * k],
          green,
          veil,
        );
      [x0, y0] = [x1, y1];
    }
  }
}

/**
 * Trees on the slopes of a piece of land, the farthest first. `seenAt` tells
 * how far off each dot is, so none is drawn that stands behind a hill.
 */
export function plantSlopes(
  view: View,
  ground: Ground,
  { seenAt, zoom }: Relief,
) {
  const { trees, eye, wide, near, height, haze } = ground;
  if (!trees) return;
  const { canvas, horizon, look } = view;
  const { width, rows, scale } = canvas;
  const level = canvas.row(horizon);
  const color = trees.kind === "fir" ? NEEDLE : LEAF;
  const { size } = trees;
  // Rows that look about half a tree apart on ground that slopes toward us.
  for (let z = trees.until, row = 0; z > near; row++) {
    const tall = (size / z) * zoom;
    const apart = size * 0.62;
    const half = (510 / wide) * z;
    for (let i = Math.floor(-half / apart); i * apart < half; i++) {
      const pick = hash(i, row, look.seed + 95);
      const x = (i + pick) * apart;
      if (trees.grow(x, z, 0) === 0) continue;
      const h = height(x, z, size * 0.4);
      if (hash(i, row, look.seed + 96) > trees.grow(x, z, h)) continue;
      const across = 500 + (x / z) * wide;
      const y = level + ((eye - h) / z) * zoom * scale;
      const [px, py] = [Math.round(across * scale), Math.round(y + 1)];
      // Lower down they are lost in the shade behind the words.
      if (px < 0 || px >= width || py < 1 || py >= rows - 30 * scale) continue;
      const there = seenAt[py * width + px];
      if (there === 0 || there < z * 0.94) continue;
      // Whole stands differ a little, or a wood would be one dark field.
      const stand = noise2(x * 1.9, z * 1.9, look.seed + 99) - 0.5;
      const tint = 0.84 + 0.36 * hash(i, row, look.seed + 97) + 0.5 * stand;
      const bare: Rgb = [
        color[0] * tint,
        color[1] * tint,
        color[2] * (1.8 - tint),
      ];
      const foot = (y + canvas.top) / scale;
      const big = tall * (0.75 + 0.5 * hash(i, row, look.seed + 98));
      const veil = haze(z, h);
      if (trees.kind === "fir") {
        fir(view, veil, across, foot + big * 0.1, big, bare, i * 31 + row);
        noteFir(view, across, foot + big * 0.1, big, veil);
      } else
        crown(view, veil, {
          x: across,
          y: foot - big * 0.25,
          r: big * 0.46,
          bare,
          seed: i * 5 + row,
        });
    }
    z *= 1 - trees.gap;
  }
}
