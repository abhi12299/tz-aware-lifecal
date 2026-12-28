import type { Rgb } from "../land/canvas";
import { box, type Paint, type Profile, type Ring } from "./kit";
import { lattice } from "./lattice";
import { block, dim, FRONT, niche, SIDE, tint } from "./parts";
import { arch, ball, both, cap, drum, smooth, spread } from "./shapes";
import type { Drawing } from "./types";

const MARBLE: Rgb = [240, 236, 228];
const GOLD: Rgb = [255, 190, 84];

const turnedBy = (points: Ring): Profile => points.map(([r, y]) => [y, r]);

/** Three round blue roofs, one above the other, on three white terraces. */
export const hallOfPrayer: Drawing = {
  tall: 44,
  wide: 88,
  flood: { color: [255, 226, 190], power: 0.56 },
  draw(m) {
    const white: Paint = { color: MARBLE };
    const tiles: Paint = { color: [70, 108, 184], flood: 1.9 };
    const red: Rgb = [186, 62, 48];
    for (const [half, foot] of [
      [44, 0],
      [37, 2.4],
      [30, 4.8],
    ]) {
      m.turned(0, drum(foot, half, foot + 2.2), { ...white, open: 0.7 });
      // A railing of carved posts.
      m.turned(0, drum(foot + 2.2, half, foot + 3.7), {
        ...white,
        skin: (angle, _y, into) =>
          dim(into, 1 - 0.3 * m.stripe(angle * half, 2.2, 0.35, 0.8)),
      });
    }
    m.fill(
      [
        both([
          [4.6, 0],
          [3.4, 7.4],
        ]),
      ],
      {
        ...white,
        open: 0.98,
        skin: (_x, y, into) => dim(into, 1 - 0.2 * m.stripe(y, 0.9, 0, 0.45)),
      },
    );
    const hall = (foot: number, half: number, top: number) => {
      m.turned(0, drum(foot, half, top), {
        color: red,
        open: 0.6,
        skin: (angle, _y, into) =>
          dim(into, 1 - 0.5 * m.stripe(angle, Math.PI / 12, 0.3, 0.84)),
      });
      // Painted beams under the eaves, blue and green with gold.
      m.turned(0, drum(top - (top - foot) * 0.32, half * 1.02, top), {
        color: [70, 122, 124],
        open: 0.62,
        skin: (angle, y, into) =>
          tint(
            into,
            GOLD,
            0.6 * m.stripe(angle, 0.2, 0, 0.24) +
              0.4 * m.stripe(y - top, 1.6, 0, 0.2),
          ),
      });
    };
    const roof = (eaves: number, half: number, top: number, end: number) => {
      m.turned(
        0,
        [
          [eaves - 0.5, half * 0.97],
          [eaves, half],
        ],
        { ...tiles, open: 0.4 },
      );
      const line = smooth(
        [
          [half, eaves],
          [half * 0.86, eaves + (top - eaves) * 0.24],
          [half * 0.6, eaves + (top - eaves) * 0.58],
          [end, top],
        ],
        5,
      );
      m.turned(0, turnedBy(line), {
        ...tiles,
        skin: (angle, _y, into) =>
          dim(into, 1 - 0.22 * m.stripe(angle, 0.13, 0, 0.4)),
      });
      m.turned(0, drum(eaves - 0.05, half * 1.004, eaves + 0.35), {
        color: GOLD,
        open: 0.6,
      });
    };
    hall(7.2, 12.4, 16.4);
    roof(16.2, 17.4, 21.4, 11);
    hall(21.2, 10.6, 25.2);
    roof(25, 14.6, 29.8, 8.8);
    hall(29.6, 8.4, 33);
    roof(32.8, 12, 41.2, 1);
    m.turned(
      0,
      [
        [40.8, 1.1],
        [41.6, 0.8],
      ],
      { color: GOLD },
    );
    m.turned(0, ball(42.6, 1.3), { color: GOLD });
  },
};

/** Two great pearls on a thin tower that stands on slanted legs. */
export const orientalPearl: Drawing = {
  tall: 468,
  wide: 112,
  flood: { color: [238, 206, 240], power: 0.72 },
  draw(m) {
    const pale: Paint = { color: [214, 208, 202] };
    const pearl: Paint = { color: [206, 92, 134], shine: 0.1 };
    const panes = (angle: number, y: number, into: Rgb) =>
      dim(
        into,
        1 - 0.2 * m.stripe(angle, 0.3, 0, 0.2) - 0.2 * m.stripe(y, 7, 0, 0.2),
      );
    for (const way of [-1, 1])
      m.line(
        [
          [way * 50, 0],
          [way * 13, 78],
        ],
        8.6,
        { ...pale, turn: way * 0.7 },
      );
    m.line(
      [
        [0, 0],
        [0, 80],
      ],
      9,
      { ...pale, open: 0.7 },
    );
    for (const x of [-11, 0, 11])
      m.turned(x, drum(0, 4.6, 286), { ...pale, open: x ? 0.84 : 0.66 });
    m.turned(0, drum(0, 24, 12), { ...pale, open: 0.7 });
    for (const y of [132, 154, 176, 198, 220])
      m.turned(0, ball(y, 8), { ...pearl, color: [206, 178, 190] });
    for (const [y, r] of [
      [93, 26],
      [272, 23],
    ] as [number, number][]) {
      m.turned(0, ball(y, r), { ...pearl, skin: panes });
      m.turned(0, drum(y - r * 0.22, r * 1.03, y + r * 0.02), {
        color: [226, 222, 226],
        skin: (angle) => 0.7 * m.room(Math.floor(angle * 9), Math.round(y), 3),
      });
    }
    m.turned(
      0,
      [
        [290, 7],
        [334, 5],
      ],
      pale,
    );
    m.turned(0, ball(342, 9), { ...pearl, skin: panes });
    m.line(
      [
        [0, 348],
        [0, 400],
      ],
      [6.4, 4.2],
      pale,
    );
    m.line(
      [
        [0, 400],
        [0, 468],
      ],
      [3.4, 1.2],
      pale,
    );
  },
};

/** Eight flared boxes stacked on a sloping foot, like a stem of bamboo. */
export const taipei101: Drawing = {
  tall: 508,
  wide: 70,
  flood: { color: [232, 236, 196], power: 0.42 },
  draw(m) {
    const glass: Paint = { color: [122, 170, 158], shine: 0.14 };
    const trim: Paint = { color: [208, 216, 208] };
    const rooms = (x: number, y: number, into: Rgb) => {
      dim(
        into,
        1 - 0.26 * m.stripe(y, 8.4, 0, 0.4) - 0.16 * m.stripe(x, 9, 0, 0.16),
      );
      return (
        0.7 *
        m.stripe(y, 8.4, 0, 0.6) *
        m.room(Math.floor(x / 9), Math.floor(y / 8.4), 7)
      );
    };
    const part = (y0: number, y1: number, low: number, high: number) => {
      m.fill(
        [
          both([
            [low, y0],
            [high, y1],
          ]),
        ],
        { ...glass, turn: FRONT, skin: rooms },
      );
      // The corner is cut in, which shows as a lit or a dark edge.
      m.fill(
        [
          [
            [low * 0.62, y0],
            [low, y0],
            [high, y1],
            [high * 0.62, y1],
          ],
        ],
        { ...glass, turn: SIDE, skin: rooms },
      );
    };
    part(0, 112, 33, 24);
    m.wall(-25, 106, 25, 114, trim);
    m.turned(-6, ball(100, 5), { color: [222, 200, 130] });
    for (let i = 0; i < 8; i++) {
      const y = 114 + i * 34;
      part(y, y + 33, 20.4, 26);
      m.wall(-27, y + 31, 27, y + 34.6, { ...trim, flood: 2.4 });
      m.wall(-21.6, y + 34.6, 21.6, y + 36, { ...trim, open: 0.36 });
    }
    part(386, 414, 15.6, 14.6);
    m.wall(-16.6, 412, 16.6, 416, trim);
    part(416, 438, 10.6, 9.6);
    m.wall(-11, 436, 11, 440, trim);
    m.turned(
      0,
      [
        [440, 6],
        [450, 5],
        [450, 3.4],
        [492, 2.2],
        [494, 0.8],
        [508, 0.4],
      ],
      { ...trim, flood: 2 },
    );
  },
};

/** An iron tower like the one in Paris, slimmer, in orange and white. */
export const tokyoTower: Drawing = {
  tall: 333,
  wide: 92,
  flood: { color: [255, 178, 96], power: 1 },
  draw(m) {
    const orange: Rgb = [232, 92, 48];
    const white: Rgb = [244, 240, 234];
    const outer = smooth(
      [
        [44, 0],
        [34, 26],
        [25.5, 60],
        [18, 100],
        [12, 150],
        [8.4, 200],
        [5.6, 250],
      ],
      5,
    );
    const inner = smooth(
      [
        [29, 0],
        [21, 26],
        [14, 60],
        [8, 100],
        [3, 138],
        [0, 150],
        [0, 250],
      ],
      5,
    );
    // Bands of colour by height, as the law on aircraft asks.
    const bands: [from: number, to: number, color: Rgb][] = [
      [0, 118, orange],
      [118, 143, white],
      [156, 190, orange],
      [190, 222, white],
      [222, 250, orange],
    ];
    const cutAt = (points: Ring, y: number): number => {
      const next = Math.max(
        1,
        points.findIndex(([, at]) => at >= y),
      );
      const [[a, from], [b, to]] = [points[next - 1], points[next]];
      return a + ((b - a) * (y - from)) / (to - from);
    };
    for (const [from, to, color] of bands) {
      const part = (points: Ring): Ring => [
        [cutAt(points, from), from],
        ...points.filter(([, y]) => y > from && y < to),
        [cutAt(points, to), to],
      ];
      lattice(m, { outer: part(outer), inner: part(inner) }, { color }, 2.6);
    }
    const span: Ring = Array.from({ length: 13 }, (_, i) => {
      const angle = (i / 12) * Math.PI;
      return [23 * Math.cos(angle), 20 + 15 * Math.sin(angle)];
    });
    m.line(span, 2.6, { color: orange, open: 0.7 });
    m.wall(-24, 38, 24, 41.6, { color: orange, open: 0.7 });
    m.wall(-23, 0, 23, 15, { color: [204, 198, 190], open: 0.7 });
    const deck = (y: number, half: number, tall: number) => {
      m.wall(-half, y, half, y + tall, {
        color: white,
        skin: (x, at, into) => {
          const pane = m.stripe(at - y, tall / 2, 0.3, 0.8);
          dim(into, 1 - 0.56 * pane);
          return pane * Math.min(1, m.darkness * 1.4) * 0.8 + 0 * x;
        },
      });
      m.wall(-half, y - 1.4, half, y, { color: white, open: 0.4 });
    };
    deck(143, 15, 13);
    deck(246, 7, 9);
    const mast: [number, number, number, Rgb][] = [
      [255, 280, 3.4, white],
      [280, 298, 2.8, orange],
      [298, 316, 2.2, white],
      [316, 333, 1.6, orange],
    ];
    for (const [from, to, wide, color] of mast)
      m.line(
        [
          [0, from],
          [0, to],
        ],
        [wide, wide * 0.8],
        { color },
      );
  },
};

/** Five dark roofs with wide eaves under a tall bronze spire. */
export const toji: Drawing = {
  tall: 55,
  wide: 22,
  flood: { color: [255, 206, 140], power: 0.5 },
  draw(m) {
    const wood: Paint = { color: [126, 92, 70] };
    const tiles: Paint = { color: [112, 114, 122] };
    m.wall(-7.4, 0, 7.4, 1.2, { color: [184, 178, 166] });
    const floors: [foot: number, half: number, eaves: number][] = [
      [1.2, 4.8, 9.6],
      [9.4, 4.4, 9.1],
      [16, 4.1, 8.7],
      [22.6, 3.8, 8.3],
      [29.2, 3.5, 8.1],
    ];
    floors.forEach(([foot, half, eaves], i) => {
      const under = foot + (i ? 4 : 5.6);
      m.wall(-half, foot, half, under, {
        ...wood,
        open: 0.5,
        skin: (x, y, into) => {
          // White plaster between the posts, a dark door in the middle.
          const isDoor = Math.abs(x) < half * 0.3;
          tint(
            into,
            isDoor ? [70, 48, 40] : [226, 214, 194],
            isDoor ? 0.7 : 0.62 * m.stripe(x + half, half * 0.66, 0.18, 0.86),
          );
          return dim(into, 1 - 0.3 * m.stripe(y - foot, under - foot, 0, 0.14));
        },
      });
      m.wall(-half - 1.2, foot, half + 1.2, foot + 0.9, {
        ...wood,
        open: 0.7,
        skin: (x, _y, into) => dim(into, 1 - 0.4 * m.stripe(x, 1, 0.3, 0.8)),
      });
      // Brackets reach out to carry the eaves, which turn up at the corners.
      m.fill(
        [
          both([
            [half, under - 1.2],
            [eaves * 0.86, under + 0.7],
          ]),
        ],
        { ...wood, open: 0.34 },
      );
      const top = i === 4 ? 39 : under + 3;
      const line = smooth(
        [
          [eaves, under + 1.2],
          [eaves * 0.8, under + 1.3],
          [half * 1.15, under + 2.2 + (i === 4 ? 1.4 : 0)],
          [i === 4 ? 0.8 : half * 0.86, top],
        ],
        4,
      );
      m.fill([both([[eaves * 0.98, under + 0.7], ...line])], {
        ...tiles,
        tilt: 0.45,
        skin: (x, _y, into) => dim(into, 1 - 0.2 * m.stripe(x, 0.7, 0, 0.4)),
      });
      m.wall(-eaves, under + 0.5, eaves, under + 1, { ...wood, open: 0.6 });
    });
    const bronze: Paint = { color: [120, 116, 92] };
    m.turned(
      0,
      [
        [39, 1.1],
        [40.2, 1.1],
        [41, 0.5],
      ],
      bronze,
    );
    m.line(
      [
        [0, 40.6],
        [0, 55],
      ],
      [0.5, 0.26],
      bronze,
    );
    for (let i = 0; i < 9; i++)
      m.wall(
        -1.05 + 0.05 * i,
        42 + i * 0.98,
        1.05 - 0.05 * i,
        42.42 + i * 0.98,
        bronze,
      );
    m.fill(
      [
        both([
          [0.2, 51],
          [0.9, 52.2],
          [0.2, 53.6],
        ]),
      ],
      bronze,
    );
  },
};

/** A red gate that stands in the sea on six legs. */
export const greatTorii: Drawing = {
  tall: 16.6,
  wide: 25,
  isInWater: true,
  isBySea: true,
  flood: { color: [255, 196, 140], power: 0.6 },
  draw(m) {
    const red: Paint = { color: [224, 84, 52] };
    const dark: Paint = { color: [92, 70, 60] };
    // Small legs before and behind each great one, tied to it by rails.
    const small = (x: number, paint: Paint) => {
      m.turned(
        x,
        [
          [-0.4, 0.62],
          [7.4, 0.5],
        ],
        paint,
      );
      m.fill(
        [
          [
            [x - 1.1, 7.4],
            [x + 1.1, 7.4],
            [x + 0.7, 8],
            [x - 0.7, 8],
          ],
        ],
        dark,
      );
    };
    for (const x of [-5.7, 5.7]) {
      const way = Math.sign(x);
      small(x + way * 2.3, { ...red, open: 0.6 });
      for (const y of [2.6, 5.4])
        m.wall(x - 2.9, y, x + 2.9, y + 0.6, { ...red, open: 0.7 });
      m.turned(
        x,
        [
          [-0.4, 1.7],
          [1, 1.5],
          [12.6, 1.15],
        ],
        red,
      );
      small(x - way * 2.3, red);
    }
    m.wall(-8.6, 9.3, 8.6, 10.7, red);
    m.wall(-0.9, 10.7, 0.9, 13.3, red);
    m.wall(-1.2, 10.6, 1.2, 13, { color: [70, 88, 116] });
    m.fill(
      [
        [
          [-1.2, 10.6],
          [1.2, 10.6],
          [1.2, 13],
          [-1.2, 13],
        ],
        [
          [-0.95, 10.85],
          [0.95, 10.85],
          [0.95, 12.75],
          [-0.95, 12.75],
        ],
      ],
      { color: GOLD },
    );
    // The upper beams bend up at both ends, under a roof of bark.
    const bend = (y: number, half: number, rise: number): Ring =>
      Array.from({ length: 21 }, (_, i) => {
        const t = i / 10 - 1;
        return [t * half, y + rise * Math.abs(t) ** 2.2];
      });
    const beam = (y: number, half: number, tall: number, paint: Paint) =>
      m.fill(
        [[...bend(y, half, 1), ...bend(y + tall, half + 0.4, 1).reverse()]],
        paint,
      );
    beam(12.7, 10.6, 1, { ...red, open: 0.62 });
    beam(13.7, 11.4, 1, red);
    beam(14.6, 12, 1, { ...dark, tilt: 0.5 });
  },
};

/** Four glass shafts that end one after the other, crossed by white lines. */
export const bankOfChina: Drawing = {
  tall: 367,
  wide: 58,
  flood: { color: [226, 236, 255], power: 0.3 },
  draw(m) {
    const glass: Paint = { color: [84, 116, 148], shine: 0.2 };
    const line: Paint = { color: [240, 243, 246], flood: 2.6 };
    const rooms = (x: number, y: number, into: Rgb) => {
      dim(into, 1 - 0.2 * m.stripe(y, 8, 0, 0.35));
      return (
        0.6 *
        m.stripe(y, 8, 0, 0.6) *
        m.room(Math.floor(x / 6.5), Math.floor(y / 8), 9)
      );
    };
    const face = (ring: Ring, turn: number) =>
      m.fill([ring], { ...glass, turn, skin: rooms });
    m.wall(-27, 0, 27, 18, { color: [176, 170, 160] });
    // Each shaft is a three sided prism with a slanted top.
    face(
      [
        [0, 18],
        [26, 18],
        [26, 118],
        [0, 146],
      ],
      0.9,
    );
    face(
      [
        [-26, 18],
        [0, 18],
        [0, 206],
        [-26, 178],
      ],
      -0.7,
    );
    face(
      [
        [0, 18],
        [13, 18],
        [13, 232],
        [0, 262],
      ],
      1.3,
    );
    face(
      [
        [-13, 18],
        [0, 18],
        [0, 315],
        [-13, 288],
      ],
      -0.2,
    );
    face(
      [
        [0, 18],
        [10, 18],
        [10, 292],
        [0, 315],
      ],
      0.7,
    );
    const beam = (points: Ring) => m.line(points, 2.2, line);
    for (let y = 18; y < 290; y += 52) {
      const [l, r] = [y < 170 ? -26 : -13, y < 110 ? 26 : y < 220 ? 13 : 10];
      const end = y + 52;
      beam([
        [l, y],
        [0, Math.min(end, 315)],
      ]);
      beam([
        [r, y],
        [0, end],
      ]);
      if (end < 178)
        beam([
          [-26, end],
          [0, y],
        ]);
      if (end < 120)
        beam([
          [26, end],
          [0, y],
        ]);
    }
    for (const points of [
      [
        [-26, 18],
        [-26, 178],
        [0, 206],
      ],
      [
        [26, 18],
        [26, 118],
        [0, 146],
      ],
      [
        [-13, 200],
        [-13, 288],
        [0, 315],
      ],
      [
        [13, 140],
        [13, 232],
        [0, 262],
      ],
      [
        [10, 240],
        [10, 292],
        [0, 315],
      ],
      [
        [0, 18],
        [0, 315],
      ],
    ] as Ring[])
      beam(points);
    for (const [x, foot] of [
      [-5, 304],
      [4, 306],
    ])
      m.line(
        [
          [x, foot],
          [x, x < 0 ? 367 : 352],
        ],
        [2.4, 0.9],
        line,
      );
  },
};

/** A slim needle with round decks, for the top of a hill. */
export const seoulTower: Drawing = {
  tall: 237,
  wide: 40,
  isOnHill: true,
  flood: { color: [206, 226, 255], power: 0.8 },
  draw(m) {
    const pale: Paint = { color: [222, 218, 210] };
    m.wall(-16, -8, 16, 7, { ...pale, open: 0.66 });
    m.turned(
      0,
      [
        [0, 10],
        [18, 7.6],
        [96, 6.6],
      ],
      pale,
    );
    const decks: [y: number, half: number, tall: number][] = [
      [94, 11, 5],
      [101, 16, 7],
      [110, 17, 8],
      [120, 14, 6],
      [128, 10, 7],
    ];
    for (const [y, half, tall] of decks) {
      m.turned(
        0,
        [
          [y - 2, half * 0.7],
          [y, half],
        ],
        { ...pale, open: 0.4 },
      );
      m.turned(0, drum(y, half, y + tall), {
        color: [126, 138, 150],
        skin: (angle) => 0.8 * m.room(Math.floor(angle * 6), Math.round(y), 5),
      });
      m.turned(
        0,
        [
          [y + tall, half * 1.04],
          [y + tall + 1.4, half],
        ],
        pale,
      );
    }
    m.turned(
      0,
      [
        [136, 6],
        [152, 5],
      ],
      pale,
    );
    const bands: Rgb[] = [
      [206, 72, 52],
      [240, 238, 232],
    ];
    for (let i = 0; i < 6; i++)
      m.line(
        [
          [0, 150 + i * 14.5],
          [0, 164.5 + i * 14.5],
        ],
        [4.6 - i * 0.56, 4.2 - i * 0.56],
        { color: bands[i % 2] },
      );
  },
};

/** The tallest of all: thin tubes that end one by one around a needle. */
export const burjKhalifa: Drawing = {
  tall: 828,
  wide: 136,
  flood: { color: [236, 240, 255], power: 0.42 },
  draw(m) {
    const glass: Paint = { color: [186, 200, 212], shine: 0.24 };
    const rooms = (angle: number, y: number, into: Rgb) => {
      dim(
        into,
        1 -
          0.22 * m.stripe(angle, 0.5, 0, 0.3) -
          0.24 * m.stripe(y, 38, 0, 0.12),
      );
      return (
        0.6 *
        m.stripe(y, 12, 0, 0.5) *
        m.room(Math.floor(angle * 4), Math.floor(y / 12), 6)
      );
    };
    // Its three wings step back by turns, so no two edges are level.
    const tubes: [x: number, half: number, top: number][] = [
      [-54, 9, 78],
      [57, 9, 112],
      [-43, 9.5, 158],
      [46, 9.5, 204],
      [-33, 9.5, 262],
      [35, 9.5, 318],
      [-24, 9, 372],
      [25.5, 9, 424],
      [-16, 8.6, 470],
      [17, 8.6, 512],
      [-8.6, 8, 556],
      [9, 8, 584],
    ];
    for (const [x, half, top] of tubes) {
      m.turned(x, drum(0, half, top), { ...glass, skin: rooms });
      m.turned(x, cap(top, half * 0.8, top + 9), { ...glass, open: 0.95 });
    }
    m.turned(
      0,
      [
        [0, 10],
        [560, 9.4],
        [600, 8.4],
      ],
      { ...glass, skin: rooms },
    );
    m.turned(
      0,
      [
        [600, 7],
        [640, 6],
        [640, 4.6],
        [690, 3.8],
        [690, 2.8],
        [750, 2],
        [828, 0.5],
      ],
      glass,
    );
    m.wall(-66, 0, 68, 14, { ...glass, open: 0.6 });
    m.spark(0, 826, 3, [255, 236, 226], 0.8);
  },
};

/** A tall lens of glass with a great arched hole at the top. */
export const kingdomCentre: Drawing = {
  tall: 302,
  wide: 78,
  flood: { color: [206, 214, 255], power: 0.36 },
  draw(m) {
    const glass: Paint = { color: [142, 166, 188], shine: 0.3 };
    const side = smooth(
      [
        [33, 0],
        [35, 60],
        [36, 130],
        [35.4, 210],
        [34, 302],
      ],
      4,
    );
    const rooms = (x: number, y: number, into: Rgb) => {
      dim(into, 1 - 0.16 * m.stripe(y, 9, 0, 0.35));
      return y < 190
        ? 0.7 *
            m.stripe(y, 9, 0, 0.6) *
            m.room(Math.floor(x / 9), Math.floor(y / 9), 5)
        : 0;
    };
    m.wall(-39, 0, 39, 16, { color: [206, 200, 190], open: 0.8 });
    m.fill([both(side)], { ...glass, turn: FRONT, skin: rooms });
    m.fill(
      [
        [
          ...side.map(([x, y]): [number, number] => [x * 0.42, y]),
          ...side.map(([x, y]): [number, number] => [x, y]).reverse(),
        ],
      ],
      { ...glass, turn: 0.8, skin: rooms },
    );
    const hole = both(
      Array.from({ length: 12 }, (_, i): [number, number] => {
        const t = i / 11;
        return [26.5 * Math.sqrt(t), 197 + 96 * t];
      }),
    );
    m.cut([hole]);
    m.line([...hole], 2.6, { color: [226, 232, 238], flood: 3 });
    m.wall(-34, 292, 34, 302, { ...glass, turn: FRONT });
    m.wall(-34, 291, 34, 293, { ...glass, open: 0.4 });
  },
};

/** Two needles through blue sequinned balls, and a bare one beside them. */
export const kuwaitTowers: Drawing = {
  tall: 187,
  wide: 118,
  flood: { color: [226, 236, 255], power: 0.62 },
  draw(m) {
    const pale: Paint = { color: [232, 226, 214] };
    const needle = (x: number, half: number, top: number) =>
      m.turned(
        x,
        smooth(
          [
            [half, 0],
            [half * 0.72, top * 0.3],
            [half * 0.46, top * 0.62],
            [half * 0.2, top * 0.86],
            [0.3, top],
          ],
          4,
        ).map(([r, y]) => [y, r]),
        pale,
      );
    const sphere = (x: number, y: number, r: number) =>
      m.turned(x, ball(y, r), {
        color: [70, 138, 176],
        // Discs of enamel in spirals of blue, green and grey.
        skin: (angle, at, into) => {
          const spiral = angle * 5 + (at - y) * (13 / r);
          tint(into, [104, 178, 166], 0.62 * m.stripe(spiral, 2.6, 0, 0.4));
          tint(
            into,
            [206, 214, 218],
            0.5 * m.stripe(spiral + 1.5, 2.6, 0, 0.24),
          );
        },
      });
    needle(46, 6, 113);
    needle(-36, 9, 147);
    sphere(-36, 78, 17);
    needle(6, 10.4, 187);
    sphere(6, 82, 18);
    m.turned(6, drum(80, 18.4, 84), {
      color: [70, 86, 100],
      skin: (angle) => 0.8 * m.room(Math.floor(angle * 8), 1, 4),
    });
    sphere(6, 123, 10.6);
    m.wall(-58, 0, 59, 3, { ...pale, open: 0.6 });
  },
};

/** White marble on four feet that sweep in and open out again. */
export const azadiTower: Drawing = {
  tall: 45,
  wide: 64,
  flood: { color: [240, 244, 255], power: 0.8 },
  draw(m) {
    const white: Paint = { color: MARBLE };
    const side = smooth(
      [
        [31, 0],
        [24.6, 6.5],
        [18.6, 14],
        [14.4, 23],
        [13, 31],
        [13.6, 38],
        [14.6, 42],
      ],
      5,
    );
    const grooves = (x: number, y: number, into: Rgb) =>
      dim(
        into,
        1 -
          0.16 *
            m.stripe(x * (24 / (12 + 0.4 * Math.max(0, 26 - y))), 3, 0, 0.3),
      );
    m.wall(-32, -0.6, 32, 0.6, { ...white, open: 0.6 });
    m.fill([both(side)], { ...white, turn: FRONT, skin: grooves });
    // The outer flanks look aside.
    for (const way of [-1, 1])
      m.fill(
        [
          [
            ...side.map(([x, y]): [number, number] => [way * x, y]),
            ...side
              .map(([x, y]): [number, number] => [way * (x * 0.62 + 2.4), y])
              .reverse(),
          ],
        ],
        { ...white, turn: way * 0.9, skin: grooves },
      );
    // A pointed arch, and above it a net of ribs that closes to a point.
    m.fill([arch(0, 21, 6, 20, 33.4, "pointed")], { ...white, open: 0.66 });
    for (const x of [-6.4, -3.4, 0, 3.4, 6.4])
      m.line(
        [
          [x, 21 + (7 - Math.abs(x)) * 0.6],
          [x * 0.3, 32],
        ],
        0.5,
        { color: [116, 184, 182] },
      );
    const gate = smooth(
      [
        [13.4, 0],
        [11.4, 7],
        [8.8, 13],
        [5, 18],
        [0, 21.6],
      ],
      4,
    );
    m.fill([both(gate.map(([x, y]) => [x + 1.5, y * 1.045]))], {
      ...white,
      open: 0.9,
    });
    m.fill([both(gate)], { ...white, turn: SIDE, open: 0.5 });
    m.cut([
      [
        ...gate,
        ...gate
          .map(([x, y]): [number, number] => [-x + 2.6 * (x / 13.4), y])
          .reverse(),
      ],
    ]);
    m.wall(-14.8, 41.4, 14.8, 43, white);
    m.fill(
      [
        both([
          [14, 43],
          [11.6, 45],
        ]),
      ],
      { ...white, open: 0.9 },
    );
    for (const x of spread(9, -10.4, 10.4))
      m.fill([box(x - 0.6, 37, x + 0.6, 40)], {
        color: [96, 150, 156],
        open: 0.5,
      });
  },
};

/** Three pyramids in the sand, the middle one still smooth at its top. */
export const pyramids: Drawing = {
  tall: 139,
  wide: 420,
  room: 340,
  isInSand: true,
  draw(m) {
    const stone: Rgb = [226, 188, 128];
    const pyramid = (
      x: number,
      foot: number,
      half: number,
      tall: number,
      blunt: number,
      casing: number,
    ) => {
      // The corner toward us parts the light side from the dark one.
      const edge = x + half * 0.26;
      const top = foot + tall;
      const skin = (px: number, y: number, into: Rgb) => {
        const high = (y - foot) / tall;
        const wander =
          0.02 * Math.sin(px * 0.21) + 0.014 * Math.sin(px * 0.53 + 2);
        if (casing && high > casing + wander)
          return tint(into, [246, 226, 190], 0.6);
        return dim(
          into,
          0.95 -
            0.16 * m.stripe(y, 3.4, 0, 0.4) -
            0.07 * m.stripe(px + 5 * Math.sin(y), 5, 0, 0.3),
        );
      };
      const paint: Paint = { color: stone, skin, tilt: 0.5 };
      const [a, b] = [x - blunt, x + blunt];
      m.fill(
        [
          [
            [x - half, foot],
            [edge, foot - half * 0.045],
            [b, top],
            [a, top],
          ],
        ],
        { ...paint, turn: -0.62 },
      );
      m.fill(
        [
          [
            [edge, foot - half * 0.045],
            [x + half, foot],
            [b, top],
          ],
        ],
        { ...paint, turn: 1 },
      );
    };
    pyramid(108, 4, 112, 130, 4, 0);
    pyramid(-14, 8, 106, 131, 0.6, 0.76);
    pyramid(-132, 0, 56, 62, 1.4, 0);
    for (const [x, half, tall] of [
      [-196, 16, 17],
      [-168, 15, 14],
    ])
      pyramid(x, -3, half, tall, 2.4, 0);
  },
};

/** One tall square minaret at the edge of the sea, over a green roof. */
export const hassanMosque: Drawing = {
  tall: 200,
  wide: 190,
  isInWater: true,
  flood: { color: [255, 224, 176], power: 0.8 },
  draw(m) {
    const stone: Paint = { color: [236, 216, 180] };
    const green: Rgb = [66, 140, 116];
    m.wall(-94, 0, 96, 7, { ...stone, open: 0.62 });
    // The hall, with tall doors and its roof of green tiles.
    m.wall(-36, 7, 92, 42, { ...stone, turn: FRONT, open: 0.8 });
    for (const x of spread(7, -18, 82)) {
      niche(m, x, 11, [7, 25, 34], { ...stone, open: 0.6 }, "pointed");
      niche(
        m,
        x,
        7,
        [7, 20, 28],
        { color: [104, 128, 112], open: 0.5 },
        "pointed",
      );
    }
    m.wall(-37, 41, 93, 44, stone);
    m.fill(
      [
        [
          [-36, 44],
          [92, 44],
          [80, 56],
          [-24, 56],
        ],
      ],
      {
        color: green,
        tilt: 0.6,
        skin: (x, _y, into) => dim(into, 1 - 0.18 * m.stripe(x, 4, 0, 0.4)),
      },
    );
    m.wall(-14, 55, 70, 62, stone);
    m.fill(
      [
        [
          [-15, 62],
          [71, 62],
          [63, 69],
          [-7, 69],
        ],
      ],
      { color: green, tilt: 0.6 },
    );
    const carved = (x: number, y: number, into: Rgb) => {
      // Tall blind arches with a net of carved stone, and a green band on top.
      if (y > 146) return tint(into, green, 0.66 * m.stripe(x + y, 4, 0, 0.55));
      const panel =
        m.stripe(y - 20, 63, 0.12, 0.86) * m.stripe(x + 62.5, 12.5, 0.16, 0.84);
      return dim(into, 1 - panel * (0.16 + 0.2 * m.stripe(x + y, 5, 0, 0.4)));
    };
    block(m, [-75, 0, -50, 152], 8, { ...stone, skin: carved });
    m.wall(-76.4, 151, -48.6, 155, stone);
    m.wall(-50, 151, -41, 155, { ...stone, turn: SIDE });
    for (const x of spread(6, -74.4, -51))
      m.fill(
        [
          both(
            [
              [1.9, 155],
              [1.9, 157],
              [0.2, 160],
            ],
            x,
          ),
        ],
        stone,
      );
    block(m, [-68, 155, -56, 181], 4, {
      ...stone,
      skin: (x, y, into) =>
        tint(
          into,
          green,
          0.5 * m.stripe(x + y, 3.4, 0, 0.5) * m.stripe(y - 155, 26, 0.2, 0.8),
        ),
    });
    m.fill(
      [
        both(
          [
            [7.4, 181],
            [0.6, 189],
          ],
          -61,
        ),
      ],
      { color: green, tilt: 0.4 },
    );
    for (const [y, r] of [
      [190.6, 2],
      [194, 1.5],
      [196.8, 1.1],
    ])
      m.turned(-61, ball(y, r), { color: GOLD });
    m.line(
      [
        [-61, 188],
        [-61, 200],
      ],
      0.6,
      { color: GOLD },
    );
  },
};

/** Smooth trunks as thick as houses, with all their branches at the top. */
export const baobabs: Drawing = {
  tall: 30,
  wide: 74,
  draw(m) {
    const bark: Paint = { color: [190, 148, 128] };
    const tree = (x: number, by: number, seed: number, paint: Paint) => {
      const at = (dx: number, y: number): [number, number] => [
        x + dx * by,
        y * by,
      ];
      m.turned(
        x,
        smooth(
          [
            [2.5, 0],
            [1.95, 2.4],
            [1.85, 9],
            [1.75, 17],
            [1.45, 22.6],
            [1, 24.4],
          ],
          4,
        ).map(([r, y]) => [y * by, r * by]),
        {
          ...paint,
          skin: (angle, y, into) =>
            dim(
              into,
              1 - 0.1 * m.stripe(angle + 0.05 * Math.sin(y), 0.5, 0, 0.3),
            ),
        },
      );
      // Short thick arms, nearly level, with flat clouds of leaves.
      const arms: [dx: number, y: number][] = [
        [-7.4, 26.6],
        [-5, 28.4],
        [-2, 29],
        [1.6, 29.2],
        [4.8, 28],
        [7, 26.4],
        [-6, 25],
        [5.8, 24.8],
      ];
      arms.forEach(([dx, y], i) => {
        const wide = dx * (0.9 + 0.2 * Math.sin(seed + i * 2));
        m.line(
          smooth([at(0, 21.6), at(wide * 0.45, y - 2.6), at(wide, y)], 4),
          [1.15 * by, 0.34 * by],
          paint,
        );
        m.line(
          [at(wide * 0.6, y - 1.7), at(wide * 0.8, y + 0.7)],
          [0.5 * by, 0.2 * by],
          paint,
        );
      });
      arms.forEach(([dx, y], i) => {
        const wide = dx * (0.9 + 0.2 * Math.sin(seed + i * 2));
        const [cx, cy] = at(wide, y);
        const half = (2.1 + 0.6 * Math.sin(seed + i)) * by;
        m.turned(cx, cap(cy - 0.5 * by, half, cy + 1.3 * by), {
          color: [116, 138, 78],
        });
      });
    };
    tree(-31, 0.56, 1, { ...bark, open: 0.74 });
    tree(24, 0.62, 2, { ...bark, open: 0.76 });
    tree(5, 0.8, 5, { ...bark, open: 0.8 });
    tree(-17, 1, 3, bark);
    tree(33, 0.92, 7, bark);
  },
};

/** A wall of clay with three towers, all set with rows of wooden beams. */
export const djenneMosque: Drawing = {
  tall: 19,
  wide: 62,
  draw(m) {
    const clay: Paint = { color: [214, 162, 112] };
    const sticks = (from: number, to: number, y: number, count: number) => {
      for (const x of spread(count, from, to)) {
        m.line(
          [
            [x, y],
            [x + 0.1, y],
          ],
          0.34,
          { color: [112, 78, 56] },
        );
        m.fill(
          [
            [
              [x - 0.14, y - 0.2],
              [x + 0.2, y - 0.2],
              [x + 0.6, y - 1.2],
              [x + 0.3, y - 1.2],
            ],
          ],
          { ...clay, open: 0.5 },
        );
      }
    };
    m.wall(-31, 0, 31, 3, { ...clay, open: 0.7 });
    m.fill(
      [
        both([
          [4.6, 0],
          [3.4, 3],
        ]),
      ],
      {
        ...clay,
        tilt: 0.4,
        skin: (_x, y, into) => dim(into, 1 - 0.2 * m.stripe(y, 0.6, 0, 0.45)),
      },
    );
    m.wall(-28, 3, 28, 11, clay);
    const peg = (x: number, half: number, top: number) =>
      m.turned(
        x,
        smooth(
          [
            [half, 3],
            [half * 0.92, 8],
            [half * 0.9, top - 2.4],
            [half * 0.5, top - 0.8],
            [0.1, top],
          ],
          4,
        ).map(([r, y]) => [y, r]),
        clay,
      );
    for (const x of spread(17, -27.4, 27.4))
      if (Math.abs(x) > 2 && Math.abs(Math.abs(x) - 17.2) > 2)
        peg(x, 0.62, 12.6);
    for (const y of [5.4, 8.6]) sticks(-26, 26, y, 24);
    for (const [x, half, top] of [
      [-17.2, 3.1, 15.4],
      [0, 3.7, 17.6],
      [17.2, 3.1, 15.4],
    ] as [number, number, number][]) {
      m.fill(
        [
          both(
            [
              [half * 1.06, 3],
              [half * 0.86, top - 2],
            ],
            x,
          ),
        ],
        { ...clay, turn: FRONT },
      );
      m.fill(
        [
          [
            [x + half * 0.4, 3],
            [x + half * 1.06, 3],
            [x + half * 0.86, top - 2],
            [x + half * 0.3, top - 2],
          ],
        ],
        { ...clay, turn: SIDE },
      );
      for (const dx of [-0.62, 0, 0.62]) {
        m.fill([box(x + dx * half - 0.3, 4.4, x + dx * half + 0.3, top - 5)], {
          ...clay,
          open: 0.44,
        });
        peg(x + dx * half * 1.24, 0.5, top - 0.6);
      }
      for (const y of [7, 9.8, 12.4])
        if (y < top - 2) sticks(x - half * 0.74, x + half * 0.74, y, 5);
      m.turned(
        x,
        smooth(
          [
            [half * 0.6, top - 2.2],
            [half * 0.44, top - 0.6],
            [0.24, top + 0.9],
          ],
          4,
        ).map(([r, y]) => [y, r]),
        clay,
      );
      m.turned(x, ball(top + 1.1, 0.34), { color: MARBLE });
    }
  },
};
