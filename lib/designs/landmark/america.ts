import { noise2, type Rgb } from "../land/canvas";
import { clamp } from "../svg";
import type { Paint, Ring } from "./kit";
import { block, dim, FRONT, ledge, niche, SIDE, tint } from "./parts";
import { ball, both, cap, drum, smooth, spread } from "./shapes";
import type { Drawing } from "./types";

const GOLD: Rgb = [255, 190, 84];

/** The green lady with her torch, on a pedestal in a star of walls. */
export const statueOfLiberty: Drawing = {
  tall: 93,
  base: 47,
  wide: 92,
  isInWater: true,
  isBySea: true,
  flood: { color: [236, 250, 232], power: 0.7 },
  draw(m) {
    const stone: Paint = { color: [218, 202, 172] };
    const green: Paint = { color: [134, 184, 166] };
    // The island: a low wall, lawns and trees.
    m.wall(-46, -2, 46, 1.4, { color: [150, 146, 136], flood: 0.4 });
    for (const x of spread(16, -43, 43))
      m.turned(x, cap(1, 3.4, 5 + 1.6 * Math.sin(x * 1.3)), {
        color: [96, 122, 70],
        flood: 0.3,
      });
    for (const [x0, x1, turn] of [
      [-30, -17, 0.7],
      [-17, -5, -0.8],
      [-5, 7, 0.6],
      [7, 19, -0.6],
      [19, 30, 0.9],
    ])
      m.wall(x0, 1, x1, 13, {
        ...stone,
        turn,
        open: 0.74,
        skin: (_x, y, into) => dim(into, 1 - 0.12 * m.stripe(y, 2.6, 0, 0.3)),
      });
    m.fill(
      [
        both([
          [17, 13],
          [14, 20],
        ]),
      ],
      { ...stone, tilt: 0.3 },
    );
    // The pedestal, with a columned balcony on each side.
    m.fill(
      [
        both([
          [9.6, 20],
          [8.4, 28],
          [7.4, 44],
        ]),
      ],
      { ...stone, turn: FRONT },
    );
    m.fill(
      [
        [
          [5.6, 20],
          [9.6, 20],
          [8.4, 28],
          [7.4, 44],
          [4.4, 44],
        ],
      ],
      { ...stone, turn: SIDE },
    );
    m.wall(-4.6, 32, 3.6, 41, { ...stone, open: 0.4 });
    for (const x of spread(4, -4.2, 3.2))
      m.wall(x - 0.5, 32, x + 0.5, 41, stone);
    ledge(m, [-8.6, 8.6], 43.6, 1, stone);
    m.wall(-6.4, 44.6, 6.4, 47, stone);
    // Her robe falls in long folds, one knee a little forward.
    const robe = smooth(
      [
        [-5.4, 47],
        [-5.2, 56],
        [-4.6, 64],
        [-4.2, 71],
        [-3.9, 76],
        [-2.2, 79.6],
        [1.6, 79.6],
        [3.8, 77],
        [4.5, 71],
        [4.6, 62],
        [5.4, 54],
        [5.8, 47],
      ],
      4,
    );
    m.fill([robe], {
      ...green,
      turn: FRONT,
      skin: (x, y, into) =>
        dim(
          into,
          1 -
            0.3 *
              m.stripe(
                x + 0.05 * (y - 47) + 0.5 * Math.sin(y * 0.24),
                2.1,
                0,
                0.42,
              ),
        ),
    });
    m.fill(
      [
        [
          [2.4, 47],
          [5.8, 47],
          [5.4, 54],
          [4.6, 62],
          [4.5, 71],
          [3.8, 77],
          [2.4, 78],
        ],
      ],
      { ...green, turn: SIDE },
    );
    // The left arm holds a tablet, the right one lifts the torch.
    m.fill(
      [
        [
          [2.6, 74],
          [5.8, 68.4],
          [6.6, 69.4],
          [4.4, 77],
        ],
      ],
      { ...green, turn: 0.6 },
    );
    m.fill(
      [
        [
          [4.4, 67.4],
          [6.6, 66.8],
          [7.4, 74],
          [5.2, 74.8],
        ],
      ],
      { ...green, open: 0.95 },
    );
    m.line(
      [
        [-3.2, 76.4],
        [-5.4, 82.4],
        [-6, 87.6],
      ],
      [2.7, 1.5],
      { ...green, turn: -0.5 },
    );
    m.turned(-0.2, drum(78.6, 1.1, 81), green);
    m.turned(
      -0.2,
      [
        [80.4, 1.2],
        [81.6, 1.8],
        [83.4, 1.8],
        [84.8, 0.9],
      ],
      green,
    );
    m.wall(-2.4, 83.2, 2, 84.1, green);
    for (let i = 0; i < 7; i++) {
      const angle = ((i - 3) / 3) * 1.25;
      m.line(
        [
          [-0.2 + 1.9 * Math.sin(angle), 83.7 + 1.3 * Math.cos(angle)],
          [-0.2 + 4.3 * Math.sin(angle), 83.7 + 3.6 * Math.cos(angle)],
        ],
        [0.62, 0.2],
        green,
      );
    }
    m.turned(
      -6,
      [
        [86.8, 0.6],
        [87.6, 1.7],
        [88.4, 1.7],
      ],
      green,
    );
    m.turned(
      -6,
      smooth(
        [
          [1, 88.4],
          [1.5, 89.8],
          [0.9, 91.6],
          [0.1, 93],
        ],
        4,
      ).map(([r, y]) => [y, r]),
      { color: [255, 200, 96], flood: 1.9 },
    );
    m.spark(-6, 90.4, 5, [255, 214, 140], 0.5);
  },
};

/** Two red towers, one sweeping cable and a road between two shores. */
export const goldenGateBridge: Drawing = {
  tall: 227,
  wide: 1130,
  room: 640,
  isInWater: true,
  isBySea: true,
  isAcross: true,
  flood: { color: [255, 190, 120], power: 0.62 },
  draw(m) {
    const red: Paint = { color: [214, 84, 58] };
    const [left, right] = [-300, 300];
    // The headland at its far end.
    const hill = smooth(
      [
        [-640, -6],
        [-590, 22],
        [-540, 46],
        [-490, 70],
        [-446, 78],
        [-410, 62],
        [-384, 28],
        [-360, -6],
      ],
      6,
    );
    m.fill([hill], {
      color: [168, 148, 104],
      turn: FRONT,
      tilt: 0.4,
      flood: 0,
      skin: (x, y, into) => dim(into, 0.8 + 0.4 * noise2(x / 22, y / 15, 7)),
    });
    const rope = (x: number) => {
      const at = Math.abs(x);
      if (at < 300) return 80 + 144 * (at / 300) ** 2;
      const t = clamp((at - 300) / 150, 0, 1);
      return 224 - 150 * t + 26 * t * (1 - t) * -1;
    };
    const cable = (dx: number, paint: Paint) =>
      m.line(
        spread(61, -450, 450).map((x) => [x + dx, rope(x)]),
        3.4,
        paint,
      );
    const tower = (x: number, dx: number, paint: Paint) => {
      // Each leg steps in as it goes up.
      const steps: [foot: number, top: number, half: number][] = [
        [0, 70, 8.6],
        [70, 112, 7.6],
        [112, 150, 6.6],
        [150, 188, 5.8],
        [188, 227, 5],
      ];
      for (const [foot, top, half] of steps)
        m.wall(x + dx - half, foot, x + dx + half, top, paint);
    };
    cable(16, { ...red, open: 0.6 });
    for (const x of [left, right]) tower(x, 16, { ...red, open: 0.6 });
    for (const x of spread(75, -444, 444))
      m.line(
        [
          [x + 6, 68],
          [x + 6, Math.max(70, rope(x))],
        ],
        0.9,
        { ...red, open: 0.7 },
      );
    // The deck on its deep girder.
    m.wall(-462, 58, 474, 67, {
      ...red,
      open: 0.56,
      mesh: (x, y) =>
        y > 64.5 || y < 59.6 ? 1 : 0.42 + 0.5 * m.stripe(x + y, 9, 0, 0.3),
    });
    m.wall(-462, 66.4, 474, 70, { ...red, tilt: 0.3 });
    for (const x of [left, right]) {
      m.wall(x - 20, -4, x + 34, 13, { color: [196, 186, 172], open: 0.8 });
      tower(x, -4, { ...red, turn: FRONT });
      // Flat beams join the legs above the road.
      for (const [y, tall] of [
        [104, 9],
        [143, 8],
        [181, 8],
        [217, 9],
      ])
        m.wall(x - 2, y, x + 16, y + tall, { ...red, open: 0.7 });
      m.spark(x + 6, 229, 2, [255, 96, 80], 0.8);
    }
    cable(-4, red);
    for (const x of [-452, 456])
      m.wall(x - 14, 0, x + 14, 74, { color: [196, 186, 172], turn: FRONT });
    for (const x of spread(26, -440, 446))
      m.spark(x, 74, 1.7, [255, 206, 140], 0.75);
  },
};

/** A white dome on rings of columns between two long wings. */
export const unitedStatesCapitol: Drawing = {
  tall: 88,
  wide: 176,
  room: 236,
  flood: { color: [255, 246, 228], power: 0.78 },
  draw(m) {
    const white: Paint = { color: [244, 241, 232] };
    const windows = (pitch: number) => (x: number, y: number, into: Rgb) => {
      const pane =
        m.stripe(x, pitch, 0.32, 0.68) * m.stripe(y - 5, 7.6, 0.1, 0.62);
      dim(into, 1 - 0.4 * pane);
      return pane * 0.8 * m.room(Math.floor(x / pitch), Math.floor(y / 7.6), 4);
    };
    const porch = (
      x: number,
      half: number,
      foot: number,
      top: number,
      count: number,
    ) => {
      m.wall(x - half, foot, x + half, top - 2.6, { ...white, open: 0.44 });
      for (const at of spread(count, x - half + 0.8, x + half - 0.8))
        m.turned(
          at,
          [
            [foot, 0.85],
            [top - 2.6, 0.7],
          ],
          white,
        );
      m.wall(x - half - 0.6, top - 2.6, x + half + 0.6, top, white);
      m.fill(
        [
          both(
            [
              [half + 1, top],
              [0.4, top + half * 0.32],
            ],
            x,
          ),
        ],
        { ...white, open: 0.92 },
      );
    };
    m.wall(-88, 0, 88, 5, {
      ...white,
      open: 0.7,
      skin: (x, _y, into) => dim(into, 1 - 0.14 * m.stripe(x, 5, 0.3, 0.7)),
    });
    // The wings, linked to the middle by lower halls.
    m.wall(-56, 5, 56, 18, { ...white, open: 0.74, skin: windows(5) });
    for (const way of [-1, 1]) {
      const [from, to] = way > 0 ? [52, 88] : [-88, -52];
      m.wall(from, 5, to, 20.4, { ...white, skin: windows(5.2) });
      ledge(m, [from - 0.6, to + 0.6], 20, 0.8, white);
      porch(way * 70, 11.4, 6, 20.4, 8);
      m.fill(
        [
          [
            [way * 70 - 13, 0],
            [way * 70 + 13, 0],
            [way * 70 + 11, 6],
            [way * 70 - 11, 6],
          ],
        ],
        { ...white, tilt: 0.45 },
      );
      m.turned(way * 30, cap(20, 6, 24.6), { ...white, open: 0.76 });
    }
    m.wall(-34, 5, 34, 20.6, { ...white, skin: windows(5) });
    ledge(m, [-34.6, 34.6], 20.4, 0.8, white);
    porch(0, 15, 6, 22, 8);
    m.fill(
      [
        both([
          [21, 0],
          [16, 6],
        ]),
      ],
      {
        ...white,
        tilt: 0.45,
        skin: (_x, y, into) => dim(into, 1 - 0.14 * m.stripe(y, 1.1, 0, 0.45)),
      },
    );
    // The dome rises ring by ring.
    m.turned(
      0,
      [
        [22, 20],
        [30, 19.6],
      ],
      { ...white, open: 0.76 },
    );
    m.turned(0, drum(30, 18.2, 32), white);
    const ring = (
      foot: number,
      half: number,
      top: number,
      count: number,
      deep: number,
    ) =>
      m.turned(0, drum(foot, half, top), {
        ...white,
        skin: (angle, _y, into) =>
          dim(into, 1 - deep * m.stripe(angle, (2 * Math.PI) / count, 0.34, 1)),
      });
    ring(32, 16.4, 43, 36, 0.46);
    m.turned(
      0,
      [
        [43, 17.6],
        [44.4, 17.6],
        [45, 16.6],
      ],
      white,
    );
    ring(45, 14.4, 52, 36, 0.3);
    m.turned(
      0,
      [
        [52, 15],
        [53, 15],
      ],
      white,
    );
    const curve = smooth(
      [
        [14, 53],
        [13.6, 57],
        [12.2, 61.6],
        [9.4, 66],
        [6, 69.2],
        [4.2, 70.4],
      ],
      4,
    );
    m.turned(
      0,
      curve.map(([r, y]) => [y, r]),
      {
        ...white,
        skin: (angle, y, into) =>
          dim(
            into,
            1 -
              0.2 * m.stripe(angle, Math.PI / 18, 0, 0.32) -
              0.24 *
                m.stripe(angle, Math.PI / 9, 0.4, 0.66) *
                m.stripe(y - 55, 30, 0, 0.14),
          ),
      },
    );
    ring(70.4, 3.8, 77.6, 12, 0.5);
    m.turned(
      0,
      [
        [77.6, 4.2],
        [78.4, 4.2],
        [80.6, 1.6],
        [82, 1.4],
      ],
      white,
    );
    m.turned(
      0,
      smooth(
        [
          [0.8, 82],
          [1.2, 84],
          [0.9, 86],
          [0.6, 87],
          [0.1, 88],
        ],
        3,
      ).map(([r, y]) => [y, r]),
      { color: [120, 126, 110] },
    );
  },
};

/** Nine black tubes, of which only two go all the way up. */
export const willisTower: Drawing = {
  tall: 527,
  wide: 78,
  flood: { color: [230, 238, 255], power: 0.25 },
  draw(m) {
    const black: Paint = { color: [92, 96, 104], shine: 0.1 };
    const rooms = (x: number, y: number, into: Rgb) => {
      const band = [118, 262, 352, 428].some((at) => y > at && y < at + 9);
      dim(
        into,
        band
          ? 0.62
          : 1 -
              0.3 * m.stripe(y, 7.6, 0, 0.45) +
              0.14 * m.stripe(x, 7.6, 0, 0.2),
      );
      return band
        ? 0
        : 0.8 *
            m.stripe(y, 7.6, 0, 0.5) *
            m.room(Math.floor(x / 7.6), Math.floor(y / 7.6), 12);
    };
    const tube = (x: number, top: number, open: number) => {
      m.wall(x, 0, x + 19, top, { ...black, turn: FRONT, open, skin: rooms });
      m.wall(x, top - 1.4, x + 19, top + 0.8, { ...black, tilt: 0.6 });
    };
    tube(-34, 352, 0.7);
    tube(-15, 442, 0.84);
    tube(4, 442, 0.8);
    m.wall(23, 0, 38, 368, { ...black, turn: SIDE, skin: rooms });
    tube(-34, 272, 0.86);
    tube(4, 224, 0.88);
    m.wall(23, 0, 38, 206, { ...black, turn: SIDE, skin: rooms });
    tube(-15, 206, 0.88);
    m.wall(-15, 433, 23, 441, {
      color: [220, 226, 232],
      open: 0.6,
      flood: 2.4,
    });
    const white: Paint = { color: [236, 238, 240], flood: 2 };
    for (const [x, top] of [
      [-7, 527],
      [13, 516],
    ]) {
      m.wall(x - 2.6, 442, x + 2.6, 452, black);
      m.line(
        [
          [x, 450],
          [x, 490],
        ],
        [5.4, 4],
        white,
      );
      m.line(
        [
          [x, 490],
          [x, top],
        ],
        [2, 1],
        white,
      );
    }
  },
};

/** The thinnest of needles, one thick ring high up and a small one above. */
export const cnTower: Drawing = {
  tall: 553,
  wide: 78,
  flood: { color: [236, 214, 232], power: 0.7 },
  draw(m) {
    const pale: Paint = { color: [214, 210, 202] };
    const side = smooth(
      [
        [33, 0],
        [22, 40],
        [15.6, 110],
        [11.6, 200],
        [9, 290],
        [8, 338],
      ],
      5,
    );
    m.fill([both(side)], { ...pale, turn: FRONT });
    m.fill(
      [
        [
          ...side,
          ...side.map(([x, y]): [number, number] => [x * 0.24, y]).reverse(),
        ],
      ],
      { ...pale, turn: SIDE },
    );
    m.fill([both(side.map(([x, y]) => [x * 0.3, y]))], { ...pale, open: 0.62 });
    // The main pod: a white ring below, dark windows above.
    m.turned(
      0,
      smooth(
        [
          [8, 330],
          [21, 336],
          [27.4, 341],
          [25, 346],
        ],
        4,
      ).map(([r, y]) => [y, r]),
      { color: [246, 246, 242] },
    );
    m.turned(0, drum(346, 24, 354), {
      color: [96, 106, 118],
      skin: (angle) => 0.85 * m.room(Math.floor(angle * 8), 1, 3),
    });
    m.turned(
      0,
      [
        [354, 25.6],
        [357, 25.6],
        [358, 19],
      ],
      pale,
    );
    m.turned(0, drum(358, 15.4, 364), {
      color: [112, 122, 132],
      skin: (angle) => 0.7 * m.room(Math.floor(angle * 7), 2, 3),
    });
    m.turned(
      0,
      [
        [364, 14],
        [368, 8],
        [372, 6.2],
        [442, 4.8],
      ],
      pale,
    );
    m.turned(
      0,
      [
        [442, 5],
        [445, 10.4],
        [451, 10.4],
        [454, 4.6],
        [460, 3],
      ],
      { color: [226, 226, 222] },
    );
    m.line(
      [
        [0, 456],
        [0, 520],
      ],
      [4.8, 3],
      { color: [240, 240, 236] },
    );
    m.line(
      [
        [0, 520],
        [0, 553],
      ],
      [2.6, 1],
      { color: [206, 78, 62] },
    );
    m.wall(-39, 0, 39, 9, { ...pale, open: 0.6 });
  },
};

/** A flying saucer on three pinched legs. */
export const spaceNeedle: Drawing = {
  tall: 184,
  wide: 46,
  flood: { color: [240, 244, 255], power: 0.7 },
  draw(m) {
    const white: Paint = { color: [242, 242, 236] };
    m.wall(-3, 0, 3, 146, {
      ...white,
      open: 0.5,
      mesh: (_x, y) => 0.62 + 0.38 * m.stripe(y, 7, 0, 0.3),
    });
    const leg = (way: number, by: number, wide: number, paint: Paint) =>
      m.line(
        smooth(
          [
            [17.5, 0],
            [11.4, 30],
            [7.2, 66],
            [4.8, 112],
            [6.4, 132],
            [11.4, 147],
          ],
          5,
        ).map(([x, y]) => [x * way * by, y]),
        wide,
        paint,
      );
    for (const way of [-1, 1]) leg(way, 0.34, 1.7, { ...white, open: 0.62 });
    for (const way of [-1, 1]) {
      leg(way, 1, 2.5, { ...white, turn: way * 0.8 });
      leg(way, 0.8, 1.6, { ...white, turn: -way * 0.6, open: 0.7 });
    }
    m.wall(-15, 28.6, 15, 32, white);
    m.wall(-14, 29.6, 14, 31, {
      color: [104, 114, 124],
      skin: (x) => 0.7 * m.room(Math.floor(x / 3), 1, 2),
    });
    m.wall(-20, 0, 20, 4, { ...white, open: 0.62 });
    // The saucer flares out under a halo, with a flat cone on top.
    m.turned(
      0,
      smooth(
        [
          [8, 143],
          [12, 148],
          [19, 151.6],
          [21, 153],
        ],
        4,
      ).map(([r, y]) => [y, r]),
      { ...white, open: 0.56 },
    );
    m.turned(0, drum(153, 21.4, 154.4), { ...white, flood: 1.4 });
    m.turned(0, drum(154.4, 17, 157.6), {
      color: [92, 102, 114],
      skin: (angle) => 0.85 * m.room(Math.floor(angle * 8), 2, 2),
    });
    m.turned(
      0,
      [
        [157.6, 18.6],
        [158.6, 18.6],
        [162.4, 9],
        [164, 4.6],
      ],
      white,
    );
    m.turned(0, drum(164, 4, 167), { color: [128, 136, 144] });
    m.line(
      [
        [0, 166],
        [0, 184],
      ],
      [2.2, 0.5],
      white,
    );
  },
};

/** One arch of steel, as wide as it is high. */
export const gatewayArch: Drawing = {
  tall: 192,
  wide: 196,
  flood: { color: [238, 242, 255], power: 0.6 },
  draw(m) {
    const steel: Rgb = [214, 222, 230];
    // The curve its builders wrote down, in feet, and here in metres.
    const at = (x: number): [number, number, number] => {
      const y = 625.0925 - 68.7672 * (Math.cosh((3.0022 * x) / 299.2239) - 1);
      const side = 54 - (54 - 17) * clamp(y / 625, 0, 1);
      return [x * 0.3048, y * 0.3048, side * 0.3048];
    };
    const line = spread(81, -299.2, 299.2).map(at);
    const edge = (share: number): Ring =>
      line.map(([x, y, side], i) => {
        const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(80, i + 1)]];
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return [
          x - ((b[1] - a[1]) / long) * side * share,
          y + ((b[0] - a[0]) / long) * side * share,
        ];
      });
    const [outer, middle, inner] = [edge(0.5), edge(0.02), edge(-0.5)];
    // Its section has three sides: one looks out, two look in.
    for (let i = 0; i < 80; i++) {
      const [a, b] = [line[i], line[i + 1]];
      const slope = Math.atan2(b[1] - a[1], b[0] - a[0]);
      m.fill([[outer[i], outer[i + 1], middle[i + 1], middle[i]]], {
        color: steel,
        turn: -Math.sin(slope) * 1.2,
        tilt: Math.max(0, Math.cos(slope)) * 0.5,
        shine: 0.2,
      });
      m.fill([[middle[i], middle[i + 1], inner[i + 1], inner[i]]], {
        color: steel,
        turn: Math.sin(slope) * 0.9,
        open: 0.6,
        shine: 0.14,
      });
    }
  },
};

/** Nine square steps of stone, a stair on each side and a temple on top. */
export const elCastillo: Drawing = {
  tall: 30,
  wide: 62,
  draw(m) {
    const stone: Paint = { color: [214, 200, 172] };
    const step = 24 / 9;
    const deep = 5;
    for (let i = 0; i < 9; i++) {
      const half = 27 - i * 2.05;
      const [y0, y1] = [i * step, (i + 1) * step];
      const slant = 0.5;
      m.fill(
        [
          [
            [-half - 2, y0],
            [half - 2, y0],
            [half - 2 - slant, y1],
            [-half - 2 + slant, y1],
          ],
        ],
        {
          ...stone,
          turn: FRONT,
          skin: (x, y, into) =>
            dim(
              into,
              1 -
                0.16 *
                  m.stripe(x, 3.2, 0.25, 0.8) *
                  m.stripe(y - y0, step, 0.3, 0.85),
            ),
        },
      );
      m.fill(
        [
          [
            [half - 2, y0],
            [half - 2 + deep, y0],
            [half - 2 + deep - slant * 1.6, y1],
            [half - 2 - slant, y1],
          ],
        ],
        { ...stone, turn: SIDE },
      );
      m.wall(-half - 1.6, y1 - 0.22, half + 2.2, y1 + 0.1, {
        ...stone,
        tilt: 0.8,
      });
    }
    // The stair, between two smooth ramps with a snake's head at the foot.
    m.fill(
      [
        both(
          [
            [5.2, 0],
            [4.4, 24],
          ],
          -2,
        ),
      ],
      {
        ...stone,
        turn: -0.2,
        open: 0.94,
        skin: (_x, y, into) => dim(into, 1 - 0.3 * m.stripe(y, 0.8, 0, 0.45)),
      },
    );
    for (const x of [-7.2, 3.2])
      m.fill(
        [
          [
            [x - 0.6, 0],
            [x + 0.7, 0],
            [x * 0.86 + 0.4, 24],
            [x * 0.86 - 0.7, 24],
          ],
        ],
        { ...stone, open: 0.98 },
      );
    for (const x of [-7.4, 3.4]) m.wall(x - 1, 0, x + 1, 1.7, stone);
    block(m, [-9.4, 24, 4.6, 29], 3.4, stone);
    for (const x of [-6, -2.4, 1.2])
      m.wall(x - 0.9, 24, x + 0.9, 27, { ...stone, open: 0.24 });
    m.wall(-9.9, 27.6, 5.2, 28.3, { ...stone, open: 0.98 });
    m.wall(-9.9, 28.9, 8.4, 30, stone);
  },
};

/** A golden figure with wings on a tall column. */
export const angelOfIndependence: Drawing = {
  tall: 50,
  wide: 36,
  flood: { color: [255, 226, 176], power: 0.8 },
  draw(m) {
    const stone: Paint = { color: [226, 218, 202] };
    const gold: Paint = { color: GOLD, flood: 1.3 };
    const bronze: Paint = { color: [112, 104, 88] };
    for (const [half, foot, top] of [
      [18, 0, 1],
      [15.4, 1, 2],
      [12.8, 2, 3],
    ]) {
      m.wall(-half, foot, half, top, { ...stone, open: 0.8 });
      m.wall(-half, top - 0.2, half, top + 0.1, { ...stone, tilt: 0.8 });
    }
    block(m, [-6, 3, 4.4, 10], 2.4, stone);
    ledge(m, [-6.6, 5], 9.8, 0.6, stone);
    niche(m, -0.8, 3, [3, 6, 7.6], { ...stone, open: 0.44 }, "round");
    // Seated figures of bronze at the corners.
    for (const x of [-8.6, 8.4]) {
      m.wall(x - 1.7, 3, x + 1.7, 5.4, stone);
      m.turned(
        x,
        [
          [5.4, 1.5],
          [7, 1.1],
          [8.4, 0.9],
          [9, 0.45],
          [9.8, 0.1],
        ],
        bronze,
      );
    }
    m.turned(
      0,
      [
        [10.4, 3],
        [11.4, 2.7],
        [12, 1.9],
      ],
      stone,
    );
    m.turned(
      0,
      [
        [12, 1.8],
        [34.6, 1.45],
      ],
      {
        ...stone,
        skin: (angle, y, into) => {
          const ring = [16, 21, 26, 31].some((at) => Math.abs(y - at) < 0.4);
          return ring
            ? tint(into, GOLD, 0.45)
            : dim(into, 1 - 0.18 * m.stripe(angle, 0.42, 0, 0.36));
        },
      },
    );
    m.turned(
      0,
      smooth(
        [
          [1.4, 34.4],
          [1.7, 35.4],
          [2.4, 36.8],
          [2.5, 37.2],
        ],
        3,
      ).map(([r, y]) => [y, r]),
      stone,
    );
    m.wall(-2.4, 37.2, 2.4, 37.8, stone);
    // She steps forward, a wreath lifted in her right hand. A little larger
    // than life, or she would be a dot.
    const by = 1.5;
    const at = (x: number, y: number): [number, number] => [
      x * by,
      37.8 + y * by,
    ];
    const loop = (r: number): Ring =>
      spread(13, 0, 2 * Math.PI).map((a) =>
        at(-1.9 + r * Math.cos(a), 7.4 + r * Math.sin(a)),
      );
    for (const way of [-1, 1])
      m.fill(
        [
          smooth(
            [
              at(way * 0.35, 4),
              at(way * 1.5, 5),
              at(way * 2.6, 6.6),
              at(way * 4, 7.6),
              at(way * 3.9, 5.4),
              at(way * 3.1, 3.2),
              at(way * 2.2, 2),
              at(way * 1.7, 3),
              at(way * 0.35, 3.4),
            ],
            3,
          ),
        ],
        {
          ...gold,
          turn: way * 0.6,
          skin: (x, y, into) =>
            dim(into, 1 - 0.3 * m.stripe(x - y * 0.5 * way, 1.1, 0, 0.35)),
        },
      );
    m.fill(
      [
        smooth(
          [
            at(-0.8, 0),
            at(-0.85, 1.8),
            at(-0.6, 3.6),
            at(-0.45, 4.8),
            at(0.45, 4.8),
            at(0.6, 3.6),
            at(1, 1.6),
            at(1.5, 0),
          ],
          3,
        ),
      ],
      {
        ...gold,
        turn: FRONT,
        skin: (x, _y, into) => dim(into, 1 - 0.24 * m.stripe(x, 0.9, 0, 0.4)),
      },
    );
    m.turned(0, ball(37.8 + 5.4 * by, 0.55 * by), gold);
    m.line([at(-0.4, 4.4), at(-1.4, 5.6), at(-1.8, 6.8)], [0.8, 0.5], gold);
    m.line([at(0.4, 4.3), at(1.2, 3)], 0.6, gold);
    m.fill([loop(0.75), loop(0.42)], gold);
  },
};

/** Two thin towers, a low dome on one side and an open bowl on the other. */
export const congressOfBrasilia: Drawing = {
  tall: 100,
  wide: 176,
  room: 236,
  flood: { color: [255, 250, 238], power: 0.62 },
  draw(m) {
    const white: Paint = { color: [246, 245, 240] };
    const rooms = (x: number, y: number, into: Rgb) => {
      tint(into, [120, 140, 140], 0.62 * m.stripe(y, 3.6, 0.1, 0.8));
      return (
        0.9 *
        m.stripe(y, 3.6, 0.1, 0.8) *
        m.room(Math.floor(x / 3), Math.floor(y / 3.6), 5)
      );
    };
    for (const x of [-13, 5]) {
      m.wall(x, 10, x + 9, 100, { ...white, turn: FRONT, open: 0.9 });
      m.wall(x + 5.4, 10, x + 9, 100, { ...white, turn: SIDE, skin: rooms });
    }
    m.wall(-5, 50, 6, 61, { ...white, open: 0.62, skin: rooms });
    // The long flat hall, a dark band of glass under a white roof.
    m.wall(-86, 0, 86, 7, {
      color: [110, 124, 126],
      open: 0.6,
      skin: (x, _y, into) => {
        dim(into, 1 - 0.24 * m.stripe(x, 6, 0, 0.2));
        return 0.55 * m.room(Math.floor(x / 6), 1, 9);
      },
    });
    m.wall(-88, 7, 88, 11, white);
    m.wall(-88, 10.8, 88, 11.6, { ...white, tilt: 0.95 });
    m.turned(-50, cap(11, 20, 22.4), white);
    m.turned(
      48,
      smooth(
        [
          [13, 11],
          [18, 12.6],
          [25.4, 17],
          [30, 23],
        ],
        5,
      ).map(([r, y]) => [y, r]),
      { ...white, open: 0.76 },
    );
    m.wall(18, 22.6, 78, 23.8, { ...white, tilt: 0.5 });
  },
};

/** Fifteen stone figures in a row on their platform, backs to the sea. */
export const moai: Drawing = {
  tall: 13.4,
  wide: 88,
  room: 410,
  isBySea: true,
  draw(m) {
    const tuff: Rgb = [158, 146, 126];
    const worn = (x: number, y: number, into: Rgb) =>
      dim(into, 0.86 + 0.3 * noise2(x / 0.9, y / 1.3, 17));
    m.fill(
      [
        [
          [-44, 0],
          [44, 0],
          [40, 3.6],
          [-40, 3.6],
        ],
      ],
      {
        color: [128, 118, 106],
        tilt: 0.3,
        skin: (x, y, into) =>
          dim(into, 0.76 + 0.4 * noise2(x / 1.4, y / 0.8, 19)),
      },
    );
    const sizes = [
      5.9, 6.6, 6.2, 7.2, 6.4, 7.6, 6.9, 6.3, 7.8, 8.7, 7.4, 6.6, 7.1, 6.7, 5.8,
    ];
    sizes.forEach((tall, i) => {
      const x = -36.4 + i * 5.2;
      const at = (dx: number, share: number): [number, number] => [
        x + dx * tall,
        3.4 + share * tall,
      ];
      const paint: Paint = { color: tuff, turn: FRONT, skin: worn };
      // A body to the hips, a long head with a heavy brow.
      const body = smooth(
        [
          at(-0.19, 0),
          at(-0.21, 0.24),
          at(-0.2, 0.46),
          at(-0.12, 0.54),
          at(-0.125, 0.66),
          at(-0.14, 0.86),
          at(-0.1, 0.99),
          at(0.1, 0.99),
          at(0.14, 0.86),
          at(0.125, 0.66),
          at(0.12, 0.54),
          at(0.2, 0.46),
          at(0.21, 0.24),
          at(0.19, 0),
        ],
        3,
      );
      m.fill([body], paint);
      m.fill(
        [
          smooth(
            [
              at(0.06, 0),
              at(0.21, 0.24),
              at(0.2, 0.46),
              at(0.12, 0.54),
              at(0.14, 0.86),
              at(0.1, 0.99),
              at(0.06, 0.9),
              at(0.05, 0.5),
              at(0.06, 0),
            ],
            3,
          ),
        ],
        { ...paint, turn: 1 },
      );
      const dark: Paint = { ...paint, open: 0.4 };
      m.fill(
        [
          [
            at(-0.115, 0.81),
            at(-0.03, 0.8),
            at(-0.035, 0.75),
            at(-0.105, 0.76),
          ],
        ],
        dark,
      );
      m.fill(
        [[at(0.03, 0.8), at(0.115, 0.81), at(0.105, 0.76), at(0.035, 0.75)]],
        dark,
      );
      m.fill(
        [[at(-0.13, 0.86), at(0.13, 0.86), at(0.125, 0.81), at(-0.125, 0.81)]],
        { ...paint, open: 1 },
      );
      m.fill(
        [[at(-0.018, 0.82), at(0.02, 0.82), at(0.042, 0.67), at(-0.036, 0.67)]],
        { ...paint, open: 1 },
      );
      m.line([at(-0.06, 0.625), at(0.06, 0.625)], 0.022 * tall, dark);
      for (const way of [-1, 1])
        m.line(
          [at(way * 0.145, 0.45), at(way * 0.14, 0.12), at(way * 0.05, 0.06)],
          0.02 * tall,
          dark,
        );
      // Only one still wears its red topknot.
      if (i === 13)
        m.turned(
          x,
          [
            [3.4 + tall * 0.98, 0.95],
            [3.4 + tall * 1.06, 1.1],
            [3.4 + tall * 1.2, 1],
          ],
          { color: [176, 104, 80], skin: worn },
        );
    });
  },
};

/** White shells on their platform, and the great arch across the harbour. */
export const sydneyHarbour: Drawing = {
  tall: 134,
  wide: 440,
  room: 330,
  isInWater: true,
  isBySea: true,
  isAcross: true,
  flood: { color: [255, 236, 204], power: 0.62 },
  draw(m) {
    const steel: Paint = { color: [136, 146, 154], flood: 0.6 };
    const granite: Paint = { color: [206, 188, 158] };
    // The bridge stands behind, seen a little from the side.
    const [mid, half] = [84, 120];
    const over = (x: number, foot: number, top: number) =>
      foot + (top - foot) * (1 - ((x - mid) / half) ** 2);
    const deck = 55;
    const low: Ring = spread(29, mid - half, mid + half).map((x) => [
      x,
      over(x, 12, 114),
    ]);
    const high: Ring = spread(29, mid - half, mid + half).map((x) => [
      x,
      over(x, 68, 134),
    ]);
    for (const x of [mid - half - 4, mid + half + 4]) {
      block(m, [x - 9, 0, x + 5, 84], 5, { ...granite, open: 0.76 });
      m.wall(x - 7, 84, x + 8, 89, { ...granite, open: 0.8 });
    }
    m.wall(-96, deck - 5, 220, deck + 2, { ...steel, open: 0.6 });
    for (let i = 0; i < 29; i++) {
      const [x, y] = low[i];
      m.line([low[i], high[i]], 1.5, steel);
      if (i < 28)
        m.line(
          i < 14 ? [high[i], low[i + 1]] : [low[i], high[i + 1]],
          1.3,
          steel,
        );
      if (y > deck)
        m.line(
          [
            [x, deck],
            [x, y],
          ],
          0.9,
          steel,
        );
    }
    m.line(high, 4.4, steel);
    m.line(low, 4, { ...steel, open: 0.66 });
    // A low shore on the far side, where the road comes down into the town.
    m.wall(178, -2, 222, 3, { ...granite, open: 0.7 });
    for (const x of spread(7, 184, 219))
      m.turned(x, cap(2, 5, 9 + 3 * Math.sin(x)), {
        color: [96, 122, 70],
        flood: 0.2,
      });
    for (const x of spread(18, -90, 216))
      m.spark(x, deck + 4, 1.5, [255, 216, 160], 0.6);

    // The opera house stands in front on its point, two rows of shells.
    const tiles: Paint = { color: [248, 244, 232] };
    const glass: Paint = {
      color: [120, 104, 88],
      open: 0.4,
      skin: () => 0.5 * Math.min(1, m.darkness * 1.4),
    };
    const podium: Paint = { color: [204, 168, 138], flood: 0.7 };
    m.wall(-214, 0, -24, 10, { ...podium, open: 0.66 });
    m.fill(
      [
        [
          [-206, 10],
          [-30, 10],
          [-44, 21],
          [-196, 21],
        ],
      ],
      { ...podium, turn: FRONT },
    );
    /** One shell: a curved back that rises to a beak, glass below the beak. */
    const shell = (
      foot: number,
      back: number,
      tipX: number,
      tipY: number,
      y: number,
      paint: Paint,
    ) => {
      const way = Math.sign(tipX - back);
      const spine = smooth(
        [
          [back, y],
          [back + (tipX - back) * 0.24, y + (tipY - y) * 0.52],
          [back + (tipX - back) * 0.6, y + (tipY - y) * 0.86],
          [tipX, tipY],
        ],
        6,
      );
      const rim = smooth(
        [
          [tipX, tipY],
          [tipX - way * (tipY - y) * 0.13, y + (tipY - y) * 0.6],
          [foot, y],
        ],
        6,
      );
      m.fill(
        [
          [
            ...rim,
            [foot + way * 4, y],
            [tipX - way * 3, y + (tipY - y) * 0.62],
            [tipX, tipY],
          ],
        ],
        glass,
      );
      m.fill([[...spine, ...rim.slice(1)]], {
        ...paint,
        turn: way * 0.9,
        tilt: 0.24,
        skin: (x, at, into) =>
          dim(
            into,
            1 -
              0.1 *
                m.stripe((x - foot) * 0.7 + (at - y) * 0.36 * way, 9, 0, 0.16),
          ),
      });
    };
    const far: Paint = { ...tiles, open: 0.74 };
    shell(-168, -138, -188, 62, 19, far);
    shell(-128, -92, -150, 74, 19, far);
    shell(-86, -54, -104, 56, 19, far);
    shell(-62, -88, -46, 44, 19, far);
    shell(-164, -130, -188, 71, 15, tiles);
    shell(-120, -80, -146, 90, 15, tiles);
    shell(-72, -36, -94, 66, 15, tiles);
    shell(-56, -84, -34, 46, 15, tiles);
    m.wall(-200, 9, -32, 15.6, podium);
    m.wall(-200, 15, -32, 16.4, { ...podium, tilt: 0.7 });
    for (const x of spread(14, -206, -34))
      m.spark(x, 8, 1.4, [255, 214, 150], 0.6);
  },
};

/** A slim mast with two rings of windows near the top. */
export const skyTower: Drawing = {
  tall: 328,
  wide: 50,
  flood: { color: [214, 226, 255], power: 0.75 },
  draw(m) {
    const pale: Paint = { color: [224, 220, 212] };
    for (const way of [-1, 1])
      m.line(
        [
          [way * 13, 0],
          [way * 6, 38],
        ],
        4.4,
        { ...pale, turn: way * 0.8 },
      );
    m.turned(
      0,
      [
        [0, 6.6],
        [226, 5.6],
      ],
      pale,
    );
    m.wall(-24, 0, 24, 12, { ...pale, open: 0.62 });
    // The pod: struts, three floors of glass, and a smaller deck above.
    m.turned(
      0,
      [
        [162, 5.6],
        [183, 17],
      ],
      {
        ...pale,
        open: 0.46,
        skin: (angle, _y, into) =>
          dim(into, 1 - 0.4 * m.stripe(angle, 0.5, 0.3, 0.8)),
      },
    );
    m.turned(0, drum(183, 18, 197), {
      color: [96, 112, 132],
      skin: (angle, y, into) => {
        const line = m.stripe(y - 183, 4.8, 0, 0.26);
        tint(into, [226, 224, 218], line);
        return (
          0.8 *
          (1 - line) *
          m.room(Math.floor(angle * 7), Math.floor((y - 183) / 4.8), 3)
        );
      },
    });
    m.turned(
      0,
      [
        [197, 19.4],
        [199, 19.4],
        [204, 8],
      ],
      pale,
    );
    m.turned(
      0,
      [
        [212, 6],
        [217, 10],
        [223, 10],
        [226, 6],
      ],
      { color: [150, 162, 176] },
    );
    m.turned(
      0,
      [
        [226, 7],
        [232, 7],
        [236, 4.4],
        [262, 3.6],
      ],
      pale,
    );
    m.line(
      [
        [0, 260],
        [0, 300],
      ],
      [4.4, 3],
      { color: [240, 240, 236] },
    );
    m.line(
      [
        [0, 300],
        [0, 328],
      ],
      [2.6, 1],
      { color: [206, 78, 62] },
    );
  },
};
