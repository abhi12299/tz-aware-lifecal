import type { Rgb } from "../land/canvas";
import { box, type Mason, type Paint, type Profile, type Ring } from "./kit";
import { chhatri, dim, FRONT, ledge, niche, SIDE, tint } from "./parts";
import { ball, both, cap, drum, onion, smooth, spread } from "./shapes";
import type { Drawing } from "./types";

const MARBLE: Rgb = [240, 236, 228];
const GOLD: Rgb = [255, 190, 84];

/** Three white domes on a red hall, between tall red minarets. */
export const badshahiMosque: Drawing = {
  tall: 54,
  wide: 138,
  room: 232,
  flood: { color: [255, 220, 176], power: 0.7 },
  draw(m) {
    const red: Paint = { color: [198, 112, 88] };
    const white: Paint = { color: MARBLE };
    const minaret = (x: number) => {
      m.turned(
        x,
        [
          [0, 4],
          [42, 3],
        ],
        {
          ...red,
          skin: (angle, y, into) =>
            dim(
              into,
              1 -
                0.14 * m.stripe(angle, 0.52, 0, 0.3) -
                0.1 * m.stripe(y, 14, 0, 0.06),
            ),
        },
      );
      for (const y of [15, 29, 42])
        m.turned(
          x,
          [
            [y - 1.4, 3.3],
            [y, 4.5],
            [y + 1, 4.5],
          ],
          { ...red, open: 0.7 },
        );
      chhatri(m, x, 43, 6, 11, white);
    };
    for (const x of [-64, 64]) minaret(x);
    m.wall(-42, 0, 42, 15, red);
    for (const way of [-1, 1])
      for (const x of spread(5, 14.6, 38)) {
        niche(m, x * way, 4.4, [0, 7.4, 10.8], { ...white, open: 0.5 });
        niche(m, x * way, 3.6, [0, 6.8, 9.8], { ...red, open: 0.26 });
      }
    ledge(m, [-42.5, 42.5], 14.4, 0.7, white);
    for (const x of [-42, 42]) {
      m.turned(
        x,
        [
          [0, 1.8],
          [18, 1.6],
        ],
        red,
      );
      chhatri(m, x, 18, 4.4, 7, white);
    }
    const dome = (x: number, foot: number, half: number, top: number) => {
      m.turned(x, drum(14, half * 0.93, foot), white);
      m.turned(x, onion(foot, half * 0.92, half, top), white);
      m.line(
        [
          [x, top - 0.6],
          [x, top + half * 0.42],
        ],
        0.5,
        { color: GOLD },
      );
    };
    for (const x of [-25, 25]) dome(x, 18.4, 8.3, 33.6);
    dome(0, 24.4, 10.8, 44.4);
    m.wall(-11.4, 0, 11.4, 26, red);
    m.fill([box(-9.6, 0, 9.6, 23.6), box(-8.9, 0, 8.9, 22.9)], {
      ...white,
      open: 0.8,
    });
    niche(m, 0, 15, [0, 13.4, 20.4], { ...red, open: 0.52 });
    niche(m, 0, 7.6, [0, 7, 11], { ...white, open: 0.4 });
    for (const x of [-11.4, 11.4]) {
      m.turned(
        x,
        [
          [0, 1.3],
          [28, 1.1],
        ],
        red,
      );
      chhatri(m, x, 28, 3.2, 5, white);
    }
  },
};

/** A great white tent of concrete between four pencils. */
export const faisalMosque: Drawing = {
  tall: 88,
  wide: 82,
  flood: { color: [226, 236, 255], power: 0.7 },
  draw(m) {
    const white: Paint = { color: [238, 238, 234] };
    const pencil = (x: number, by: number, paint: Paint) => {
      m.wall(x - 1.9 * by, 0, x + 1.9 * by, 64 * by, paint);
      m.wall(x + 0.5 * by, 0, x + 1.9 * by, 64 * by, { ...paint, turn: 0.9 });
      m.wall(x - 2.3 * by, 58 * by, x + 2.3 * by, 64.6 * by, {
        ...paint,
        open: 0.7,
      });
      m.fill(
        [
          [
            [x - 1.7 * by, 64 * by],
            [x + 1.7 * by, 64 * by],
            [x + 0.25, 88 * by],
            [x - 0.25, 88 * by],
          ],
        ],
        paint,
      );
    };
    for (const x of [-30, 30]) pencil(x, 0.92, { ...white, open: 0.74 });
    // Its roof folds down from the peak in slanted faces.
    const peak: [number, number] = [0, 40];
    m.fill([[[-36, 1], [-23, 11.5], peak, [-7, 1]]], {
      ...white,
      turn: -0.9,
      tilt: 0.5,
    });
    m.fill([[[36, 1], [23, 11.5], peak, [7, 1]]], {
      ...white,
      turn: 0.9,
      tilt: 0.5,
    });
    m.fill([[[-24, 1], [-9, 22], peak, [9, 22], [24, 1]]], {
      ...white,
      tilt: 0.1,
      open: 0.66,
    });
    m.fill(
      [
        [
          [-20.5, 1],
          [0, 24.6],
          [20.5, 1],
        ],
      ],
      {
        color: [96, 110, 122],
        shine: 0.22,
        skin: (x, y, into) => {
          dim(
            into,
            1 - 0.3 * m.stripe(x, 4.1, 0, 0.22) - 0.2 * m.stripe(y, 4, 0, 0.2),
          );
          return 0.5 * m.room(Math.floor(x / 4.1), Math.floor(y / 4), 8);
        },
      },
    );
    m.line([[-24, 1], [0, 28.8], peak], 1, white);
    m.line(
      [
        [24, 1],
        [0, 28.8],
      ],
      1,
      white,
    );
    m.line([[-36, 1.4], [-23, 11.8], peak], 0.8, white);
    m.line([[36, 1.4], [23, 11.8], peak], 0.8, white);
    m.line([peak, [0, 45]], 0.5, { color: GOLD });
    for (const x of [-38, 38]) pencil(x, 1, white);
    m.wall(-41, 0, 41, 1.4, { ...white, open: 0.7 });
  },
};

/** Drums and blocks of bare concrete, cut open by great circles and triangles. */
export const dhakaParliament: Drawing = {
  tall: 47,
  wide: 116,
  room: 230,
  isInWater: true,
  flood: { color: [255, 214, 160], power: 0.42 },
  draw(m) {
    const concrete: Rgb = [190, 186, 176];
    const skin = (_: number, y: number, into: Rgb) =>
      tint(into, [236, 232, 222], 0.6 * m.stripe(y, 4.8, 0, 0.14));
    const plain: Paint = { color: concrete, skin };
    const hole: Paint = {
      color: [112, 104, 96],
      open: 0.3,
      glow: [255, 190, 110],
      skin: () => 0.42 * Math.min(1, m.darkness * 1.4),
    };
    const circle = (x: number, y: number, r: number): Ring =>
      Array.from({ length: 28 }, (_, i) => [
        x + r * Math.cos((i / 14) * Math.PI),
        y + r * Math.sin((i / 14) * Math.PI),
      ]);
    // The high middle, set back.
    m.fill(
      [
        [
          [-25, 26],
          [-25, 41],
          [-17, 47],
          [17, 47],
          [25, 41],
          [25, 26],
        ],
      ],
      { ...plain, open: 0.78 },
    );
    for (const x of spread(6, -18, 18))
      m.fill([box(x - 1.3, 37.4, x + 1.3, 43)], hole);
    for (const way of [-1, 1]) {
      const at = (from: number, to: number): [number, number] =>
        way > 0 ? [from, to] : [-to, -from];
      const [a, b] = at(38, 58);
      m.wall(a, 0, b, 33.5, { ...plain, turn: way * 0.5 });
      m.fill(
        [
          [
            [way * 41.5, 7],
            [way * 54.5, 7],
            [way * 48, 27.5],
          ],
        ],
        hole,
      );
      const [c, d] = at(33, 39);
      m.wall(c, 0, d, 31, { ...plain, open: 0.5 });
      m.turned(way * 26.5, drum(0, 9, 33.5), plain);
      m.fill([circle(way * 26.5, 18, 6.4)], hole);
    }
    m.wall(-15, 0, 15, 31, { ...plain, turn: FRONT * 0.4 });
    for (const x of [-15, 15]) m.turned(x, drum(0, 4.4, 34.5), plain);
    m.fill([box(-2.1, 3, 2.1, 27)], hole);
    for (const x of [-7.2, 7.2])
      m.fill([circle(x, 20.5, 3.4), circle(x, 9.5, 3.4)], hole);
    m.wall(-58, 0, 58, 1.6, { color: [176, 104, 82], open: 0.7 });
  },
};

/** A white dome on three terraces, with painted eyes under a gilded spire. */
export const boudhanath: Drawing = {
  tall: 36,
  wide: 84,
  room: 222,
  flood: { color: [255, 224, 176], power: 0.5 },
  draw(m) {
    const white: Paint = { color: [246, 243, 236] };
    const gold: Paint = { color: GOLD };
    const tiers: [half: number, foot: number, top: number][] = [
      [42, 0, 3],
      [35, 3, 5.9],
      [28, 5.9, 8.6],
    ];
    for (const [half, foot, top] of tiers) {
      m.wall(-half, foot, half, top, {
        ...white,
        skin: (x, y, into) =>
          dim(
            into,
            1 -
              0.22 *
                m.stripe(x, 3.2, 0.3, 0.7) *
                m.stripe(y - foot, top - foot, 0.2, 0.7),
          ),
      });
      // Its corners step back, so the middle stands out.
      m.wall(-half * 0.62, foot, half * 0.62, top, {
        ...white,
        open: 0.95,
        skin: (x, y, into) =>
          dim(
            into,
            1 -
              0.2 *
                m.stripe(x, 3.2, 0.3, 0.7) *
                m.stripe(y - foot, top - foot, 0.2, 0.7),
          ),
      });
      m.wall(-half, top - 0.35, half, top + 0.1, { ...white, tilt: 0.8 });
    }
    m.turned(
      0,
      [
        [8.6, 19.4],
        [9.6, 19.4],
      ],
      { ...white, open: 0.7 },
    );
    const dome: Profile = Array.from({ length: 13 }, (_, i) => {
      const angle = ((i / 12) * Math.PI) / 2;
      return [
        9.6 + 10.6 * Math.sin(angle),
        18.8 * Math.max(0.05, Math.cos(angle)) ** 0.86,
      ];
    });
    m.turned(0, dome, white);
    m.wall(-3.4, 19.4, 3.4, 25, gold);
    m.wall(-3.9, 24.6, 3.9, 25.5, { ...gold, tilt: 0.5 });
    // Calm eyes, half closed, that look out over the city.
    for (const x of [-1.55, 1.55]) {
      m.fill(
        [
          smooth(
            [
              [x - 1.2, 22.5],
              [x, 22.75],
              [x + 1.2, 22.5],
              [x, 21.95],
              [x - 1.2, 22.5],
            ],
            4,
          ),
        ],
        { color: [250, 248, 240], open: 1 },
      );
      m.wall(x - 0.42, 22.05, x + 0.42, 22.72, { color: [58, 76, 118] });
      m.line(
        smooth(
          [
            [x - 1.35, 22.45],
            [x, 22.85],
            [x + 1.35, 22.45],
          ],
          4,
        ),
        0.26,
        { color: [66, 60, 74] },
      );
      m.line(
        smooth(
          [
            [x - 1.3, 23.5],
            [x, 23.95],
            [x + 1.3, 23.5],
          ],
          4,
        ),
        0.2,
        { color: [96, 74, 60] },
      );
    }
    m.line(
      smooth(
        [
          [0, 22],
          [0.25, 21.4],
          [-0.1, 20.9],
          [0.2, 20.6],
        ],
        4,
      ),
      0.2,
      { color: [96, 80, 92] },
    );
    // Thirteen steps to the canopy.
    m.fill(
      [
        both([
          [2.9, 25.5],
          [1.15, 32],
        ]),
      ],
      {
        ...gold,
        skin: (_x, y, into) =>
          dim(into, 1 - 0.34 * m.stripe(y - 25.5, 0.5, 0, 0.34)),
      },
    );
    m.turned(
      0,
      [
        [32, 1.9],
        [32.6, 1.9],
        [33.2, 1.2],
      ],
      gold,
    );
    m.turned(
      0,
      [
        [33.2, 0.7],
        [34, 0.9],
        [36, 0.05],
      ],
      gold,
    );
    // Strings of flags, only as thin lines of soft colour.
    const flags: Rgb[] = [
      [96, 132, 190],
      [240, 238, 232],
      [206, 96, 84],
      [104, 158, 112],
      [236, 200, 104],
    ];
    for (const [i, x] of [-38, -26, 26, 38].entries()) {
      const rope = smooth(
        [
          [0, 33],
          [x * 0.5, 19.8 + 1.6 * (i % 2)],
          [x, 8 - Math.abs(x) * 0.1],
        ],
        10,
      );
      for (let k = 0; k + 1 < rope.length; k++)
        m.line([rope[k], rope[k + 1]], 0.42, { color: flags[k % 5] });
    }
  },
};

/** One bell of gold that draws out to a needle, with small ones at its foot. */
export const shwedagon: Drawing = {
  tall: 105,
  wide: 108,
  flood: { color: [255, 206, 112], power: 1 },
  draw(m) {
    const gold: Paint = { color: GOLD };
    const small = (x: number, tall: number) => {
      m.turned(
        x,
        [
          [6, tall * 0.34],
          [6 + tall * 0.16, tall * 0.3],
          [6 + tall * 0.34, tall * 0.19],
          [6 + tall * 0.52, tall * 0.13],
          [6 + tall * 0.74, tall * 0.05],
          [6 + tall, 0.12],
        ],
        gold,
      );
    };
    m.wall(-54, 0, 54, 6, {
      color: MARBLE,
      skin: (x, _y, into) => dim(into, 1 - 0.16 * m.stripe(x, 5, 0.2, 0.7)),
    });
    for (const x of spread(8, -46, 46)) small(x, 14);
    const body: Profile = [
      [6, 38],
      [10, 37],
      [10, 33],
      [14, 32],
      [14, 28.6],
      [18, 27.6],
      [18, 24.8],
      [22, 23.6],
      [22, 21.4],
      [26, 20.4],
      [26, 19],
      [30, 18.4],
      ...smooth(
        [
          [17.4, 30],
          [16.4, 33],
          [15.8, 38],
          [14.6, 43],
          [11.2, 47.4],
          [8.6, 50],
        ],
        4,
      ).map(([r, y]): [number, number] => [y, r]),
      ...smooth(
        [
          [7.6, 50],
          [7.8, 52],
          [6.2, 57],
          [5, 61],
        ],
        3,
      ).map(([r, y]): [number, number] => [y, r]),
      ...smooth(
        [
          [5.6, 62],
          [4.6, 66],
          [3.6, 69],
          [4.2, 73],
          [3.7, 79],
          [2.2, 85],
          [1.2, 88],
        ],
        4,
      ).map(([r, y]): [number, number] => [y, r]),
    ];
    m.turned(0, body, {
      ...gold,
      skin: (angle, y, into) => {
        if (y < 30) return dim(into, 1 - 0.16 * m.stripe(angle, 0.26, 0, 0.35));
        const ring = (y > 50 && y < 66) || (y > 33 && y < 35) ? 0.24 : 0;
        return dim(into, 1 - ring * m.stripe(y, 2, 0, 0.42));
      },
    });
    m.turned(
      0,
      [
        [88, 2.6],
        [91, 2.2],
        [94, 1.6],
        [97, 1],
      ],
      {
        ...gold,
        skin: (_a, y, into) => dim(into, 1 - 0.3 * m.stripe(y, 1.5, 0, 0.4)),
      },
    );
    m.line(
      [
        [0, 96],
        [0, 105],
      ],
      [0.9, 0.3],
      gold,
    );
    for (const x of spread(9, -50, 50)) small(x, Math.abs(x) < 6 ? 17 : 12);
  },
};

const prang = (
  m: Mason,
  x: number,
  foot: number,
  half: number,
  top: number,
  paint: Paint,
) => {
  const tall = top - foot;
  const line = smooth(
    [
      [half, 0],
      [half * 0.98, 0.18],
      [half * 0.86, 0.46],
      [half * 0.66, 0.72],
      [half * 0.38, 0.92],
      [half * 0.1, 1],
    ],
    4,
  );
  m.turned(
    x,
    line.map(([r, t]) => [foot + t * tall, r]),
    {
      ...paint,
      skin: (angle, y, into) => {
        dim(
          into,
          1 -
            0.24 * m.stripe(angle, 0.38, 0, 0.36) -
            0.26 * m.stripe(y - foot, tall / 11, 0, 0.3),
        );
        return undefined;
      },
    },
  );
  m.line(
    [
      [x, top - 0.4],
      [x, top + tall * 0.11],
    ],
    half * 0.14,
    { color: [206, 190, 140] },
  );
  for (const way of [-1, 1])
    m.line(
      [
        [x, top + tall * 0.03],
        [x + way * half * 0.2, top + tall * 0.08],
      ],
      half * 0.08,
      { color: [206, 190, 140] },
    );
};

/** A steep ribbed tower over the river, with a small copy at each corner. */
export const watArun: Drawing = {
  tall: 76,
  wide: 74,
  isInWater: true,
  flood: { color: [255, 210, 130], power: 0.8 },
  draw(m) {
    const stone: Paint = { color: [232, 224, 210] };
    const speck = (x: number, y: number, into: Rgb) => {
      dim(
        into,
        1 - 0.2 * m.stripe(x, 2.4, 0, 0.4) - 0.16 * m.stripe(y, 2.2, 0, 0.35),
      );
      return tint(
        into,
        [132, 168, 160],
        0.22 * m.stripe(x + 0.7 * y, 3.1, 0, 0.4),
      );
    };
    for (const x of [-22, 22]) prang(m, x, 6, 4.2, 27, { ...stone, open: 0.7 });
    m.wall(-36, 0, 36, 3, { ...stone, open: 0.76 });
    // Terraces that lean inward, each with a rim.
    const tiers: [y0: number, y1: number, low: number, high: number][] = [
      [3, 12, 24, 20],
      [12, 22, 18, 14.6],
      [22, 33, 13, 10],
      [33, 40, 9, 7.8],
    ];
    for (const [y0, y1, low, high] of tiers) {
      m.fill(
        [
          both([
            [low, y0],
            [high, y1],
          ]),
        ],
        { ...stone, skin: speck },
      );
      m.wall(-high - 1, y1 - 0.8, high + 1, y1 + 0.5, stone);
      m.wall(-high - 0.6, y1 - 1.6, high + 0.6, y1 - 0.8, {
        ...stone,
        open: 0.4,
      });
    }
    // Very steep stairs in the middle, and niches above them.
    m.fill(
      [
        both([
          [3.4, 3],
          [2, 33],
        ]),
      ],
      {
        ...stone,
        open: 0.98,
        skin: (_x, y, into) => dim(into, 1 - 0.24 * m.stripe(y, 1.6, 0, 0.45)),
      },
    );
    niche(m, 0, 3.4, [33.5, 37, 39.5], { ...stone, open: 0.3 });
    prang(m, 0, 40, 7.4, 70, stone);
    for (const x of [-32, 32]) {
      m.fill(
        [
          both(
            [
              [5.6, 0],
              [4.4, 8],
            ],
            x,
          ),
        ],
        { ...stone, skin: speck },
      );
      prang(m, x, 8, 4.4, 30, stone);
    }
  },
};

const lotusTower = (
  m: Mason,
  x: number,
  foot: number,
  half: number,
  top: number,
  paint: Paint,
) => {
  const tall = top - foot;
  m.turned(
    x,
    [
      [foot, half * 1.12],
      [foot + tall * 0.2, half * 1.06],
    ],
    paint,
  );
  const line = smooth(
    [
      [half * 1.02, 0.2],
      [half * 1.04, 0.36],
      [half * 0.92, 0.54],
      [half * 0.7, 0.72],
      [half * 0.4, 0.88],
      [half * 0.08, 1],
    ],
    4,
  );
  m.turned(
    x,
    line.map(([r, t]) => [foot + t * tall, r]),
    {
      ...paint,
      // Eight tiers, each edged with stone flames.
      skin: (angle, y, into) =>
        dim(
          into,
          1 -
            0.34 * m.stripe(y - foot, tall / 9, 0, 0.32) -
            0.16 * m.stripe(angle, 0.44, 0, 0.35),
        ),
    },
  );
};

/** Five towers like lotus buds above long pillared galleries. */
export const angkorWat: Drawing = {
  tall: 65,
  wide: 184,
  room: 250,
  isInWater: true,
  draw(m) {
    const stone: Paint = { color: [172, 162, 144] };
    const pillars = (from: number, y0: number, y1: number, open: number) => {
      m.wall(-from, y0, from, y1, {
        ...stone,
        open,
        skin: (x, y, into) =>
          dim(
            into,
            1 -
              0.52 *
                m.stripe(x, 3, 0.3, 0.72) *
                m.stripe(y - y0, y1 - y0, 0.12, 0.66),
          ),
      });
      m.fill(
        [
          both([
            [from + 1, y1],
            [from - 1.6, y1 + 2.8],
          ]),
        ],
        {
          ...stone,
          tilt: 0.55,
          skin: (x, _y, into) => dim(into, 1 - 0.12 * m.stripe(x, 1.8, 0, 0.4)),
        },
      );
    };
    for (const x of [-46, 46])
      lotusTower(m, x, 14, 6.6, 43, { ...stone, open: 0.66 });
    pillars(56, 9, 17, 0.72);
    m.fill(
      [
        both([
          [34, 17],
          [30, 27],
        ]),
      ],
      {
        ...stone,
        open: 0.7,
        skin: (_x, y, into) => dim(into, 1 - 0.2 * m.stripe(y, 2.4, 0, 0.4)),
      },
    );
    pillars(29, 26, 31, 0.8);
    m.fill(
      [
        both([
          [4.6, 17],
          [3.4, 28],
        ]),
      ],
      {
        ...stone,
        open: 0.96,
        skin: (_x, y, into) => dim(into, 1 - 0.24 * m.stripe(y, 1.6, 0, 0.45)),
      },
    );
    lotusTower(m, 0, 30, 8.6, 65, stone);
    for (const x of [-26, 26]) lotusTower(m, x, 27, 6.8, 53, stone);
    pillars(90, 2, 8.4, 0.84);
    // The gate in the middle of the front, and one at each end.
    for (const [x, half, top] of [
      [0, 11, 16],
      [-88, 6, 13],
      [88, 6, 13],
    ] as [number, number, number][]) {
      m.wall(x - half, 2, x + half, top - 4, stone);
      m.fill(
        [
          both(
            [
              [half + 0.8, top - 4],
              [half * 0.3, top],
              [half * 0.1, top + 2.4],
            ],
            x,
          ),
        ],
        { ...stone, tilt: 0.3 },
      );
      m.fill([box(x - 1.5, 2, x + 1.5, 7.5)], { ...stone, open: 0.24 });
    }
    m.wall(-92, 0, 92, 2.2, { ...stone, open: 0.66 });
  },
};

/** Two ribbed steel towers, stepped at the top, joined by a bridge. */
export const petronasTowers: Drawing = {
  tall: 452,
  wide: 172,
  flood: { color: [236, 242, 255], power: 0.72 },
  draw(m) {
    const steel: Paint = { color: [206, 214, 222], shine: 0.16 };
    const steps: Profile = [
      [0, 24],
      [245, 24],
      [245, 22.4],
      [290, 22],
      [290, 19.6],
      [330, 19],
      [330, 15.6],
      [350, 15],
      [350, 11.6],
      [374, 10.6],
      [382, 7.6],
      [404, 2.6],
    ];
    const skin = (angle: number, y: number, into: Rgb) => {
      // Ribs all round it, and a bright band at every few floors.
      dim(
        into,
        1 -
          0.2 * m.stripe(angle, Math.PI / 8, 0, 0.42) -
          0.3 * m.stripe(y, 12.4, 0, 0.42),
      );
      return (
        0.55 *
        m.stripe(y, 12.4, 0, 0.42) *
        m.room(Math.floor(angle * 4), Math.floor(y / 12.4), 6)
      );
    };
    for (const way of [-1, 1]) {
      const x = way * 50;
      m.turned(
        x + way * 20,
        [
          [0, 13],
          [186, 13],
          [194, 9],
        ],
        { ...steel, skin, open: 0.74 },
      );
      m.turned(x, steps, { ...steel, skin });
      m.turned(x, ball(411, 4.4), steel);
      m.line(
        [
          [x, 402],
          [x, 452],
        ],
        [4.2, 0.9],
        steel,
      );
    }
    const bridge: Paint = { ...steel, open: 0.7 };
    m.line(
      [
        [-27, 118],
        [-2, 170],
      ],
      2.6,
      bridge,
    );
    m.line(
      [
        [27, 118],
        [2, 170],
      ],
      2.6,
      bridge,
    );
    m.wall(-30, 169, 30, 178, {
      ...steel,
      skin: (_x, y, into) =>
        dim(into, 1 - 0.4 * m.stripe(y - 169, 4.5, 0.3, 0.75)),
    });
  },
};

/** Three towers with splayed legs that carry one long ship. */
export const marinaBaySands: Drawing = {
  tall: 200,
  wide: 338,
  room: 246,
  isInWater: true,
  flood: { color: [255, 226, 186], power: 0.34 },
  draw(m) {
    const glass: Paint = { color: [166, 186, 198], shine: 0.24 };
    const pale: Paint = { color: [236, 236, 232] };
    const rooms = (x: number, y: number, into: Rgb) => {
      dim(
        into,
        1 - 0.34 * m.stripe(y, 7.4, 0, 0.5) - 0.14 * m.stripe(x, 8, 0, 0.25),
      );
      return (
        0.9 *
        m.stripe(y, 7.4, 0, 0.5) *
        m.room(Math.floor(x / 8), Math.floor(y / 7.4), 4)
      );
    };
    for (const x of [-92, 6, 104]) {
      // One slab stands straight, the other leans against it from the side.
      const leg: Ring = [
        [x + 60, 0],
        [x + 46, 34],
        [x + 36, 78],
        [x + 31, 130],
        [x + 29, 188],
        [x + 20, 188],
        [x + 20, 130],
        [x + 24, 78],
        [x + 32, 34],
        [x + 42, 0],
      ];
      m.fill([smooth(leg.slice(0, 5), 4).concat(smooth(leg.slice(5), 4))], {
        ...pale,
        turn: SIDE,
        open: 0.8,
      });
      m.fill(
        [
          [
            [x - 30, 0],
            [x + 24, 0],
            [x + 24, 188],
            [x - 27, 188],
          ],
        ],
        { ...glass, turn: FRONT, skin: rooms },
      );
      m.line(
        [
          [x + 24, 0],
          [x + 24, 188],
        ],
        2.6,
        pale,
      );
      m.line(
        [
          [x - 30, 0],
          [x - 27, 188],
        ],
        2,
        pale,
      );
    }
    // The deck reaches out past the last tower like a bow.
    const hull = smooth(
      [
        [-169, 198],
        [-150, 191.5],
        [-110, 187.5],
        [0, 185.5],
        [110, 187.5],
        [140, 191],
        [146, 196],
      ],
      5,
    );
    m.fill([[...hull, [146, 198], [-169, 199.4]]], { ...pale, open: 0.7 });
    m.fill(
      [
        [
          [-169, 197.6],
          [146, 196],
          [146, 199],
          [-169, 200.4],
        ],
      ],
      { ...pale, tilt: 0.7 },
    );
    for (const x of spread(34, -146, 136))
      m.turned(x, cap(198.4, 3.4, 203.4 + 1.6 * Math.sin(x * 1.7)), {
        color: [96, 126, 78],
      });
    for (const x of spread(22, -160, 140))
      m.spark(x, 194, 1.6, [255, 226, 170], 0.7);
    m.wall(-128, 0, 168, 14, {
      ...pale,
      open: 0.6,
      skin: (x, _y, into) => dim(into, 1 - 0.3 * m.stripe(x, 9, 0.2, 0.8)),
    });
  },
};

/** A marble needle that rises out of a wide square cup, with a golden flame. */
export const monas: Drawing = {
  tall: 132,
  wide: 84,
  flood: { color: [255, 240, 214], power: 0.8 },
  draw(m) {
    const white: Paint = { color: MARBLE };
    m.wall(-41, 0, 41, 3, { ...white, open: 0.76 });
    m.fill(
      [
        both([
          [34, 3],
          [32, 5],
        ]),
      ],
      { ...white, tilt: 0.5 },
    );
    m.fill(
      [
        both([
          [9, 5],
          [8, 9],
          [10, 12],
        ]),
      ],
      { ...white, open: 0.5 },
    );
    // The cup flares out, bright on its rim and dark beneath.
    m.fill(
      [
        both(
          smooth(
            [
              [8, 9.6],
              [12, 11.4],
              [19, 13.6],
              [23.5, 17.4],
            ],
            4,
          ),
        ),
      ],
      { ...white, open: 0.46 },
    );
    m.wall(-23.8, 17, 23.8, 20.4, white);
    m.wall(-23.8, 20.2, 23.8, 21.2, { ...white, tilt: 0.9 });
    const shaft = smooth(
      [
        [8.6, 20],
        [6.2, 34],
        [4.8, 60],
        [4.1, 90],
        [3.8, 108],
      ],
      4,
    );
    m.fill([both(shaft)], { ...white, turn: FRONT });
    m.fill(
      [
        [
          ...shaft,
          ...shaft.map(([x, y]): [number, number] => [x * 0.34, y]).reverse(),
        ],
      ],
      { ...white, turn: SIDE },
    );
    m.fill(
      [
        both([
          [4, 107],
          [6.4, 110.4],
          [6.4, 114.6],
          [4.6, 115.4],
        ]),
      ],
      white,
    );
    m.wall(-6, 111, 6, 113.4, { ...white, open: 0.4 });
    m.wall(-3.6, 115, 3.6, 118, { ...white, open: 0.7 });
    m.turned(
      0,
      smooth(
        [
          [3.2, 118],
          [4.6, 121],
          [4.4, 124],
          [2.8, 128],
          [0.9, 131],
          [0.1, 132],
        ],
        4,
      ).map(([r, y]) => [y, r]),
      {
        color: [255, 196, 84],
        flood: 1.3,
        skin: (angle, y, into) =>
          dim(into, 1 - 0.24 * m.stripe(angle * 2 + y * 0.35, 1.3, 0, 0.4)),
      },
    );
  },
};
