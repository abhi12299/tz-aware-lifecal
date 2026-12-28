import { ease } from "../noise";
import { pngLink } from "../png";
import { clamp, n } from "../svg";
import { drawBirch } from "./birch";
import { hash, noise2, type Rgb, type Veil } from "./canvas";
import { blend, under } from "./light";
import {
  fill,
  LENS,
  NEAR_AIR,
  type Near,
  type NearPlace,
  type Words,
} from "./near";
import { drawWood, stroke } from "./trees";
import { type View, veilFor } from "./view";

/**
 * A small lake below us, with woods on the far shore and a flat rock in it that
 * a fire can burn on, away from all trees. A house stands on the shore next to us.
 */
export interface Cove extends Near {
  /** The top of the rock: its middle, and the units of a metre there. */
  rock: { x: number; foot: number; metre: number; half: number };
  /** The wooden pier: its end over the water, and its metre. */
  pier: { x: number; y: number; metre: number };
  /** Either side of the door of the house, and its metre. */
  door: { left: number; right: number; foot: number; metre: number };
  /** Where the water begins on the far side, in units from the top. */
  far: number;
  /**
   * The water and the shore on our side as a picture, to lay over the shade of
   * the words, for they are lower than what else stands close to us.
   */
  front: string;
}

/** We stand so many metres above the water. */
const HIGH = 17;
/** All these are units below the horizon, which tells how far off it is. */
const FAR = 74;
const ROCK = { x: 842, down: 97, half: 6.2, tall: 0.9 };
const PIER = { from: 948, to: 893, down: 133 };
const HOUSE = { from: 946, back: 930, down: 127, tall: 2.7, ridge: 4.9 };

const SNOW: Rgb = [238, 243, 250];
const STONE: Rgb = [150, 140, 132];
const GRASS: Rgb = [128, 150, 72];
const LOG: Rgb = [150, 74, 48];
const WHITE: Rgb = [240, 236, 226];
const PLANK: Rgb = [176, 160, 138];

export const cove: NearPlace<Cove> = { busy: [730, 1000], draw: drawCove };

const metreAt = (down: number) => down / HIGH;

/** Where the shore on our side is, in units below the horizon. */
const shore = (x: number) =>
  164 -
  40 * ease(884, 968, x) -
  26 * ease(772, 704, x) -
  2 * Math.sin(x / 9) -
  1.5 * Math.sin(x / 23);

/** The bank toward the middle of the picture, as the far shore comes around. */
const bank = (x: number) => FAR + 50 * (1 - ease(688, 784, x)) ** 1.3;

/** How low the land begins at its end on that side, so that it runs out there. */
const tip = (x: number) => FAR + 1 + 58 * (1 - ease(672, 726, x));

function drawCove(view: View, words: Words | null): Cove {
  const { horizon, k, look } = view;
  const veil = veilFor(view, NEAR_AIR, 260);
  const y = (down: number) => horizon + down * k;
  paintBank(view, veil);
  // Woods on the far shore: firs behind, and birches before them.
  drawWood(view, veil, {
    foot: tip,
    size: 27,
    count: 36,
    seed: look.seed + 710,
    kind: "fir",
    from: 684,
    to: 1016,
  });
  for (const x of [728, 750, 780, 905, 938, 972]) {
    const seed = look.seed + x;
    drawBirch(view, veil, {
      x: x + 12 * hash(x, 1, look.seed),
      foot: y(FAR + 1.5),
      tall: (8 + 3 * hash(x, 2, look.seed)) * metreAt(FAR) * k,
      seed,
    });
  }
  paintWater(view, veil);
  for (const [kind, count, size] of [
    ["fir", 7, 27],
    ["broad", 9, 15],
  ] as const)
    drawWood(view, veil, {
      foot: (x) => bank(x) + (kind === "fir" ? 0 : 2),
      ...{ size, count, kind, from: 684, to: 782 },
      seed: look.seed + 730,
    });
  paintRock(view, veil);
  paintShore(view, veil);
  paintReeds(view, veil);
  paintPier(view, veil);
  const door = paintHouse(view, veil);
  drawBirch(view, veil, {
    x: 990,
    foot: y(142),
    tall: 9.5 * metreAt(142) * k,
    seed: look.seed + 777,
  });
  const metre = metreAt(ROCK.down) * k;
  return {
    from: 700,
    to: 1010,
    foot: y(ROCK.down),
    metre,
    down: HIGH,
    high: { from: 700, to: 1010, top: y(FAR) - 12 * metre },
    words,
    rock: {
      x: ROCK.x,
      foot: y(ROCK.down) - ROCK.tall * 0.8 * metre,
      metre,
      half: ROCK.half * metreAt(ROCK.down),
    },
    pier: { x: PIER.to, y: y(PIER.down), metre: metreAt(PIER.down) * k },
    door,
    far: y(FAR),
    front: frontOf(view),
  };
}

function frontOf({ canvas, horizon, k }: View): string {
  const { data, width, scale, top } = canvas;
  const from = Math.round(700 * scale);
  const first = Math.round(canvas.row(horizon + 88 * k));
  const last = Math.min(canvas.rows, Math.round(canvas.row(horizon + 180 * k)));
  const [wide, rows] = [width - from, last - first];
  const pixels = new Uint8ClampedArray(wide * rows * 4);
  for (let y = 0; y < rows; y++) {
    const down = (canvas.y(y + first) - horizon) / k;
    const shown = ease(88, 108, down) * ease(180, 150, down);
    for (let x = 0; x < wide; x++) {
      const i = ((y + first) * width + x + from) * 4;
      const cover = data[i + 3];
      if (cover < 0.01) continue;
      const at = (x + from) / scale;
      const side = ease(702, 752, at - 0.7 * Math.max(0, down - 106));
      const o = (y * wide + x) * 4;
      for (let c = 0; c < 3; c++) pixels[o + c] = data[i + c] / cover;
      pixels[o + 3] = 255 * Math.min(1, cover) * shown * side;
    }
  }
  const link = pngLink(wide, rows, pixels);
  return `<image x="${n(from / scale)}" y="${n((first + top) / scale)}" width="${n(wide / scale)}" height="${n(rows / scale)}" preserveAspectRatio="none" href="${link}"/>`;
}

/** Water that mirrors the sky, and close to the far shore the dark woods. */
function paintWater(view: View, veil: Veil) {
  const { canvas, horizon, k, look, lamp } = view;
  const { scale, air } = canvas;
  const first = canvas.row(horizon + FAR * k);
  // Seen from above, water has more of its own colour than of the sky.
  const own = under([62, 118, 160], lamp, 0.3 * lamp.up, 1.05);
  for (let py = Math.max(0, Math.floor(first)); py < canvas.rows; py++) {
    const down = (canvas.y(py) - horizon) / k;
    const off = (HIGH * LENS) / down;
    const seen = clamp(py + 1 - first, 0, 1);
    // What stands on the shore reaches down as far as it is tall.
    const wood = ease(FAR + 27, FAR + 4, down);
    for (let x = Math.floor(690 * scale); x < canvas.width; x++) {
      const at = x / scale;
      // On the left it ends at the bank, and below that in the shade.
      const side =
        clamp((down - bank(at)) * 1.5, 0, 1) *
        ease(696, 730, at - 0.5 * Math.max(0, down - 104));
      if (side === 0) continue;
      const wave = noise2(((at - 500) * off) / 2600, off / 1.7, 27) - 0.5;
      const fine = noise2(at / 3.6, down * 1.5, 28) - 0.5;
      const dark = clamp(wood * 0.78 + 0.5 * wave + 0.25 * fine, 0, 0.9);
      const i = x * 3;
      const sky: Rgb = [air[i], air[i + 1], air[i + 2]];
      const cold = blend(sky, own, 0.7);
      const deep: Rgb = [sky[0] * 0.2, sky[1] * 0.25, sky[2] * 0.3];
      const [r, g, b] = blend(cold, deep, dark + 0.12);
      const ice = look.white * 0.7;
      canvas.dot(
        x,
        py,
        r + (225 - r) * ice,
        g + (232 - g) * ice,
        b + (240 - b) * ice,
        seen * side,
        veil[py],
      );
    }
  }
}

/** A flat rock, bright on top, with its dark foot in the water. */
function paintRock(view: View, veil: Veil) {
  const { canvas, horizon, k, lamp, look } = view;
  const { scale } = canvas;
  const m = metreAt(ROCK.down);
  const [half, tall] = [ROCK.half * m, ROCK.tall * m * k];
  const foot = horizon + (ROCK.down + 1.6) * k;
  for (
    let x = Math.floor((ROCK.x - half) * scale);
    x < (ROCK.x + half) * scale;
    x++
  ) {
    const at = x / scale;
    const u = (at - ROCK.x) / half;
    const round = Math.sqrt(Math.max(0, 1 - u ** 4));
    const top =
      foot -
      tall * (0.55 + 0.75 * round) * round -
      2 * noise2(at / 7, 1, 41) * round;
    const end = foot + 2.4 * round * k;
    for (let y = Math.floor(canvas.row(top)); y < canvas.row(end) + 1; y++) {
      if (y < 0 || y >= canvas.rows) continue;
      const t = clamp((canvas.y(y) - top) / (end - top), 0, 1);
      const grain = noise2(at / 2.4, canvas.y(y) / 1.6, 42) - 0.5;
      const flat = ease(0.55, 0.25, t);
      const [r, g, b] = under(
        blend(STONE, SNOW, look.white * flat),
        lamp,
        0.08 + 0.5 * lamp.up * flat + 0.3 * Math.max(0, u * lamp.right),
        0.45 + 0.45 * flat + 0.3 * grain,
      );
      const cover =
        clamp(y + 1 - canvas.row(top), 0, 1) * clamp(canvas.row(end) - y, 0, 1);
      canvas.dot(x, y, r, g, b, cover, veil[y]);
    }
  }
}

/** The dark ground under the woods, down to the water or into the shade. */
function paintBank(view: View, veil: Veil) {
  const { canvas, horizon, k, lamp } = view;
  const { scale } = canvas;
  const [r, g, b] = under([70, 88, 54], lamp, 0.05, 0.42);
  for (let x = Math.floor(672 * scale); x < canvas.width; x++) {
    const at = x / scale;
    const from = tip(at) - 7;
    const first = canvas.row(horizon + from * k);
    for (let y = Math.max(0, Math.floor(first)); y < canvas.rows; y++) {
      const down = (canvas.y(y) - horizon) / k;
      const cover = ease(bank(at) + 26, bank(at) + 2, down);
      canvas.dot(x, y, r, g, b, clamp(y + 1 - first, 0, 1) * cover, veil[y]);
    }
  }
}

/** Reeds in the shallow water before the shore on our side. */
function paintReeds(view: View, veil: Veil) {
  const { canvas, horizon, k, lamp, look } = view;
  if (look.white > 0.5) return;
  for (let i = 0; i < 230; i++) {
    const [a, b, c] = [1, 2, 3].map((j) => hash(i, j, look.seed + 760));
    const x = 700 + 196 * a;
    // They grow in thick patches with open water between.
    if (noise2(x / 13, 1, 61) < 0.44) continue;
    const down = shore(x) + 3 - 5 * b;
    const metre = metreAt(down) * k;
    const y = horizon + down * k;
    const tall = (1.1 + 0.9 * c) * metre;
    const color = under(
      blend([112, 128, 62], [186, 170, 104], b),
      lamp,
      0.3 + 0.3 * lamp.up,
      0.7,
    );
    const lean = (b - 0.5) * 0.5 * metre;
    stroke(canvas, [x, y, x + lean, y - tall], [1, 0.6], color, veil);
  }
}

/** Grass on our side of the water. */
function paintShore(view: View, veil: Veil) {
  const { canvas, horizon, k, lamp, look } = view;
  const { scale } = canvas;
  for (let x = Math.floor(696 * scale); x < canvas.width; x++) {
    const at = x / scale;
    const top = canvas.row(horizon + shore(at) * k);
    for (let y = Math.max(0, Math.floor(top)); y < canvas.rows; y++) {
      const patch = noise2(at / 9, canvas.y(y) / 5, 51) - 0.5;
      const blade = hash(x, y, 6) - 0.5;
      const edge = ease(top + 5, top, y);
      const color = blend(
        blend(GRASS, STONE, 0.7 * edge),
        SNOW,
        look.white * 0.92,
      );
      const [r, g, b] = under(
        color,
        lamp,
        (0.1 + 0.6 * lamp.up) * (1 + 0.4 * patch),
        0.6 + 0.2 * patch + 0.14 * blade,
      );
      canvas.dot(x, y, r, g, b, clamp(y + 1 - top, 0, 1), veil[y]);
    }
  }
}

/** A pier of planks on posts that goes out over the water. */
function paintPier(view: View, veil: Veil) {
  const { canvas, horizon, k, lamp } = view;
  const { from, to, down } = PIER;
  const m = metreAt(down) * k;
  const y = horizon + down * k - 0.55 * m;
  const post = under(PLANK, lamp, 0.1, 0.4);
  for (let x = to + 2; x < from; x += 1.9 * metreAt(down))
    stroke(canvas, [x, y, x, y + 1.05 * m], [0.24 * m, 0.24 * m], post, veil);
  const top = under(PLANK, lamp, 0.2 + 0.6 * lamp.up, 1.05);
  fill(
    canvas,
    [
      [to + 1, y - 0.42 * m],
      [from + 8, y - 0.42 * m],
      [from + 8, y + 0.08 * m],
      [to - 1, y + 0.08 * m],
    ],
    top,
    veil,
  );
  canvas.box(
    to - 1,
    y + 0.08 * m,
    from + 8,
    y + 0.3 * m,
    under(PLANK, lamp, 0.1, 0.55),
    veil,
  );
}

/** A small red cabin by the water, with one end toward the lake. */
function paintHouse(view: View, veil: Veil): Cove["door"] {
  const { canvas, horizon, k, lamp, look, darkness } = view;
  const { from, back, down, tall, ridge } = HOUSE;
  const m = metreAt(down) * k;
  const foot = horizon + down * k;
  const far = 0.95;
  const up = (metres: number, share: number) =>
    horizon + down * share * k - metres * m * share;
  const left = Math.max(0, -lamp.right);
  const front = 0.25 + 0.35 * lamp.up;
  const mid = (from + back) / 2;
  fill(
    canvas,
    [
      [back, up(0, far)],
      [back, up(tall, far)],
      [mid, up(ridge, (1 + far) / 2)],
      [from, up(tall, 1)],
      [from, foot],
    ],
    under(LOG, lamp, 0.1 + 0.7 * left, 0.62),
    veil,
  );
  const wall = under(LOG, lamp, front, 0.85);
  canvas.box(from, up(tall, 1), 1010, foot, wall, veil);
  // Its logs lie on each other.
  const gap = under(LOG, lamp, 0.1, 0.5);
  for (let i = 1; i < 9; i++)
    canvas.box(
      from,
      foot - 0.3 * i * m,
      1010,
      foot - (0.3 * i - 0.06) * m,
      gap,
      veil,
      0.7,
    );
  const over = 0.4 * m;
  const slate = blend([88, 92, 84], SNOW, look.white * 0.95);
  fill(
    canvas,
    [
      [mid - 0.3 * over, up(ridge + 0.15, (1 + far) / 2)],
      [1010, up(ridge + 0.15, (1 + far) / 2)],
      [1010, up(tall - 0.1, 1)],
      [from - over, up(tall - 0.1, 1)],
    ],
    under(slate, lamp, 0.15 + 0.6 * lamp.up, 0.95),
    veil,
  );
  const trim = under(WHITE, lamp, front, 0.95);
  canvas.box(
    from - over,
    up(tall - 0.1, 1),
    1010,
    up(tall - 0.32, 1),
    trim,
    veil,
  );
  const x = from + 1.5 * m;
  canvas.box(x - 0.12 * m, foot - 2.1 * m, x + 1.02 * m, foot, trim, veil);
  canvas.box(
    x,
    foot - 2 * m,
    x + 0.9 * m,
    foot,
    under([96, 80, 62], lamp, front, 0.8),
    veil,
  );
  const glass = blend(
    under([74, 84, 96], lamp, 0.3, 0.8),
    [255, 200, 118],
    0.9 * darkness,
  );
  const pane = from + 4 * m;
  canvas.box(
    pane - 0.13 * m,
    foot - 2 * m,
    pane + 1.13 * m,
    foot - 0.9 * m,
    trim,
    veil,
  );
  canvas.box(pane, foot - 1.87 * m, pane + m, foot - 1.03 * m, glass, veil);
  return { left: x - 0.35 * m, right: x + 1.25 * m, foot, metre: m };
}
