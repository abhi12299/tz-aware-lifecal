import { clamp } from "../svg";
import { type Canvas, hash, type Rgb, type Veil } from "./canvas";
import { blend, under } from "./light";
import { drawWood, stroke } from "./trees";
import { type View, veilFor } from "./view";

/**
 * How high above the street we stand, in metres: on the roof of a house with
 * five floors. It ties all sizes together, as the horizon is as high as the eye.
 */
const EYE = 17;

/** Units for one metre on ground that is so many units below the horizon. */
export const metreAt = (down: number) => down / EYE;

/** A real place where people can put something up. */
export interface Place {
  kind: "square" | "roof";
  /** From side to side. */
  from: number;
  to: number;
  /** Where a thing stands on it: the ground, or the top of a parapet. */
  foot: number;
  /** Units for one metre there, across and up. */
  metre: number;
  /** How far off it is, from 0 at our feet to 1. */
  away: number;
  /** Where it sinks into the shade, as shares of the height. */
  shade: Shade;
}

/** What a holiday needs to stand on. It is only drawn on the days it is used. */
export type Stage = "square" | "roofs";

const SNOW: Rgb = [238, 243, 250];
const PAVING: Rgb = [214, 200, 178];
const ASPHALT: Rgb = [146, 142, 136];
const VERGE: Rgb = [104, 118, 72];
const PLASTER: Rgb[] = [
  [236, 212, 178],
  [214, 190, 168],
];
const ROOF: Rgb = [186, 170, 150];
const TANK: Rgb = [54, 56, 62];
const GLASS: Rgb = [62, 72, 82];
const WARM: Rgb = [255, 200, 124];

/**
 * Where the land sinks into the shade that the words stand on, as shares of the
 * height. What is close to us holds out a little longer.
 */
export const SHADE: Shade = [0.668, 0.722];
export const PLACE_SHADE: Shade = [0.688, 0.722];
type Shade = [from: number, to: number];

/** Fills a shape with straight sides, given from its top left, clockwise. */
function fill(
  canvas: Canvas,
  corners: [x: number, y: number][],
  [r, g, b]: Rgb,
  veil: Veil,
) {
  const { scale, width, rows } = canvas;
  const at = corners.map(([x, y]) => [x * scale, canvas.row(y)]);
  const ys = at.map(([, y]) => y);
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
  // Four lines to a dot keep slanting edges smooth.
  for (
    let y = Math.max(0, Math.floor(top));
    y < Math.min(rows, Math.ceil(bottom));
    y++
  ) {
    const cover = new Map<number, number>();
    for (let part = 0; part < 4; part++) {
      const line = y + (part + 0.5) / 4;
      const cuts: number[] = [];
      at.forEach(([x0, y0], i) => {
        const [x1, y1] = at[(i + 1) % at.length];
        if (y0 > line === y1 > line) return;
        cuts.push(x0 + ((line - y0) / (y1 - y0)) * (x1 - x0));
      });
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2)
        for (
          let x = Math.max(0, Math.floor(cuts[i]));
          x < Math.min(width, cuts[i + 1]);
          x++
        )
          cover.set(
            x,
            (cover.get(x) ?? 0) +
              (Math.min(x + 1, cuts[i + 1]) - Math.max(x, cuts[i])) / 4,
          );
    }
    for (const [x, share] of cover)
      canvas.dot(x, y, r, g, b, clamp(share, 0, 1), veil[y]);
  }
}

/** An oval that lies flat on the ground, with a soft or a sharp edge. */
function lay(
  canvas: Canvas,
  [cx, cy]: [x: number, y: number],
  [rx, ry]: [across: number, up: number],
  [r, g, b]: Rgb,
  veil: Veil,
  soft = 0,
) {
  const { scale, width, rows } = canvas;
  const [mx, my] = [cx * scale, canvas.row(cy)];
  const [ax, ay] = [rx * scale, ry * scale];
  for (
    let y = Math.max(0, Math.floor(my - ay - 1));
    y < Math.min(rows, my + ay + 1);
    y++
  )
    for (
      let x = Math.max(0, Math.floor(mx - ax - 1));
      x < Math.min(width, mx + ax + 1);
      x++
    ) {
      const off = Math.hypot((x + 0.5 - mx) / ax, (y + 0.5 - my) / ay);
      const cover = soft
        ? clamp((1 - off) / soft, 0, 1)
        : clamp((1 - off) * ay + 0.5, 0, 1);
      canvas.dot(x, y, r, g, b, cover, veil[y]);
    }
}

/** The air before the square, a little more than before the nearest trees. */
const NEARBY = 0.08;
/** How much of its width a round square seems to have from front to back. */
const FLAT = 0.185;

/**
 * A paved square among the trees, with a kerb around it, and a street that
 * passes behind. Trees stand on its far side. The ones on our side open there.
 */
export function drawSquare(
  view: View,
  { x, down }: { x: number; down: number },
): Place {
  const { canvas, lamp, look, horizon, k } = view;
  const metre = metreAt(down) * k;
  const veil = veilFor(view, NEARBY, 150);
  const lit = 0.2 + 0.6 * lamp.up;
  const tone = (color: Rgb, open: number) =>
    under(blend(color, SNOW, look.white * 0.9), lamp, lit, open);
  const y = horizon + down * k;
  const wide = 17 * metre;
  const deep = wide * FLAT;
  // Lawn all around, which the trees next to us grow out of.
  lay(canvas, [x, y], [wide * 1.7, deep * 1.55], tone(VERGE, 0.5), veil, 0.3);
  const street = y - deep * 1.02;
  canvas.box(
    x - wide * 1.5,
    street - 1.5 * metre * FLAT * 4,
    x + wide * 1.5,
    street,
    tone(ASPHALT, 0.72),
    veil,
    0.9,
  );
  drawWood(view, veil, {
    foot: (at) => down - deep / k - 4 + 1.5 * Math.sin(at / 9),
    size: 9,
    count: 22,
    seed: look.seed + 84,
    from: x - wide * 1.55,
    to: x + wide * 1.55,
  });
  lay(
    canvas,
    [x, y + 0.25 * metre],
    [wide * 1.03, deep * 1.05],
    tone(PAVING, 0.5),
    veil,
  );
  lay(canvas, [x, y], [wide * 1.03, deep * 1.05], tone(PAVING, 1.1), veil);
  lay(canvas, [x, y + 0.08 * metre], [wide, deep], tone(PAVING, 0.88), veil);
  // A ring of darker stone in it.
  lay(canvas, [x, y], [wide * 0.62, deep * 0.62], tone(PAVING, 0.74), veil);
  lay(canvas, [x, y], [wide * 0.57, deep * 0.57], tone(PAVING, 0.92), veil);
  return {
    kind: "square",
    from: x - wide * 0.9,
    to: x + wide * 0.9,
    foot: y,
    metre,
    away: NEARBY,
    shade: PLACE_SHADE,
  };
}

/** How the trees next to us step down where the square is. */
export const openFor =
  (foot: (x: number) => number, middle: number) => (x: number) =>
    foot(x) + 34 * Math.exp(-(((x - middle) / 84) ** 4));

/** A flat roof next to ours, given by its near parapet. */
export interface Roof {
  from: number;
  to: number;
  /** Units below the horizon. */
  down: number;
  /** Units for one metre at its near parapet. */
  metre: number;
}

/** How far off such a roof is, next to the trees behind it. */
const CLOSE = 0.03;
/** Its far parapet is some ten metres farther back, so all is smaller there. */
const BACK = 0.86;
/** Where something goes that lies straight behind a point at the near parapet. */
export const behind = (x: number, share = 1) =>
  x + (500 - x) * (1 - BACK) * share;

/**
 * Flat roofs next to ours, in front of the trees. We look down on them a little,
 * over the near parapet onto the far one.
 */
export function drawRoofs(view: View, roofs: Roof[]): Place[] {
  const { canvas, lamp, look, horizon, k, darkness, awake } = view;
  const veil = veilFor(view, CLOSE, 150);
  const snowy = (color: Rgb) => blend(color, SNOW, look.white * 0.9);
  const [left, right] = [Math.max(0, -lamp.right), Math.max(0, lamp.right)];
  return roofs.map(({ from, to, down, metre: plain }, i) => {
    const metre = plain * k;
    const color = PLASTER[i % PLASTER.length];
    const y = horizon + down * k;
    const bottom = y + 9 * metre;
    const far = horizon + down * BACK * k;
    const [a, b] = [behind(from), behind(to)];
    const box = (
      x0: number,
      y0: number,
      x1: number,
      y1: number,
      tone: Rgb,
      cover = 1,
    ) => canvas.box(x0, y0, x1, y1, tone, veil, cover);

    fill(
      canvas,
      [
        [a, far],
        [b, far],
        [to, y],
        [from, y],
      ],
      under(snowy(ROOF), lamp, 0.12 + 0.5 * lamp.up, 0.74),
      veil,
    );
    // The inside of the far parapet is turned to us, and so is one at a side.
    const inner = Math.min(y, far + metre * BACK);
    box(a, far, b, inner, under(color, lamp, 0.16 + 0.1 * lamp.up, 0.74));
    const beside = (near: number, back: number, light: number, end: number) =>
      fill(
        canvas,
        [
          [back, far],
          [back, end > y ? end : inner],
          [near, Math.max(y, end)],
          [near, y],
        ],
        under(color, lamp, 0.05 + light * 0.75, 0.62),
        veil,
      );
    // Toward the middle we see the wall outside, at the other end the inside.
    beside(from, a, a > from ? right : left, a > from ? 0 : bottom);
    beside(to, b, b < to ? left : right, b < to ? 0 : bottom);

    const rim = under(snowy(color), lamp, 0.25 + 0.6 * lamp.up, 1.05);
    const thin = 0.13 * metre;
    box(a, far - thin * 0.5, b, far + thin * 0.5, rim);
    for (const [near, back] of [
      [from, a],
      [to, b],
    ])
      stroke(canvas, [near, y, back, far], [thin, thin * BACK], rim, veil);

    // A tank for water stands on it, as on most roofs there.
    const size = 1.1 * metre * BACK;
    const isLeft = hash(look.seed, i, 31) < 0.5;
    const at = isLeft ? a + 1.6 * size : b - 2.6 * size;
    const base = far + metre * BACK * 0.5;
    for (let part = 0; part < 6; part++) {
      const turn = (part + 0.5) / 3 - 1;
      const lit = Math.max(0, turn * lamp.right) * 0.8 + 0.12;
      const tone = under(TANK, lamp, lit + 0.2 * lamp.up, 0.8);
      const x = at + (size * part) / 6;
      box(x, base - 1.15 * size, x + size / 6 + 0.1, base, tone);
    }
    const lid = under(TANK, lamp, 0.3 + 0.5 * lamp.up, 1);
    box(
      at + size * 0.06,
      base - 1.23 * size,
      at + size * 0.94,
      base - 1.13 * size,
      lid,
    );
    box(
      at + size * 0.3,
      base - 1.36 * size,
      at + size * 0.7,
      base - 1.22 * size,
      lid,
    );

    // Its front: the parapet, the edge of the roof, and rooms with windows.
    const front = (open: number) =>
      under(color, lamp, 0.12 + 0.14 * lamp.up, open);
    box(from, y, to, bottom, front(0.62));
    box(from, y, to, y + metre, front(0.82));
    box(
      from - 0.1 * metre,
      y + metre,
      to + 0.1 * metre,
      y + 1.14 * metre,
      front(0.96),
    );
    box(
      from,
      y + 1.14 * metre,
      to,
      y + 1.34 * metre,
      under(color, lamp, 0, 0.4),
      0.7,
    );
    const rooms = Math.max(2, Math.round((to - from) / (3.1 * metre)));
    for (let room = 0; room < rooms; room++) {
      const x = from + ((room + 0.5) / rooms) * (to - from) - 0.62 * metre;
      const top = y + 1.95 * metre;
      box(
        x - 0.08 * metre,
        top - 0.08 * metre,
        x + 1.32 * metre,
        top + 1.32 * metre,
        front(0.86),
      );
      const pane = under(GLASS, lamp, 0.04, 0.62);
      const isLit = hash(look.seed + i, room, 33) < 0.25 + awake;
      const glow = isLit ? Math.min(1, darkness * 1.6) * 0.78 : 0;
      box(x, top, x + 0.6 * metre, top + 1.24 * metre, blend(pane, WARM, glow));
      box(
        x + 0.66 * metre,
        top,
        x + 1.24 * metre,
        top + 1.24 * metre,
        blend(pane, WARM, glow),
      );
    }
    const edge = 0.07 * metre;
    box(from - edge, y - thin * 0.6, to + edge, y + thin * 0.7, rim);
    box(
      from,
      y + thin * 0.7,
      to,
      y + thin * 1.6,
      under(color, lamp, 0, 0.5),
      0.55,
    );
    return {
      kind: "roof",
      from,
      to,
      foot: y - thin * 0.6,
      metre,
      away: CLOSE,
      shade: PLACE_SHADE,
    };
  });
}
