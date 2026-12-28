import type { Rgb, Veil } from "./canvas";
import { blend, under } from "./light";
import {
  fill,
  LENS,
  NEAR_AIR,
  type Near,
  type NearPlace,
  type Words,
} from "./near";
import { stroke } from "./trees";
import { type View, veilFor } from "./view";

/** A part that has straight sides, in units. */
export interface Part {
  from: number;
  to: number;
  top: number;
  foot: number;
}

/**
 * The covered porch of the house next to ours, eight metres off and as high up
 * as we are. Things hang from its beam before a plain wall with a window. It is
 * in the lower right of the picture, or as in a mirror in the lower left.
 */
export interface Porch extends Near {
  beam: Part;
  /** Its two posts, the rail between them, and the bars below that. */
  posts: Part[];
  rail: Part;
  bars: Part[];
  /** Where the wall and what stands before it can be seen between the wood. */
  gaps: Part[];
  /** The wall behind, with the units of a metre there. */
  wall: Part & { metre: number };
  /** The glass between the bars of its window. */
  panes: Part[];
  /** The edge of its floor on our side. */
  floor: number;
}

/** Units of a metre at the beam, which is eight metres off. */
const METRE = 108;
/** Heights in metres next to our eyes. */
const HIGH = {
  ridge: 1.6,
  eave: 1.12,
  beam: 1.09,
  /** The wall and the boards behind the beam go on above it. */
  top: 1.24,
  hang: 0.95,
  rail: -0.52,
  floor: -1.4,
};
/** How far the eave comes out, and how far the wall is behind the beam. */
const OUT = 0.4;
const DEEP = 1.5;

const SNOW: Rgb = [238, 243, 250];
const PLASTER: Rgb = [246, 224, 198];
const WOOD: Rgb = [128, 74, 48];
const TILE: Rgb = [104, 106, 112];
const GLASS: Rgb = [84, 92, 98];

/** Units of a metre so many metres behind the beam. */
const metreAt = (back: number) => LENS / (LENS / METRE + back);

/**
 * It begins with its eave, which reaches out from the wall. A palm at the very
 * edge of the picture may be behind the house, but never a landmark.
 */
export const porch: NearPlace<Porch> = { busy: [590, 880], draw: drawPorch };

/** Draws it on the right side. */
function drawPorch(view: View, words: Words | null): Porch {
  const { canvas, lamp, look, horizon, k } = view;
  const veil = veilFor(view, NEAR_AIR, 150);
  const metre = METRE * k;
  // It begins where the words below end.
  const from = Math.min(724, Math.max(668, (words?.right ?? 0) + 14));
  const to = 1010;
  /** A place on the screen: metres from its left end, up, and behind the beam. */
  const at = (across: number, up: number, back = 0): [number, number] => {
    const near = metreAt(back);
    return [
      500 + ((from - 500) / METRE + across) * near,
      horizon - up * near * k,
    ];
  };
  const wide = (to - from) / METRE;
  const snowy = (color: Rgb) => blend(color, SNOW, look.white * 0.92);
  const box = ({ from, to, top, foot }: Part, color: Rgb, cover = 1) =>
    canvas.box(from, top, to, foot, color, veil, cover);
  const left = Math.max(0, -lamp.right);
  const front = 0.3 + 0.3 * lamp.up;

  // The wall at the back, and the side of the house, which goes on from there.
  const [wallFrom, wallTop] = at(0, HIGH.top, DEEP);
  const wallFoot = at(0, HIGH.floor, DEEP)[1];
  const wall = {
    from: wallFrom,
    to,
    top: wallTop,
    foot: wallFoot,
    metre: metreAt(DEEP) * k,
  };
  const end = DEEP + 1.5;
  const bottom = at(0, HIGH.floor - 1.4)[1];
  fill(
    canvas,
    [
      at(0, HIGH.top, end),
      at(0, HIGH.top, DEEP),
      [wallFrom, bottom],
      [at(0, 0, end)[0], bottom],
    ],
    under(PLASTER, lamp, 0.05 + 0.7 * left, 0.6),
    veil,
  );
  box(wall, under(PLASTER, lamp, front, 0.94));
  // The eave keeps the light from the top of the wall.
  const shade = under(PLASTER, lamp, 0.05, 0.62);
  const dark = at(0, HIGH.hang)[1] + (0.12 + 0.2 * lamp.up) * wall.metre;
  box({ ...wall, foot: dark }, shade, 0.75);
  const panes = drawWindow(view, veil, wall);

  // The floor, its edge, and the wall below it.
  const floor = at(0, HIGH.floor)[1];
  fill(
    canvas,
    [at(0, HIGH.floor, DEEP), [to, wallFoot], [to, floor], [from, floor]],
    under(blend(PLASTER, WOOD, 0.4), lamp, 0.2, 0.62),
    veil,
  );
  fill(
    canvas,
    [
      at(0, HIGH.floor, DEEP),
      [from, floor],
      [from, bottom],
      [wallFrom, bottom],
    ],
    under(PLASTER, lamp, 0.4 * left, 0.4),
    veil,
  );
  box({ from, to, top: floor, foot: bottom }, under(PLASTER, lamp, 0.08, 0.5));
  box(
    { from: from - 4, to, top: floor, foot: floor + 0.12 * metre },
    under(PLASTER, lamp, 0.2, 0.7),
  );

  drawRoof(view, veil, at, wide);

  // Beam, posts and rail are of the same wood.
  const toUs = under(WOOD, lamp, front, 0.86);
  const beam = {
    from: from - 0.12 * METRE,
    to,
    top: at(0, HIGH.beam)[1],
    foot: at(0, HIGH.hang)[1],
  };
  const post = 0.13 * METRE;
  const rail = at(0, HIGH.rail)[1];
  const bar = 0.034 * metre;
  const low = floor - 0.1 * metre;
  const sides = [from, 976 - post];
  const posts = sides.map((x) => ({
    from: x,
    to: x + post,
    top: beam.foot,
    foot: floor,
  }));
  const gap = (sides[1] - sides[0] - post) / 19;
  const bars = [
    ...Array.from({ length: 18 }, (_, i) => sides[0] + post + (i + 1) * gap),
    1000,
  ].map((x) => ({ from: x - bar / 2, to: x + bar / 2, top: rail, foot: low }));
  /** From the right side of each bar or post to the left side of the next. */
  const edges = [...bars, posts[1]]
    .sort((a, b) => a.from - b.from)
    .map(({ from }, i, all): [number, number] => [
      i ? all[i - 1].to : posts[0].to,
      from,
    ]);
  const levels = [
    { from: from - 0.03 * METRE, to, top: rail, foot: rail + 0.075 * metre },
    { from, to, top: rail + 0.2 * metre, foot: rail + 0.235 * metre },
    { from, to, top: low, foot: low + 0.05 * metre },
  ];
  // At its left end the rail goes back to the wall.
  for (const up of [HIGH.rail - 0.03, HIGH.floor + 0.08])
    stroke(
      canvas,
      [...at(0, up), ...at(0, up, DEEP)],
      [0.06 * metre, 0.05 * metre],
      under(WOOD, lamp, 0.1 + 0.6 * left, 0.6),
      veil,
    );
  for (const back of [0.3, 0.6, 0.9, 1.2]) {
    const [x, top] = at(0, HIGH.rail, back);
    const foot = at(0, HIGH.floor + 0.08, back)[1];
    const half = 0.4 * bar;
    box(
      { from: x - half, to: x + half, top, foot },
      under(WOOD, lamp, 0.1, 0.5),
    );
  }
  for (const one of bars) box(one, under(WOOD, lamp, front * 0.8, 0.74));
  for (const one of [...levels, ...posts, beam]) box(one, toUs);
  // Edges that look up, or toward the Sun.
  const edge = under(snowy(blend(WOOD, SNOW, 0.16)), lamp, 0.5, 1.05);
  const thin = 0.022 * metre + 0.03 * metre * look.white;
  box({ ...levels[0], foot: rail + thin }, edge);
  for (const { from, to, top, foot } of posts) {
    const isLeft = lamp.right < 0;
    const x = isLeft ? from : to - 0.03 * METRE;
    box({ from: x, to: x + 0.03 * METRE, top, foot }, edge, 0.5);
  }
  box(
    { ...beam, top: beam.top, foot: beam.top + 0.05 * metre },
    under(WOOD, lamp, 0, 0.4),
    0.7,
  );

  return {
    from,
    to,
    foot: rail,
    metre,
    down: -HIGH.rail,
    high: { from: from - 0.3 * METRE, to, top: at(0, HIGH.ridge)[1] },
    words,
    beam,
    posts,
    rail: levels[0],
    bars: [...levels.slice(1), ...bars],
    gaps: [
      // Beside the first post, above the rail, and between all of the bars.
      {
        from: wallFrom,
        to: from,
        top: at(0, HIGH.eave, end)[1],
        foot: rail,
      },
      { from: posts[0].to, to: posts[1].from, top: beam.foot, foot: rail },
      { from: posts[1].to, to, top: beam.foot, foot: rail },
      ...levels.flatMap((level, i) => {
        const [top, foot] = [level.foot, levels[i + 1]?.top ?? floor];
        return edges.map(([from, to]) => ({ from, to, top, foot }));
      }),
    ],
    wall,
    panes,
    floor,
  };
}

/** A window with a wooden lattice, wide and low. Returns its glass. */
function drawWindow(
  { canvas, lamp, horizon }: View,
  veil: Veil,
  wall: Porch["wall"],
): Part[] {
  const { metre } = wall;
  const box = ({ from, to, top, foot }: Part, color: Rgb) =>
    canvas.box(from, top, to, foot, color, veil);
  const [from, to] = [792, 922];
  const [top, foot] = [horizon - 0.5 * metre, horizon + 0.58 * metre];
  const frame = 0.055 * metre;
  box(
    {
      from: from - frame,
      to: to + frame,
      top: top - frame,
      foot: foot + 1.4 * frame,
    },
    under(WOOD, lamp, 0.24, 0.8),
  );
  const [across, down] = [6, 4];
  const bar = 0.026 * metre;
  const [w, h] = [(to - from) / across, (foot - top) / down];
  const glass = under(GLASS, lamp, 0.1, 0.72);
  const panes = Array.from({ length: across * down }, (_, i) => {
    const [x, y] = [i % across, Math.floor(i / across)];
    // The two halves open in the middle, where the wood is wider.
    return {
      from: from + x * w + (x === across / 2 ? 1.5 * bar : bar / 2),
      to: from + (x + 1) * w - (x === across / 2 - 1 ? 1.5 * bar : bar / 2),
      top: top + y * h + bar / 2,
      foot: top + (y + 1) * h - bar / 2,
    };
  });
  for (const pane of panes) box(pane, glass);
  return panes;
}

/** Its roof of round tiles. We see the slope toward us, and below its left end. */
function drawRoof(
  { canvas, lamp, look, k }: View,
  veil: Veil,
  at: (across: number, up: number, back?: number) => [number, number],
  wide: number,
) {
  const metre = METRE * k;
  const start = -0.3;
  const back = DEEP + 0.1;
  const snow = 0.9 * look.white;
  const lit = 0.18 + 0.7 * lamp.up;
  // From below we see the boards under the end of the eave.
  fill(
    canvas,
    [
      at(start, HIGH.eave, -OUT),
      at(0.4, HIGH.eave, -OUT),
      at(0.4, HIGH.eave, DEEP + 1.5),
      at(start, HIGH.eave, DEEP + 1.7),
    ],
    under(WOOD, lamp, 0.02, 0.42),
    veil,
  );
  const [left, eave] = at(start, HIGH.eave, -OUT);
  canvas.box(
    left + 0.1 * metre,
    eave,
    1010,
    at(0, HIGH.beam)[1] + 1,
    under(WOOD, lamp, 0.02, 0.42),
    veil,
  );
  const ridge = (across: number) => at(across, HIGH.ridge, back);
  const run = back + OUT;
  const hip = 0.75 * run;
  const face = blend(TILE, SNOW, snow);
  fill(
    canvas,
    [
      at(start, HIGH.eave, -OUT),
      at(wide, HIGH.eave, -OUT),
      ridge(wide + 1.4),
      ridge(start + hip),
    ],
    under(face, lamp, lit * 0.4, 0.42 + 0.5 * snow),
    veil,
  );
  // Rows of round tiles run down to the eave, and each ends in a round cap.
  const round = under(face, lamp, lit, 0.96);
  const cap = under(blend(TILE, SNOW, 0.3), lamp, 0.4, 0.96);
  const rows = Math.ceil((wide - start) / 0.2) + 5;
  const starts = Array.from({ length: rows }, (_, i) => start + 0.06 + i * 0.2);
  for (const across of starts) {
    const share = Math.min(1, (across - start) / hip);
    const up = HIGH.eave + (HIGH.ridge - HIGH.eave) * share;
    const [x0, y0] = at(across, HIGH.eave, -OUT);
    const [x1, y1] = at(across, up, -OUT + run * share);
    const half = 0.055 * metre;
    const far = half * (1 - 0.18 * share);
    fill(
      canvas,
      [
        [x0 - half, y0],
        [x0 + half, y0],
        [x1 + far, y1],
        [x1 - far, y1],
      ],
      round,
      veil,
    );
  }
  for (const across of starts) {
    const [x, y] = at(across, HIGH.eave, -OUT);
    const half = 0.056 * metre;
    fill(
      canvas,
      Array.from({ length: 12 }, (_, j): [number, number] => {
        const angle = ((j + 0.5) / 12) * 2 * Math.PI;
        return [x + half * Math.cos(angle), y + half * Math.sin(angle)];
      }),
      cap,
      veil,
    );
  }
  // One row of tiles covers the top, and one runs down to the corner.
  const [x, y] = ridge(start + hip);
  const thick = 0.1 * metre;
  const top = under(face, lamp, lit * 1.1, 1.02);
  stroke(canvas, [left, eave, x, y], [thick, thick], top, veil);
  stroke(canvas, [x, y, 1020, y], [thick, thick], top, veil);
}
