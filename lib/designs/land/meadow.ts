import { ease } from "../noise";
import { clamp } from "../svg";
import { drawBirch } from "./birch";
import { hash, noise2, type Rgb, type Veil } from "./canvas";
import { blend, under } from "./light";
import { fill, NEAR_AIR, type Near, type NearPlace, type Words } from "./near";
import { bush } from "./trees";
import { type View, veilFor } from "./view";

/**
 * A meadow on a hill next to us, with a red wooden house and birches. Its top is
 * only a little lower than our eyes, so what stands there is seen before the sky.
 */
export interface Meadow extends Near {
  /** How far below the horizon the ground begins at a place across. */
  crest: (x: number) => number;
  /** The corner of the house on our side: across, its foot, and its metre. */
  house: { from: number; foot: number; metre: number; eaves: number };
  /** Its windows: where each begins, and in metres how wide and how high up. */
  panes: Pane[];
}

interface Pane {
  x: number;
  wide: number;
  from: number;
  to: number;
}

/** How far the top of the hill is below our eyes, and the units of a metre. */
const DOWN = 4.6;
const METRE = 10.4;
const TOP = DOWN * METRE;

const HOUSE = { from: 934, down: TOP + 3, back: 914, metre: 9.8, eaves: 2.9 };
const PANES = [
  { at: 0.95, wide: 1.05, from: 1, to: 2.1 },
  { at: 5.2, wide: 1.05, from: 1, to: 2.1 },
];

const SNOW: Rgb = [238, 243, 250];
const GRASS: Rgb = [150, 176, 78];
/** What grows on the side that lies in the shade. */
const SHADE: Rgb = [84, 104, 52];
const HAY: Rgb = [200, 194, 104];
const FALU: Rgb = [158, 52, 38];
const WHITE: Rgb = [244, 240, 230];
const ROOF: Rgb = [92, 86, 88];
const FLOWERS: Rgb[] = [
  [255, 255, 250],
  [255, 218, 70],
  [255, 255, 250],
  [236, 132, 182],
  [132, 142, 226],
];

/** The pole that stands on it: where, and how high it is before the horizon. */
const POLE = { x: 826, half: 48, top: 78 };

/** The meadow with its house, or only open ground with birches. */
export const meadowFor = (own: { hasHouse: boolean }): NearPlace<Meadow> => ({
  busy: [720, 1000],
  // What is as thin as a pole gets lost before dark woods, and it is in the way
  // of the Sun more than of a pale Moon.
  minds({ spots, sun, view: { horizon, k }, at }) {
    if (!own.hasHouse) return 0;
    const { x, half, top } = POLE;
    const behind = [0.95, 0.75, 0.6, 0.45, 0.3].flatMap((up) =>
      [-0.6, 0, 0.6].map((side) =>
        spots.isSolid(at(x + side * half), horizon - up * top * k, 0) ? 1 : 0,
      ),
    );
    const solid = behind.reduce<number>((a, b) => a + b, 0) / behind.length;
    const isLow = sun.up > -0.05 && sun.up < 0.3;
    return 0.8 * solid + (isLow && Math.abs(sun.x - at(x)) < 140 ? 1 : 0);
  },
  draw: (view, words) => drawMeadow(view, words, own.hasHouse),
});

export const meadow = meadowFor({ hasHouse: true });

/** Units below the horizon: steep beside the words, and nearly flat on top. */
const crest = (x: number) =>
  TOP +
  104 * (1 - ease(706, 838, x)) ** 1.4 +
  1.2 * Math.sin(x / 23) -
  3 * ease(860, 1000, x);

function drawMeadow(
  view: View,
  words: Words | null,
  hasHouse: boolean,
): Meadow {
  const { horizon, k, look } = view;
  const { seed } = look;
  const veil = veilFor(view, NEAR_AIR, 260);
  const metre = METRE * k;
  const tree = (x: number, down: number, tall: number, i: number) =>
    drawBirch(view, veil, {
      x,
      foot: horizon + (crest(x) + down) * k,
      tall: tall * metre,
      seed: seed + i * 17,
    });
  if (hasHouse) {
    tree(986, -2, 11, 1);
    tree(903, 0, 9.6, 2);
  } else {
    tree(921, -3, 8.4, 4);
    tree(953, -1, 10.2, 5);
    tree(980, -2, 9.4, 6);
  }
  paintGrass(view, veil);
  if (hasHouse) paintHouse(view, veil);
  tree(776, 2, 7.4, 3);
  paintBushes(view, veil);
  return {
    from: 700,
    to: 1010,
    foot: horizon + TOP * k,
    metre,
    down: DOWN,
    high: { from: HOUSE.back, to: 1010, top: horizon - 10 * k },
    words,
    crest,
    house: {
      from: HOUSE.from,
      foot: horizon + HOUSE.down * k,
      metre: HOUSE.metre * k,
      eaves: HOUSE.eaves,
    },
    panes: PANES.map(({ at, ...pane }) => ({
      x: HOUSE.from + at * HOUSE.metre * k,
      ...pane,
    })),
  };
}

/** The meadow goes down into the shade on the left, darker with each step. */
const sideAt = (x: number, down: number) =>
  ease(726, 776, x - 0.8 * Math.max(0, down - 96));
const shadeAt = (x: number) => ease(824, 738, x);

/** Dots that share one colour. Fine grain would only make the picture heavy. */
const TUFT = 6;

/** Grass that nobody has cut yet, full of flowers. They get larger toward us. */
function paintGrass(view: View, veil: Veil) {
  const { canvas, horizon, k, look, lamp } = view;
  const { scale } = canvas;
  const { seed, white } = look;
  const first = Math.max(0, Math.floor(canvas.row(horizon + (TOP - 8) * k)));
  const lit = 0.1 + 0.75 * lamp.up;
  const start = Math.floor(700 * scale);
  const dark = under(SHADE, lamp, 0.04, 0.4);
  const tops: number[] = [];
  for (let x = start; x < canvas.width; x++)
    tops.push(canvas.row(horizon + crest(x / scale) * k));
  for (let y = first; y < canvas.rows; y++) {
    const down = (canvas.y(y) - horizon) / k;
    // Darker and paler grass in a few plain steps.
    const tones = [-0.4, -0.2, 0, 0.2, 0.4].map((wave) =>
      under(
        blend(blend(GRASS, HAY, 0.3 + 0.8 * wave), SNOW, white * 0.92),
        lamp,
        lit * (1 + 0.3 * wave),
        0.62 + 0.2 * wave,
      ),
    );
    for (let x = start; x < canvas.width; x += TUFT) {
      const at = x / scale;
      if (tops[x - start] > y + 1 && (tops[x - start + TUFT] ?? 0) > y + 1)
        continue;
      const wave = noise2((at * TOP) / (15 * down), down / 6, 23) - 0.5;
      const tone = tones[clamp(Math.round(wave * 5) + 2, 0, 4)];
      const [r, g, b] = blend(tone, dark, 0.92 * shadeAt(at));
      const side = sideAt(at, down);
      for (let i = x; i < Math.min(x + TUFT, canvas.width); i++) {
        const cover = clamp(y + 1 - tops[i - start], 0, 1) * side;
        canvas.dot(i, y, r, g, b, cover, veil[y]);
      }
    }
  }
  if (white > 0.5) return;
  for (let i = 0; i < 240; i++) {
    const [a, b, c] = [1, 2, 3].map((j) => hash(i, j, seed + 641));
    const x = 784 + 216 * a;
    const deep = 1.5 + 74 * b ** 1.3;
    // They grow in patches, and hardly where people walk.
    if (noise2(x / 26, deep / 9, 31) < 0.36 + 0.3 * ease(22, 4, deep)) continue;
    const y = horizon + (crest(x) + deep) * k;
    const size = 0.5 + 0.013 * deep;
    const kind = Math.floor(noise2(x / 40, deep / 14, 33) * 2.4 + c * 3.2);
    const color = under(
      FLOWERS[kind % FLOWERS.length],
      lamp,
      0.25 + 0.5 * lamp.up,
      1,
    );
    canvas.box(x - size, y - size * k, x + size, y + size * k, color, veil);
  }
}

/** Young trees on the slope, so that it runs out into the woods below. */
function paintBushes(view: View, veil: Veil) {
  const { k, horizon, look } = view;
  for (const [x, deep, r, i] of [
    [747, 6, 13, 1],
    [758, 8, 15, 2],
    [770, 9, 13, 3],
    [784, 13, 11, 4],
    [797, 9, 8, 5],
  ]) {
    const down = crest(x) + deep;
    // The lower they stand, the more of them is in the shade already.
    const tint =
      (0.8 + 0.3 * hash(i, 1, look.seed + 655)) * ease(150, 88, down);
    const leaf = SHADE.map((v) => v * (0.45 + 0.55 * tint)) as Rgb;
    bush(view, veil, x, horizon + down * k, r * k, leaf, look.seed + i * 5);
  }
}

/** A red wooden house with white corners. We see its long side and one end. */
function paintHouse(view: View, veil: Veil) {
  const { canvas, horizon, k, darkness, lamp, look } = view;
  const { from, back, down } = HOUSE;
  const m = HOUSE.metre * k;
  const foot = horizon + down * k;
  const far = 0.95;
  const footBack = horizon + down * far * k;
  const left = Math.max(0, -lamp.right);
  const [eaves, ridge] = [HOUSE.eaves, 5.4];
  const front = 0.25 + 0.35 * lamp.up + 0.2 * left;
  const wall = under(FALU, lamp, front, 0.85);
  const end = under(FALU, lamp, 0.1 + 0.7 * left, 0.62);
  const trim = under(WHITE, lamp, front, 0.95);
  const mid = (from + back) / 2;
  const top = (up: number, share: number) =>
    horizon + down * share * k - up * m * share;
  // The end wall, up to the ridge.
  fill(
    canvas,
    [
      [back, footBack],
      [back, top(eaves, far)],
      [mid, top(ridge, (1 + far) / 2)],
      [from, top(eaves, 1)],
      [from, foot],
    ],
    end,
    veil,
  );
  canvas.box(from, top(eaves, 1), 1010, foot, wall, veil);
  // Boards, and the stone that it stands on.
  const board = under(FALU, lamp, 0.4 * front, 0.6);
  for (let x = from + 0.5 * m; x < 1000; x += 0.42 * m)
    canvas.box(x, top(eaves, 1), x + 0.07 * m, foot, board, veil, 0.55);
  const stone = under([150, 146, 140], lamp, front, 0.8);
  canvas.box(from, foot - 0.35 * m, 1010, foot + 0.1 * m, stone, veil);
  // Its roof reaches out over the wall.
  const slate = under(
    blend(ROOF, SNOW, look.white * 0.95),
    lamp,
    0.15 + 0.6 * lamp.up,
    0.95,
  );
  const over = 0.35 * m;
  fill(
    canvas,
    [
      [mid - 0.3 * over, top(ridge + 0.15, (1 + far) / 2)],
      [1010, top(ridge + 0.15, (1 + far) / 2)],
      [1010, top(eaves - 0.15, 1)],
      [from - over, top(eaves - 0.15, 1)],
    ],
    slate,
    veil,
  );
  canvas.box(
    from - over,
    top(eaves - 0.15, 1),
    1010,
    top(eaves - 0.38, 1),
    trim,
    veil,
  );
  canvas.box(
    from - 0.05 * m,
    top(eaves - 0.35, 1),
    from + 0.24 * m,
    foot,
    trim,
    veil,
  );
  const shade = under(FALU, lamp, 0.05, 0.4);
  canvas.box(
    from + 0.24 * m,
    top(eaves - 0.38, 1),
    1010,
    top(eaves - 0.62, 1),
    shade,
    veil,
    0.7,
  );
  const glass = blend(
    under([74, 84, 96], lamp, 0.3, 0.8),
    [255, 200, 118],
    0.9 * darkness,
  );
  const pane = (x: number, w: number, y0: number, y1: number) => {
    const edge = 0.14 * m;
    canvas.box(
      x - edge,
      foot - y1 * m - edge,
      x + w * m + edge,
      foot - y0 * m + edge,
      trim,
      veil,
    );
    canvas.box(x, foot - y1 * m, x + w * m, foot - y0 * m, glass, veil);
    canvas.box(
      x + (w / 2 - 0.05) * m,
      foot - y1 * m,
      x + (w / 2 + 0.05) * m,
      foot - y0 * m,
      trim,
      veil,
    );
    canvas.box(
      x,
      foot - (0.45 * y0 + 0.55 * y1) * m,
      x + w * m,
      foot - (0.45 * y0 + 0.55 * y1 - 0.09) * m,
      trim,
      veil,
    );
  };
  for (const { at, wide, from: low, to } of PANES)
    pane(from + at * m, wide, low, to);
  // The door is as white as the corners.
  const door = from + 3.1 * m;
  canvas.box(
    door - 0.12 * m,
    foot - 2.25 * m,
    door + 1.12 * m,
    foot,
    trim,
    veil,
  );
  canvas.box(
    door,
    foot - 2.1 * m,
    door + m,
    foot,
    under([92, 120, 104], lamp, front, 0.8),
    veil,
  );
}
