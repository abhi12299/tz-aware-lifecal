import { ease } from "../noise";
import { clamp } from "../svg";
import { hash, type Rgb, type Veil } from "./canvas";
import { blend, under } from "./light";
import { drawWood, LEAF } from "./trees";
import { type View, veilFor } from "./view";

const SNOW: Rgb = [238, 243, 250];
const GLASS: Rgb = [70, 82, 92];
const WARM: Rgb = [255, 196, 112];
const COOL: Rgb = [226, 232, 236];

/** Plaster, brick and concrete. */
const WALLS: Rgb[] = [
  [240, 226, 208],
  [228, 202, 182],
  [218, 214, 210],
  [244, 236, 222],
  [214, 186, 170],
];

/** How a town is built: flats with balconies, offices, or old houses. */
export type Style = "flats" | "towers" | "old";

interface Block {
  left: number;
  wide: number;
  /** Units above the horizon, and below it for the foot. */
  up: number;
  foot: number;
  /** How far off it is, from 0 to 1. */
  away: number;
  /** The side its narrow end wall is on: -1 left, 1 right. */
  end: number;
  color: Rgb;
  face: "balconies" | "glass" | "windows";
  floor: number;
  /** Height of a pitched roof, or 0 for a flat one with tanks. */
  roof?: number;
  seed: number;
}

/** Share of the dot from `a` to `a + 1` filled by a stripe of each repeat. */
function stripe(a: number, pitch: number, from: number, to: number): number {
  let sum = 0;
  for (let i = Math.floor(a / pitch); i * pitch < a + 1; i++)
    sum += Math.max(
      0,
      Math.min(a + 1, (i + to) * pitch) - Math.max(a, (i + from) * pitch),
    );
  return sum;
}

/** How each kind of face is divided, as shares of a floor or of a bay. */
const FACES = {
  balconies: { bay: 0, across: [0.1, 0.9], up: [0.16, 0.6], glass: 0.25 },
  glass: { bay: 3.8, across: [0.12, 0.88], up: [0.14, 0.86], glass: 0.8 },
  windows: { bay: 7.5, across: [0.32, 0.68], up: [0.24, 0.66], glass: 0.45 },
} as const;

function drawBlock(view: View, veil: Veil, b: Block) {
  const { canvas, lamp, darkness, awake, look, horizon, k } = view;
  const { scale, air: airs } = canvas;
  const [x0, x1] = [b.left * scale, (b.left + b.wide) * scale];
  const top = horizon - b.up * k;
  const y0 = canvas.row(top);
  const y1 = Math.min(canvas.rows, canvas.row(horizon + b.foot * k));
  const narrow = b.wide * 0.25 * scale;
  const seam = b.end > 0 ? x1 - narrow : x0 + narrow;
  // Walls stand upright, so the side that the light is on decides.
  const lit = (way: number) =>
    Math.max(0, way * lamp.right) * 0.92 + lamp.up * 0.1;
  const long = under(b.color, lamp, lit(-b.end), 0.8);
  const wall = under(b.color, lamp, lit(b.end), 0.9);
  const shape = FACES[b.face];
  const floor = b.floor * k * scale;
  const from = b.end > 0 ? x0 : seam;
  const to = b.end > 0 ? seam : x1;
  if (b.away < 0.6)
    view.spots?.houses.push({
      left: b.left,
      right: b.left + b.wide,
      top,
      foot: horizon + b.foot * k,
      from: from / scale,
      to: to / scale,
      floor: b.floor * k,
      isFlat: !b.roof,
      air: veil[clamp(Math.round(y0), 0, canvas.rows - 1)],
    });
  const stacks = Math.max(1, Math.round((to - from) / scale / 24));
  const bay = shape.bay
    ? Math.max(2.2, shape.bay * scale)
    : (to - from) / stacks;
  // Too far off to tell the floors apart, they melt into one tone.
  const sharp = clamp(floor / 4.5 - 0.55, b.floor > 9 ? 0.4 : 0, 1);
  const recess = under(
    blend(b.color, GLASS, shape.glass),
    lamp,
    lit(-b.end) * 0.35,
    0.42,
  );
  const parapet = under(b.color, lamp, lit(-b.end) * 1.15 + 0.06, 0.92);
  const isGlowing = darkness > 0.03;
  const flash = lit(-b.end) > 0.4 && lamp.up < 0.25 ? 0.05 : 0;

  const shine = shape.glass * 0.3;
  // How wide one lit room is.
  const room = shape.bay ? bay * (b.face === "glass" ? 3 : 1) : bay / 2;

  const [firstX, lastX] = [
    Math.max(0, Math.floor(x0)),
    Math.min(canvas.width, Math.ceil(x1)),
  ];
  const across = new Float32Array(Math.max(0, lastX - firstX));
  for (let x = firstX; x < lastX; x++)
    if (x + 1 > from && x < to)
      across[x - firstX] = stripe(
        x - from,
        bay,
        shape.across[0],
        shape.across[1],
      );
  for (let y = Math.max(0, Math.floor(y0)); y < Math.ceil(y1); y++) {
    const tall = Math.min(y + 1, y1) - Math.max(y, y0);
    const down = y - y0 - floor * 0.3;
    const storey = Math.floor(down / floor);
    const open =
      storey >= 0 ? stripe(down, floor, shape.up[0], shape.up[1]) * sharp : 0;
    const ledge =
      storey >= 0 && b.face === "balconies"
        ? stripe(down, floor, 0.6, 0.92) * sharp
        : 0;
    const rim = y - y0 < 1.4 ? 1.12 : 1;
    const air = veil[y];
    for (let x = firstX; x < lastX; x++) {
      const cover = tall * (Math.min(x + 1, x1) - Math.max(x, x0));
      const onLong = clamp(b.end > 0 ? seam - x : x + 1 - seam, 0, 1);
      let r = wall[0];
      let g = wall[1];
      let bl = wall[2];
      if (onLong > 0) {
        const hole = open * across[x - firstX];
        const rail = ledge * across[x - firstX];
        const wide = 1 - rail - hole;
        const pane = hole * (1 - shine);
        const sky = hole * shine;
        const at = x * 3;
        let lr =
          long[0] * wide +
          parapet[0] * rail +
          recess[0] * pane +
          airs[at] * sky;
        let lg =
          long[1] * wide +
          parapet[1] * rail +
          recess[1] * pane +
          airs[at + 1] * sky;
        let lb =
          long[2] * wide +
          parapet[2] * rail +
          recess[2] * pane +
          airs[at + 2] * sky;
        if (hole > 0.05 && (isGlowing || flash)) {
          const place = Math.floor((x - from) / room);
          const chance = hash(place, storey, b.seed + 9);
          if (isGlowing && chance < awake) {
            const on =
              hole *
              Math.min(1, darkness * 1.6) *
              (0.35 + 0.6 * hash(place, storey, b.seed + 11));
            const glow = hash(place, storey, b.seed + 10) > 0.8 ? COOL : WARM;
            lr += (glow[0] - lr) * on;
            lg += (glow[1] - lg) * on;
            lb += (glow[2] - lb) * on;
          } else if (chance > 1 - flash) {
            lr += (255 - lr) * hole * 0.75;
            lg += (228 - lg) * hole * 0.75;
            lb += (178 - lb) * hole * 0.6;
          }
        }
        r += (lr - r) * onLong;
        g += (lg - g) * onLong;
        bl += (lb - bl) * onLong;
      }
      canvas.dot(x, y, r * rim, g * rim, bl * rim, cover, air);
    }
  }
  if (b.roof) return drawGable(view, veil, b, top);
  if (look.white > 0)
    canvas.box(
      b.left,
      top - 1.6 * k,
      b.left + b.wide,
      top + 0.6,
      under(SNOW, lamp, 0.4, 0.95),
      veil,
      look.white,
    );
  drawRoof(view, veil, b, top, long, wall);
}

/** What stands on a flat roof: a stair head, and water tanks beside it. */
function drawRoof(
  { canvas, lamp, k }: View,
  veil: Veil,
  b: Block,
  top: number,
  long: Rgb,
  wall: Rgb,
) {
  if (b.floor < 3.4) return;
  const pick = (i: number) => hash(i, 2, b.seed);
  const rise = b.floor * (0.7 + 0.5 * pick(3)) * k;
  const wide = b.wide * (0.22 + 0.2 * pick(1));
  const left = b.left + b.wide * (0.16 + 0.36 * pick(2));
  const turn = left + wide * (b.end > 0 ? 0.72 : 0.28);
  canvas.box(left, top - rise, turn, top + 0.6, b.end > 0 ? long : wall, veil);
  canvas.box(
    turn,
    top - rise,
    left + wide,
    top + 0.6,
    b.end > 0 ? wall : long,
    veil,
  );
  if (b.face !== "balconies") return;
  const tank = under([62, 64, 70], lamp, 0.25, 0.8);
  const size = b.floor * 0.4;
  for (let i = 0; i < 4; i++) {
    const x = b.left + b.wide * (0.05 + 0.86 * pick(4 + i));
    if (x > left - size - 1 && x < left + wide + 1) continue;
    canvas.box(x, top - size * 1.2 * k, x + size, top + 0.5, tank, veil);
  }
}

/** A pitched roof, seen along its slope. */
function drawGable(
  { canvas, lamp, k, look }: View,
  veil: Veil,
  b: Block,
  top: number,
) {
  const tall = (b.roof ?? 0) * k;
  const warm = hash(b.seed, 3, 7);
  const tile: Rgb = warm < 0.6 ? [168, 96, 70] : [98, 98, 106];
  const color = under(
    blend(tile, SNOW, look.white * 0.9),
    lamp,
    lamp.up * 0.8 + 0.1,
    0.85,
  );
  const edge = under(blend(tile, SNOW, look.white * 0.9), lamp, 0, 0.6);
  const { scale } = canvas;
  const [y0, y1] = [canvas.row(top - tall), canvas.row(top + 0.6)];
  for (
    let y = Math.max(0, Math.floor(y0));
    y < Math.min(canvas.rows, y1);
    y++
  ) {
    const t = clamp((y + 0.5 - y0) / (y1 - y0), 0, 1);
    const inset = (1 - t) * Math.min(tall * 0.8, b.wide * 0.4) * scale;
    const [x0, x1] = [
      (b.left - 1) * scale + inset,
      (b.left + b.wide + 1) * scale - inset,
    ];
    for (
      let x = Math.max(0, Math.floor(x0));
      x < Math.min(canvas.width, x1);
      x++
    ) {
      const cover = Math.min(x + 1, x1) - Math.max(x, x0);
      const [r, g, bl] = (
        b.end > 0
          ? x > x1 - inset * 0.4
          : x < x0 + inset * 0.4
      )
        ? edge
        : color;
      canvas.dot(x, y, r, g, bl, cover * clamp(y + 1 - y0, 0, 1), veil[y]);
    }
  }
}

/** Anything round, given by its half width from its top down: domes, spires. */
export function drawTurned(
  { canvas, lamp, horizon, k }: View,
  veil: Veil,
  {
    x,
    up,
    foot,
    half,
    color,
  }: {
    x: number;
    up: number;
    foot: number;
    half: (t: number) => number;
    color: Rgb;
  },
) {
  const { scale } = canvas;
  const [y0, y1] = [
    canvas.row(horizon - up * k),
    canvas.row(horizon - foot * k),
  ];
  const cx = x * scale;
  for (
    let y = Math.max(0, Math.floor(y0));
    y < Math.min(canvas.rows, y1);
    y++
  ) {
    const wide = half(clamp((y + 0.5 - y0) / (y1 - y0), 0, 1)) * k * scale;
    for (
      let px = Math.max(0, Math.floor(cx - wide));
      px < Math.min(canvas.width, cx + wide);
      px++
    ) {
      const cover = Math.min(px + 1, cx + wide) - Math.max(px, cx - wide);
      const u = clamp((px + 0.5 - cx) / Math.max(0.7, wide), -1, 1);
      const lit = Math.max(
        0,
        u * lamp.right * 0.9 + lamp.up * 0.25 * Math.sqrt(1 - u * u),
      );
      const [r, g, b] = under(color, lamp, lit, 0.85);
      canvas.dot(
        px,
        y,
        r,
        g,
        b,
        Math.min(1, cover) * clamp(y + 1 - y0, 0, 1),
        veil[y],
      );
    }
  }
}

const spire = (
  view: View,
  veil: Veil,
  x: number,
  up: number,
  foot: number,
  size: number,
) => {
  const stone: Rgb = [206, 194, 174];
  drawTurned(view, veil, {
    x,
    up: up * 0.62 + foot * 0.38,
    foot,
    half: () => size,
    color: stone,
  });
  drawTurned(view, veil, {
    x,
    up,
    foot: up * 0.6 + foot * 0.4,
    half: (t) => size * 1.15 * t,
    color: [104, 116, 118],
  });
};

const dome = (
  view: View,
  veil: Veil,
  x: number,
  up: number,
  foot: number,
  size: number,
  color: Rgb,
) => {
  drawTurned(view, veil, {
    x,
    up: up * 0.5 + foot * 0.5,
    foot,
    half: () => size * 1.12,
    color,
  });
  drawTurned(view, veil, {
    x,
    up,
    foot: up * 0.48 + foot * 0.52,
    // A small point on top, then a round shoulder.
    half: (t) =>
      t < 0.18 ? size * 0.06 : size * Math.sqrt(1 - ((1 - t) / 0.82) ** 2.4),
    color,
  });
};

type Plan = [
  left: number,
  wide: number,
  up: number,
  away: number,
  end: number,
  color: number,
][];

/**
 * The main blocks of each kind of town. The sky stays open toward both sides,
 * where the Sun and Moon come up and go down.
 */
const PLANS: Record<Style, Plan> = {
  flats: [
    [506, 40, 34, 0.55, 1, 2],
    [556, 34, 44, 0.6, 1, 1],
    [604, 44, 30, 0.55, -1, 2],
    [860, 40, 26, 0.55, -1, 1],
    [84, 34, 22, 0.55, 1, 2],
    [948, 66, 42, 0.36, -1, 4],
    [792, 36, 60, 0.34, -1, 2],
    [174, 76, 82, 0.3, 1, 2],
    [416, 54, 86, 0.32, 1, 4],
    [732, 66, 101, 0.3, -1, 1],
    [-24, 84, 60, 0.28, 1, 1],
    [688, 62, 80, 0.23, -1, 3],
    [340, 80, 112, 0.21, 1, 0],
    [244, 92, 128, 0.18, 1, 0],
  ],
  towers: [
    [120, 34, 34, 0.6, 1, 2],
    [520, 40, 40, 0.6, 1, 2],
    [586, 30, 58, 0.62, -1, 3],
    [640, 38, 36, 0.58, -1, 2],
    [850, 44, 30, 0.55, -1, 1],
    [-20, 70, 46, 0.36, 1, 2],
    [950, 66, 36, 0.36, -1, 2],
    [186, 46, 72, 0.36, 1, 2],
    [226, 34, 118, 0.4, 1, 3],
    [292, 30, 134, 0.42, 1, 2],
    [404, 40, 96, 0.36, 1, 1],
    [440, 46, 62, 0.32, 1, 2],
    [696, 40, 74, 0.34, -1, 2],
    [728, 30, 104, 0.38, -1, 3],
    [782, 44, 56, 0.33, -1, 2],
    [250, 44, 92, 0.27, 1, 2],
    [318, 42, 112, 0.28, 1, 2],
    [362, 48, 80, 0.25, 1, 3],
    [746, 48, 84, 0.27, -1, 2],
  ],
  old: Array.from({ length: 34 }, (_, i): Plan[number] => {
    const [a, b, c] = [hash(i, 1, 77), hash(i, 2, 77), hash(i, 3, 77)];
    const left = -30 + ((i * 13) % 34) * 31 + 14 * a;
    const isSide = left < 170 || left > 830;
    const away = 0.62 - 0.014 * i;
    return [
      left,
      26 + 20 * b,
      (isSide ? 12 : 22) + 18 * c,
      away,
      a < 0.5 ? -1 : 1,
      i % 5,
    ];
  }),
};

/** Where in the picture a town stands: all of it, or a small part far off. */
export interface Site {
  style: Style;
  from?: number;
  to?: number;
  /** Height of its buildings next to those of a town all around us. */
  size?: number;
  /** Units below the horizon where its streets are. */
  foot?: number;
  /** Farther away than the plan has it. */
  beyond?: number;
  /** Ground that is left open for a landmark, in units across. */
  open?: [from: number, to: number] | null | false;
  /** Nothing high is built there, so that the landmark has the sky. */
  isLow?: boolean;
}

export function drawBlocks(view: View, site: Site) {
  const { look } = view;
  const { style, from = 0, to = 1000, size = 1, foot = 62, beyond = 0 } = site;
  const { open, isLow } = site;
  const { isMirrored } = look;
  const spread = (to - from) / 1000;
  const small = Math.min(1, spread ** 0.5 * size);
  const plan = PLANS[style]
    .map((p, i) => ({ p, i }))
    .sort((a, b) => b.p[3] - a.p[3]);
  const base = small < 1 ? foot : 0;
  const landmark = (x: number) => from + (isMirrored ? 1000 - x : x) * spread;
  const place = (left: number, wide: number) =>
    from + (isMirrored ? 1000 - left - wide : left) * spread;
  let wasAway = 9;
  for (const { p, i } of plan) {
    const [left, wide, up, away, end, color] = p;
    // The ones that run off the screen have no place in a small town.
    if (small < 1 && (left < 0 || left + wide > 1000)) continue;
    const at = place(left, wide);
    if (open && at < open[1] && at + wide * spread > open[0]) continue;
    const seed = look.seed * 31 + i;
    const vary = 0.86 + 0.28 * hash(i, 5, look.seed);
    const isNear = away < 0.45;
    if (style === "old" && !open && wasAway > 0.42 && away <= 0.42) {
      const veil = veilFor(view, 0.42 + beyond, 26);
      spire(
        view,
        veil,
        landmark(306),
        112 * vary * small - base,
        0 - base,
        10 * small,
      );
      spire(
        view,
        veil,
        landmark(612),
        66 * small - base,
        0 - base,
        6.5 * small,
      );
      dome(
        view,
        veil,
        landmark(748),
        78 * small - base,
        0 - base,
        24 * small,
        [170, 186, 172],
      );
    }
    wasAway = away;
    const veil = veilFor(
      view,
      Math.min(1, away + beyond),
      small < 1 ? foot + 8 : isNear ? 40 : 14,
    );
    const floor =
      (style === "old"
        ? 9
        : isNear
          ? 11.4 - 14 * Math.max(0, away - 0.18)
          : 5) * Math.max(0.36, small);
    drawBlock(view, veil, {
      left: at,
      wide: wide * spread,
      // Next to a landmark they keep a little lower.
      up: (isLow ? 18 + 0.2 * up : up * (open ? 0.8 : 1)) * vary * small - base,
      foot: small < 1 ? foot : isNear ? 66 : 20,
      away,
      end: isMirrored ? -end : end,
      color: WALLS[color],
      face:
        style === "flats"
          ? "balconies"
          : style === "towers"
            ? "glass"
            : "windows",
      floor,
      roof: style === "old" ? (11 + 6 * hash(i, 6, look.seed)) * small : 0,
      seed,
    });
  }
}

/** The rest of the city, on and on, nearly lost in the air. */
export function drawFarCity(view: View, style: Style, isLow = false) {
  const { look } = view;
  const middle = look.isMirrored ? 450 : 550;
  for (const [away, count, tall, salt] of [
    [1.1, 92, 34, 11],
    [0.8, 78, 26, 23],
  ]) {
    const veil = veilFor(view, away, 8);
    for (let i = 0; i < count; i++) {
      const pick = (n: number) => hash(i, n, look.seed + salt);
      const left = -20 + (i / count) * 1060 + 8 * pick(1);
      const gather = Math.exp(-(((left - middle) / 120) ** 2));
      const peak = style === "old" || isLow ? 0.3 : 0.35 + 1.5 * gather;
      drawBlock(view, veil, {
        left,
        wide: (9 + 17 * pick(3)) * (1 - 0.4 * gather),
        up: 7 + tall * peak * pick(2) ** 2,
        foot: 16,
        away,
        end: pick(5) < 0.5 ? -1 : 1,
        color: WALLS[Math.floor(pick(4) * WALLS.length)],
        face: "windows",
        floor: 4,
        seed: i + salt,
      });
    }
    drawWood(view, veil, {
      foot: () => 6,
      size: 7,
      count: 130,
      seed: look.seed + salt + 1,
    });
  }
}

const BRICK: Rgb = [164, 104, 78];

/** Bare brick here and there, and paint that has seen some rain. */
function weathered(wall: Rgb, pick: number): Rgb {
  if (pick < 0.34) return BRICK;
  return wall.map((v) => v * (0.62 + 0.36 * pick)) as Rgb;
}

/** A small town far off: roof behind roof, stepping down to its foot. */
export function drawRibbon(
  view: View,
  style: Style,
  site: {
    from: number;
    to: number;
    foot: number;
    tall: number;
    away: number;
    /** No trees among the houses. */
    isBare?: boolean;
    /** Where a landmark stands, and what draws it once it is its turn. */
    open?: [from: number, to: number] | null | false;
    between?: () => void;
  },
) {
  const { look, awake } = view;
  const { from, to, foot, tall, away, isBare, open, between } = site;
  const middle = from + (to - from) * (0.35 + 0.3 * hash(look.seed, 4, 4));
  for (let row = 0; row < 4; row++) {
    const base = foot - (3 - row) * tall * 0.17;
    const veil = veilFor(view, away * (1.25 - 0.09 * row), base + 10);
    const count = Math.round((to - from) / (style === "old" ? 11 : 16));
    for (let i = 0; i < count; i++) {
      const pick = (n: number) => hash(i, n + row * 9, look.seed + 210);
      const left = from + ((i + pick(1)) / count) * (to - from);
      const gather = Math.exp(-(((left - middle) / ((to - from) * 0.2)) ** 2));
      const end = Math.min(1, Math.min(left - from, to - left) / 60 + 0.25);
      // Toward its ends the town thins out among the trees.
      if (!isBare && pick(7) > end * 1.25) continue;
      const high =
        style === "old"
          ? 0.2 + 0.16 * pick(2)
          : 0.2 + (0.25 + 0.7 * gather) * pick(2) ** 1.7;
      const wall = WALLS[Math.floor(pick(4) * WALLS.length)];
      // The ground under it is not level.
      const rise = 5 * Math.sin(left / 38 + row) - 9 * (1 - end);
      // Behind a landmark there is sky, and in front of it only low roofs.
      const isOpen = open && left > open[0] - 24 && left < open[1];
      if (isOpen && row < 2) continue;
      const share = isOpen ? 0.3 : open ? 0.8 : 1;
      drawBlock({ ...view, awake: awake * 0.8 }, veil, {
        left,
        wide: style === "towers" ? 8 + 8 * pick(3) : 11 + 10 * pick(3),
        up: tall * high * end * share - base - rise,
        foot: base + rise + 3,
        away,
        end: pick(5) < 0.5 ? -1 : 1,
        color: isBare || style === "old" ? wall : weathered(wall, pick(8)),
        face: "windows",
        floor: 4.6,
        roof: style === "old" ? 4 + 2 * pick(6) : 0,
        seed: i + row * 50,
      });
    }
    if (row < 3 && !isBare)
      drawWood(view, veil, {
        foot: (x) => base + 5 + 4 * Math.sin(x / 31),
        size: style === "old" ? 8 : 9.5,
        count: Math.round((to - from) / 13),
        seed: look.seed + 230 + row,
        from,
        to,
      });
    if (row === 1) between?.();
    if (style === "old" && row === 1 && !open) {
      spire(view, veil, middle + 40, tall * 0.95 - base, -base, 3.4);
      dome(
        view,
        veil,
        middle - 60,
        tall * 0.62 - base,
        -base,
        8,
        [170, 186, 172],
      );
    }
  }
}

/** Lamps among the trees, each with a little light around it. */
export function drawLamps(
  view: View,
  count: number,
  foot: (x: number) => number,
  seed: number,
) {
  const { canvas, darkness, horizon, k, look } = view;
  if (darkness < 0.05) return;
  const { scale } = canvas;
  for (let i = 0; i < count; i++) {
    const x = ((i + 0.2 + 0.6 * hash(i, 1, seed)) / count) * 1000;
    const y = horizon + (foot(x) + 6 * hash(i, 2, seed)) * k;
    const reach = (15 + 12 * hash(i, 3, seed)) * (1 + look.haze) * scale;
    const [cx, cy] = [x * scale, canvas.row(y)];
    view.spots?.lamps.push({ x, y });
    for (
      let py = Math.max(0, Math.floor(cy - reach));
      py < Math.min(canvas.rows, cy + reach);
      py++
    )
      for (
        let px = Math.max(0, Math.floor(cx - reach));
        px < Math.min(canvas.width, cx + reach);
        px++
      ) {
        const off = Math.hypot(px + 0.5 - cx, py + 0.5 - cy);
        const soft = Math.max(0, 1 - off / reach);
        const cover =
          Math.min(1, darkness * 1.5) *
          (0.3 * soft * soft + 0.75 * clamp(1.5 * scale - off + 0.5, 0, 1));
        canvas.dot(px, py, 255, 190, 112, cover, 0);
      }
  }
}

const CONCRETE: Rgb = [204, 196, 184];

/** A raised railway, out of the trees on the left and past us. */
export function drawMetro(view: View, train: number | null, lower = 0) {
  const { canvas, lamp, darkness, horizon, k, look } = view;
  const { scale } = canvas;
  const near = (x: number) => clamp((x - 180) / 820, 0, 1);
  // Units above the horizon. It bends back behind the trees on the left.
  const up = (x: number) =>
    (x < 300
      ? 27 - 13 * ((300 - x) / 300) ** 1.6
      : 27 - 21 * ((x - 300) / 700) ** 1.15) - lower;
  const veil = veilFor(view, 0.12, 100);
  const lip = under(
    blend(CONCRETE, SNOW, look.white),
    lamp,
    0.35 + 0.5 * lamp.up,
    1,
  );
  const side = under(CONCRETE, lamp, 0.12 + 0.15 * lamp.up, 0.62);
  const below = under(CONCRETE, lamp, 0, 0.36);
  const [left, right] = [Math.max(0, -lamp.right), Math.max(0, lamp.right)];
  for (let x = 232, gap = 74; x < 1090; x += gap, gap *= 1.09) {
    const wide = 7 + 9 * near(x);
    const top = horizon - (up(x) - 9 - 5 * near(x)) * k;
    canvas.box(
      x - wide / 2,
      top,
      x + wide * 0.12,
      top + 120 * k,
      under(CONCRETE, lamp, left * 0.7, 0.58),
      veil,
    );
    canvas.box(
      x + wide * 0.12,
      top,
      x + wide / 2,
      top + 120 * k,
      under(CONCRETE, lamp, right * 0.7, 0.48),
      veil,
    );
    // The head spreads to carry the track.
    for (let i = 0; i < 6; i++) {
      const half = wide * (1.3 - 0.13 * i);
      canvas.box(
        x - half,
        top + i * 1.5 * k,
        x + half,
        top + ((i + 1) * 1.5 + 0.8) * k,
        below,
        veil,
      );
    }
  }
  for (let px = 0; px < canvas.width; px++) {
    const x = px / scale;
    const y = canvas.row(horizon - up(x) * k);
    const thick = (9 + 8 * near(x)) * k * scale;
    for (
      let py = Math.max(0, Math.floor(y));
      py < Math.min(canvas.rows, y + thick);
      py++
    ) {
      const t = (py + 0.5 - y) / thick;
      const [r, g, b] = t < 0.14 ? lip : t < 0.72 ? side : below;
      canvas.dot(
        px,
        py,
        r,
        g,
        b,
        clamp(py + 1 - y, 0, 1) * clamp(y + thick - py, 0, 1),
        veil[py],
      );
    }
  }
  if (train === null) return;

  const steel = under([214, 219, 224], lamp, 0.2 + 0.35 * lamp.up, 0.92);
  const roof = under([232, 236, 240], lamp, 0.4 + 0.4 * lamp.up, 1);
  const line = under([52, 96, 176], lamp, 0.2, 0.95);
  const lights = Math.min(1, darkness * 1.5);
  const pane = blend(
    under([44, 50, 60], lamp, 0.1, 0.9),
    [236, 190, 128],
    lights * 0.78,
  );
  const cars = 4;
  let x = train;
  for (let car = 0; car < cars; car++) {
    const long = 46 + 11 * near(x);
    const tall = (14.5 + 5 * near(x)) * k * scale;
    for (
      let px = Math.max(0, Math.floor(x * scale));
      px < Math.min(canvas.width, (x + long) * scale);
      px++
    ) {
      const at = px / scale;
      const share = (at - x) / long;
      const base = canvas.row(horizon - (up(at) + 0.5) * k);
      // Both ends of the train slope back a little.
      const nose = Math.min(
        1,
        car === 0 ? share * 10 + 0.1 : 1,
        car === cars - 1 ? (1 - share) * 10 + 0.1 : 1,
      );
      const top = base - tall * (0.7 + 0.3 * nose);
      const isDoor = Math.abs(((share * 4) % 1) - 0.5) < 0.09;
      for (
        let py = Math.max(0, Math.floor(top));
        py < Math.min(canvas.rows, base);
        py++
      ) {
        const t = 1 - (base - py - 0.5) / tall;
        const isPane =
          t > 0.26 && t < 0.58 && share > 0.04 && share < 0.96 && !isDoor;
        const [r, g, b] = isPane
          ? pane
          : t < 0.12
            ? roof
            : t > 0.66 && t < 0.76
              ? line
              : steel;
        canvas.dot(
          px,
          py,
          r,
          g,
          b,
          clamp(py + 1 - top, 0, 1) * clamp(base - py, 0, 1),
          veil[py],
        );
      }
    }
    x += long + 1.8;
  }
}

/** Roofs and trees beyond the railway, seen between its piers. */
export function drawLowTown(view: View) {
  const { look } = view;
  const veil = veilFor(view, 0.26, 62);
  for (let i = 0; i < 22; i++) {
    const pick = (n: number) => hash(i, n, look.seed + 300);
    const foot = 34 + 14 * pick(4);
    drawBlock(view, veil, {
      left: 210 + i * 34 + 14 * pick(1),
      wide: 26 + 22 * pick(2),
      up: 14 - 26 * pick(3),
      foot,
      away: 0.26,
      end: pick(5) < 0.5 ? -1 : 1,
      color: WALLS[Math.floor(pick(6) * WALLS.length)],
      face: "windows",
      floor: 8.5,
      seed: 500 + i,
    });
  }
  drawWood(view, veil, {
    foot: (x) => 30 + 7 * Math.sin(x / 63),
    size: 13,
    count: 58,
    seed: look.seed + 71,
    color: LEAF,
    isDense: true,
    gap: () => 0.25,
  });
}

/** The dark trees just below us, with a dip to look through. */
export function nearEdge(isMirrored: boolean): (x: number) => number {
  return (at) => {
    const x = isMirrored ? 1000 - at : at;
    const left = Math.exp(-((Math.max(0, x - 215) / 92) ** 2));
    const right = Math.exp(-((Math.max(0, 985 - x) / 120) ** 2));
    return (
      74 -
      58 * left -
      44 * right +
      6 * Math.sin(x / 41) +
      5 * Math.sin(x / 17 + 1) * ease(0, 200, x)
    );
  };
}
