import { hash, type Rgb } from "../land/canvas";
import type { Mason, Paint, Profile, Ring } from "./kit";
import { box } from "./kit";
import {
  block,
  chhatri,
  dim,
  FRONT,
  gate,
  ledge,
  niche,
  SIDE,
  tint,
  truss,
} from "./parts";
import { arch, both, cap, drum, onion, smooth, spread } from "./shapes";
import type { Drawing } from "./types";

const BUFF: Rgb = [222, 200, 160];
const RED: Rgb = [168, 96, 72];
const MARBLE: Rgb = [240, 236, 228];

/** One tall arch under a cornice, and a stepped top with a shallow bowl. */
export const indiaGate: Drawing = {
  tall: 42,
  wide: 40,
  flood: { color: [255, 206, 140], power: 0.8 },
  draw(m) {
    const stone: Paint = { color: BUFF };
    const deep = 4.6;
    block(m, [-17, 0, 17, 1.6], 5.4, { color: RED });
    block(m, [-14.6, 1.6, 14.6, 29], deep, stone);
    // The low arch through its end.
    m.fill([arch(16.9, 2, 1.6, 13.5, 16.5)], {
      ...stone,
      turn: SIDE,
      open: 0.3,
    });
    // The piers stand out a little at their foot.
    for (const x of [-14.6, 4.9]) {
      m.wall(x - 0.5, 1.6, x + 10.2, 6, { ...stone, turn: FRONT });
      m.wall(x - 0.5, 6, x + 10.2, 6.5, { ...stone, tilt: 0.9 });
      m.fill([box(x + 2.8, 8, x + 6.9, 15.4)], {
        ...stone,
        turn: FRONT,
        open: 0.62,
      });
    }
    gate(m, arch(0, 9.1, 1.6, 18.3, 22.9), 1.7, stone);
    m.fill([arch(0, 11.4, 18.3, 18.3, 24.1), arch(0, 9.1, 18.3, 18.3, 22.9)], {
      ...stone,
      turn: FRONT,
      open: 0.98,
    });
    ledge(m, [-15, -4.5], 17.6, 0.7, stone);
    ledge(m, [4.5, 15], 17.6, 0.7, stone);
    // The frieze of suns, under the great cornice.
    m.wall(-14.6, 26.2, 14.6, 27, { ...stone, turn: FRONT, open: 0.6 });
    m.wall(14.6, 29, 20.6, 31, { ...stone, turn: SIDE });
    ledge(m, [-16.2, 16.2], 29, 2, stone);
    block(m, [-13, 31, 13, 35.4], deep * 0.9, stone);
    ledge(m, [-13.5, 13.5], 34.8, 0.6, stone);
    block(m, [-10.4, 35.4, 10.4, 37.8], deep * 0.75, stone);
    block(m, [-7.8, 37.8, 7.8, 39.8], deep * 0.6, stone);
    m.turned(
      0.6,
      [
        [39.8, 3.4],
        [40.6, 5],
        [41.4, 6],
        [42, 6.2],
      ],
      stone,
    );
  },
};

const minaret = (
  m: Mason,
  x: number,
  foot: number,
  by: number,
  paint: Paint,
) => {
  const at = (y: number) => foot + y * by;
  const half = 2.8 * by;
  m.turned(
    x,
    [
      [at(0), half],
      [at(34.5), half * 0.74],
    ],
    paint,
  );
  for (const y of [11.6, 22.8, 34]) {
    m.turned(
      x,
      [
        [at(y - 1.3), half * 0.86],
        [at(y), half * 1.3],
      ],
      { ...paint, open: 0.5 },
    );
    m.turned(
      x,
      [
        [at(y), half * 1.3],
        [at(y + 1), half * 1.3],
      ],
      paint,
    );
  }
  chhatri(m, x, at(35), 4.6 * by, 8 * by, paint);
};

/** The white tomb on its terrace, with a minaret at each corner. */
export const tajMahal: Drawing = {
  tall: 74.5,
  wide: 100,
  isAlone: true,
  // It has no lights of its own, but its marble catches those of the sky.
  flood: { color: [176, 190, 255], power: 0.3 },
  draw(m) {
    const white: Paint = { color: MARBLE };
    const far: Paint = { ...white, open: 0.8 };
    for (const x of [-40.5, 40.5]) minaret(m, x, 6.6, 0.9, far);
    m.wall(-49.5, 0, 49.5, 6.6, {
      ...white,
      open: 0.76,
      skin: (x, y, into) => {
        const dark =
          0.16 * m.stripe(x, 5.5, 0.22, 0.78) * (y > 1.2 && y < 5.2 ? 1 : 0);
        return dim(into, 1 - dark);
      },
    });
    m.wall(-49.5, 6.2, 49.5, 6.8, { ...white, tilt: 0.7 });
    const foot = 6.6;
    // The drum and the great dome, then the four small ones around it.
    for (const x of [-13.4, 13.4]) chhatri(m, x, foot + 25, 6.6, 13, far);
    m.turned(0, drum(foot + 25, 12.6, foot + 36.5), white);
    m.turned(
      0,
      [
        [foot + 35.6, 13.1],
        [foot + 36.8, 13.1],
      ],
      { ...white, open: 0.7 },
    );
    m.turned(0, onion(foot + 36.8, 12.9, 14.3, foot + 61), white);
    m.turned(
      0,
      [
        [foot + 57.4, 1.9],
        [foot + 58.4, 1.3],
        [foot + 59.6, 0.7],
      ],
      white,
    );
    m.line(
      [
        [0, foot + 59],
        [0, foot + 67.9],
      ],
      [0.9, 0.35],
      { color: [196, 164, 92] },
    );
    for (const x of [-18.6, 18.6]) chhatri(m, x, foot + 25, 8, 15.4, white);
    // Its corners are cut off, so there are walls that look aside.
    const wall = foot + 25;
    const bay = (x: number, wide: number, turn: number) => {
      for (const y of [1.4, 13])
        niche(m, x, wide, [foot + y, foot + y + 6.4, foot + y + 9.8], {
          ...white,
          turn,
          open: 0.5,
        });
    };
    for (const way of [-1, 1]) {
      m.fill([box(20.4 * way, foot, 28.4 * way, wall)], {
        ...white,
        turn: 0.8 * way,
      });
      bay(24.4 * way, 4.4, 0.8 * way);
    }
    m.wall(-20.4, foot, 20.4, wall, white);
    for (const x of [-15.9, 15.9]) bay(x, 5.8, 0);
    m.wall(-28.6, wall - 0.9, 28.6, wall + 0.5, { ...white, open: 0.96 });
    // The tall frame in the middle.
    m.wall(-11.4, foot, 11.4, foot + 32.4, white);
    m.fill(
      [
        both([
          [10.2, foot],
          [10.2, foot + 31],
        ]),
        both([
          [9.2, foot],
          [9.2, foot + 30],
        ]),
      ],
      { ...white, open: 0.62 },
    );
    m.fill([arch(0, 15, foot, foot + 17.5, foot + 26.4, "pointed")], {
      ...white,
      open: 0.5,
    });
    // Half a dome closes it at the back, darker toward the top.
    m.fill([arch(0, 10.6, foot, foot + 13, foot + 18.4, "pointed")], {
      ...white,
      open: 0.36,
    });
    m.fill([arch(0, 4, foot, foot + 5.6, foot + 7.6, "pointed")], {
      ...white,
      open: 0.18,
    });
    for (const x of [-11.4, 11.4, -20.4, 20.4, -28.4, 28.4]) {
      const top = Math.abs(x) < 12 ? 37.4 : 29.6;
      m.line(
        [
          [x, foot],
          [x, foot + top],
        ],
        0.9,
        white,
      );
    }
    for (const x of [-47.2, 47.2]) minaret(m, x, 6.6, 1, white);
  },
};

/** Five fluted storeys, each narrower, with a balcony on top of each. */
export const qutbMinar: Drawing = {
  tall: 72.5,
  wide: 17,
  flood: { color: [255, 200, 132], power: 0.75 },
  draw(m) {
    const red: Rgb = [196, 122, 88];
    const pale: Rgb = [232, 220, 200];
    const storeys: [
      foot: number,
      top: number,
      low: number,
      high: number,
      color: Rgb,
    ][] = [
      [0.8, 29.1, 7.15, 5.3, red],
      [29.1, 44.6, 4.95, 3.95, red],
      [44.6, 57, 3.7, 3, red],
      [57, 64.7, 2.6, 2.2, pale],
      [64.7, 71.6, 2.05, 1.6, red],
    ];
    m.wall(-8.4, 0, 8.4, 0.9, { color: red });
    storeys.forEach(([foot, top, low, high, color], i) => {
      m.turned(
        0,
        [
          [foot, low],
          [top, high],
        ],
        {
          color,
          skin: (angle, y, into) => {
            // Sharp and round ribs by turns, then only round, then only sharp.
            const turn = (angle * 24) / (2 * Math.PI) + 0.5;
            const rib = turn - Math.floor(turn);
            const isSharp = i === 2 || (i === 0 && Math.floor(turn) % 2 === 0);
            const fold = isSharp
              ? 1 - 2 * Math.abs(rib - 0.5)
              : Math.sin(rib * Math.PI) ** 0.6;
            const deep = i < 3 ? 0.42 : 0.1;
            const high = (y - foot) / (top - foot);
            const bands = i === 0 ? 5 : i < 3 ? 2 : 0;
            const inBand = bands && (high * bands + 0.35) % 1 < 0.17;
            const marble = i === 4 && high > 0.1 && high < 0.34;
            const by = inBand ? 0.8 + 0.12 * fold : 1 - deep * (1 - fold);
            for (let c = 0; c < 3; c++)
              into[c] = (marble ? pale[c] : into[c]) * by;
            return undefined;
          },
        },
      );
      // The balcony rests on a honeycomb of small brackets.
      const out = high + (i < 4 ? 1.35 - 0.14 * i : 0.5);
      m.turned(
        0,
        [
          [top - 1.9, high],
          [top - 0.3, out],
        ],
        {
          color,
          open: 0.5,
          skin: (angle, y, into) => {
            return dim(
              into,
              0.82 +
                0.3 *
                  m.stripe(
                    angle * out + (y > top - 1.1 ? 0.4 : 0),
                    0.9,
                    0,
                    0.5,
                  ),
            );
          },
        },
      );
      m.turned(
        0,
        [
          [top - 0.3, out],
          [top + 0.8, out],
        ],
        { color },
      );
    });
  },
};

/** A tall pointed arch between two lower ones, with four turrets above. */
export const gatewayOfIndia: Drawing = {
  tall: 26,
  wide: 46,
  isInWater: true,
  flood: { color: [255, 204, 128], power: 0.8 },
  draw(m) {
    const stone: Paint = { color: [226, 196, 148] };
    const deep = 2.6;
    const turret = (x: number, foot: number, by: number, paint: Paint) => {
      m.turned(
        x,
        [
          [foot, 1.35 * by],
          [foot + 5.6 * by, 1.25 * by],
        ],
        paint,
      );
      m.turned(
        x,
        [
          [foot + 5.2 * by, 1.7 * by],
          [foot + 5.8 * by, 1.7 * by],
        ],
        paint,
      );
      m.turned(
        x,
        onion(foot + 5.8 * by, 1.15 * by, 1.35 * by, foot + 8.6 * by),
        paint,
      );
    };
    m.wall(-23, 0, 21.4, 1.2, { ...stone, turn: FRONT, open: 0.7 });
    for (const x of [-6.6, 9]) turret(x, 17.4, 0.94, { ...stone, open: 0.7 });
    block(m, [-21, 1.2, 17, 13.6], deep, stone);
    ledge(m, [-21.8, 17.8], 12.4, 0.5, stone);
    // Pierced parapet on both wings.
    for (const [from, to] of [
      [-21, -11.4],
      [7.4, 17],
    ])
      m.wall(from, 13.6, to, 15, {
        ...stone,
        turn: FRONT,
        skin: (x, _y, into) => {
          return dim(into, 1 - 0.34 * m.stripe(x, 1.5, 0.25, 0.75));
        },
      });
    block(m, [-11.4, 1.2, 7.4, 18.4], deep * 0.8, stone);
    // The middle part has a deep frame, brackets and a carved band.
    m.wall(-11.4, 15.6, 7.4, 16.6, { ...stone, turn: FRONT, open: 0.66 });
    ledge(m, [-12.4, 8.4], 17, 0.7, stone);
    m.wall(-11.4, 18.4, 7.4, 19.6, { ...stone, turn: FRONT, open: 0.94 });
    gate(m, arch(-2, 9.6, 1.2, 9.4, 14.4, "pointed"), 1.5, stone);
    for (const x of [-16.2, 12.2]) {
      m.fill([arch(x, 5.9, 1.2, 7, 10.4, "pointed")], {
        ...stone,
        turn: FRONT,
        open: 0.66,
      });
      gate(m, arch(x, 4.5, 1.2, 6.2, 9, "pointed"), 0.8, stone);
    }
    for (const x of [-9.9, 5.9]) {
      niche(m, x, 1.5, [3, 7, 8.2], { ...stone, turn: FRONT, open: 0.5 });
      niche(m, x, 1.5, [9.6, 12.6, 13.8], { ...stone, turn: FRONT, open: 0.5 });
    }
    for (const x of [-10.8, 6.8]) turret(x, 17.4, 1, stone);
  },
};

/** Two steel peaks with a hanging road between them, no pier in the river. */
export const howrahBridge: Drawing = {
  tall: 85,
  wide: 424,
  room: 470,
  isInWater: true,
  flood: { color: [228, 206, 236], power: 0.5 },
  draw(m) {
    const steel: Paint = { color: [176, 184, 190] };
    // Seen at a slant, so the length is drawn in.
    const top = smooth(
      [
        [-206, 17],
        [-186, 26],
        [-164, 48],
        [-142, 84],
        [-120, 58],
        [-92, 42],
        [-54, 35],
        [0, 39],
        [54, 35],
        [92, 42],
        [120, 58],
        [142, 84],
        [164, 48],
        [186, 26],
        [206, 17],
      ],
      6,
    );
    const low: Ring = [
      [-206, 13],
      [-142, 15],
      [-92, 23],
      [-54, 26],
      [0, 27],
      [54, 26],
      [92, 23],
      [142, 15],
      [206, 13],
    ];
    for (const [dx, paint] of [
      [7, { ...steel, open: 0.6 }],
      [0, steel],
    ] as [number, Paint][]) {
      truss(
        m,
        top.map(([x, y]) => [x + dx, y]),
        low.map(([x, y]) => [x + dx, y]),
        38,
        1.7,
        paint,
      );
      for (const x of [-142, 142]) {
        m.line(
          [
            [x + dx - 3, 0],
            [x + dx - 1.2, 84],
          ],
          [4.4, 2.8],
          paint,
        );
        m.line(
          [
            [x + dx + 3, 0],
            [x + dx + 1.2, 84],
          ],
          [4.4, 2.8],
          paint,
        );
      }
    }
    for (const x of [-142, 142])
      m.wall(x - 11, -4, x + 17, 5, { color: [150, 138, 124] });
    for (const x of spread(27, -130, 130))
      m.line(
        [
          [x, 11],
          [x, 15 + 12 * (1 - (x / 142) ** 2)],
        ],
        0.6,
        steel,
      );
    m.wall(-212, 8.4, 213, 12, { ...steel, open: 0.62 });
    m.wall(-212, 12, 213, 13, { ...steel, tilt: 0.5 });
    for (const x of spread(19, -196, 196))
      m.spark(x, 15, 2.2, [255, 214, 150], 0.8);
  },
};

/** Four minarets on the corners of a square block, an arch on each side. */
export const charminar: Drawing = {
  tall: 56,
  wide: 36,
  flood: { color: [255, 206, 120], power: 0.75 },
  draw(m) {
    const lime: Paint = { color: [230, 208, 168] };
    const tower = (x: number, by: number, paint: Paint) => {
      const at = (y: number) => y * by + (1 - by) * 6;
      m.turned(
        x,
        [
          [at(0), 2.7 * by],
          [at(27), 2.3 * by],
          [at(44.5), 1.75 * by],
        ],
        {
          ...paint,
          skin: (angle, y, into) => {
            return dim(
              into,
              1 -
                0.16 * m.stripe(angle * 2.2, 1.15, 0, 0.3) -
                0.14 * m.stripe(y, 5.4, 0, 0.1),
            );
          },
        },
      );
      for (const y of [18.4, 28.4, 36.4, 43.8]) {
        m.turned(
          x,
          [
            [at(y - 1.2), 2.1 * by],
            [at(y), 3.1 * by],
          ],
          { ...paint, open: 0.5 },
        );
        m.turned(
          x,
          [
            [at(y), 3.1 * by],
            [at(y + 1.4), 3.1 * by],
          ],
          {
            ...paint,
            skin: (angle, _y, into) => {
              return dim(
                into,
                1 - 0.3 * m.stripe(angle * 3.1, 1.1, 0.25, 0.75),
              );
            },
          },
        );
      }
      m.turned(
        x,
        [
          [at(45), 1.7 * by],
          [at(47), 1.6 * by],
        ],
        paint,
      );
      m.turned(x, onion(at(47), 1.5 * by, 2.05 * by, at(53)), paint);
      m.line(
        [
          [x, at(52)],
          [x, at(56)],
        ],
        0.4 * by,
        paint,
      );
    };
    const [left, right, deep] = [-14.4, 6.6, 8.4];
    tower(right + deep - 21 + 4.6, 0.9, { ...lime, open: 0.72 });
    block(m, [left, 0, right, 26], deep, lime);
    tower(right + deep, 0.96, lime);
    // The side has the same arch, seen at a slant.
    m.fill([arch(right + deep / 2 + 0.7, 3.6, 0, 9, 14.6, "pointed")], {
      ...lime,
      turn: SIDE,
      open: 0.34,
    });
    for (const [y, tall, count] of [
      [17.2, 3, 13],
      [22.4, 2.6, 15],
    ] as [number, number, number][]) {
      ledge(m, [left - 0.8, right + 0.8], y - 0.6, 0.5, lime);
      for (const x of spread(count, left + 3.6, right - 3.6))
        niche(
          m,
          x,
          0.8,
          [y, y + tall * 0.6, y + tall],
          { ...lime, turn: FRONT, open: 0.42 },
          "round",
        );
    }
    ledge(m, [left - 0.6, right + 0.6], 25.6, 0.7, lime);
    m.wall(left, 26, right, 28, {
      ...lime,
      turn: FRONT,
      skin: (x, y, into) => {
        return dim(
          into,
          y < 27.4 ? 1 - 0.36 * m.stripe(x, 1.3, 0.25, 0.75) : 1,
        );
      },
    });
    const middle = (left + right) / 2;
    m.fill([arch(middle, 13.6, 0, 9.4, 16.4, "pointed")], {
      ...lime,
      turn: FRONT,
      open: 0.66,
    });
    gate(m, arch(middle, 11, 0, 8.6, 14.8, "pointed"), 2.2, lime);
    m.turned(
      middle,
      [
        [17.6, 0.05],
        [17.9, 0.9],
        [18.8, 1.25],
        [19.7, 0.9],
        [20, 0.05],
      ],
      { color: [246, 242, 230] },
    );
    tower(left, 1, lime);
    tower(right, 1, lime);
  },
};

/** A pink screen of small domed bays, storey on storey, like a crown. */
export const hawaMahal: Drawing = {
  tall: 26.5,
  wide: 34,
  flood: { color: [255, 196, 140], power: 0.6 },
  draw(m) {
    const pink: Paint = { color: [236, 148, 122] };
    const white: Rgb = [250, 232, 214];
    const roof: Paint = { color: [214, 124, 100] };
    const trim: Paint = { color: white };
    const bay = (x: number, y: number, half: number, tall: number) => {
      const body = tall * 0.64;
      m.turned(
        x,
        [
          [y - 0.7, half * 0.2],
          [y, half],
        ],
        { ...pink, open: 0.5 },
      );
      m.turned(
        x,
        [
          [y, half],
          [y + body, half],
        ],
        {
          ...pink,
          skin: (angle, at, into) => {
            const high = (at - y) / body;
            // Each of its sides has a small window under a white line.
            const pane =
              high > 0.32 && high < 0.82
                ? m.stripe(angle, 1.05, 0.72, 1.28)
                : 0;
            const line =
              m.stripe(at - y, body, 0.16, 0.25) +
              m.stripe(at - y, body, 0.88, 1);
            for (let c = 0; c < 3; c++) {
              into[c] *= 1 - 0.52 * pane;
              into[c] += (white[c] - into[c]) * 0.6 * Math.min(1, line);
            }
            return pane * 0.7 * m.room(Math.round(x * 2), Math.round(y), 3);
          },
        },
      );
      m.turned(
        x,
        [
          [y + body, half * 1.18],
          [y + body + 0.24, half * 1.18],
        ],
        trim,
      );
      m.turned(x, cap(y + body + 0.24, half * 0.98, y + tall * 0.94), roof);
      m.line(
        [
          [x, y + tall * 0.9],
          [x, y + tall * 1.16],
        ],
        0.18,
        { color: [226, 184, 96] },
      );
    };
    // The plain wall at street level, with its doors.
    m.wall(-16.4, 0, 16.4, 6.4, pink);
    for (const x of spread(9, -14, 14))
      niche(m, x, 1.9, [0, 3, 4.4], { ...pink, open: 0.4 }, "round");
    m.wall(-16.8, 6, 16.8, 6.5, trim);
    const rows: [
      foot: number,
      tall: number,
      count: number,
      half: number,
      wall: number,
    ][] = [
      [6.9, 4.9, 13, 1.02, 16],
      [11.8, 4.7, 13, 1.02, 16],
      [16.4, 4, 7, 1.05, 9.6],
      [20, 3.5, 5, 0.95, 6.4],
      [23, 3.1, 3, 0.8, 3.4],
    ];
    for (const [foot, tall, count, half, wall] of rows) {
      m.wall(-wall, foot - 0.5, wall, foot + tall * 0.82, {
        ...pink,
        open: 0.72,
      });
      m.wall(
        -wall - 0.2,
        foot + tall * 0.8,
        wall + 0.2,
        foot + tall * 0.88,
        trim,
      );
      // Rounded shoulders where the crown steps in.
      if (count < 13)
        for (const way of [-1, 1])
          m.turned(
            way * (wall + 0.5),
            cap(foot - 0.4, 1.3, foot + tall * 0.4),
            pink,
          );
      for (const x of spread(count, -wall + half + 0.2, wall - half - 0.2))
        bay(x, foot, half, tall);
    }
  },
};

/** A small golden house in the middle of its pool, white below. */
export const goldenTemple: Drawing = {
  tall: 17.6,
  wide: 42,
  isInWater: true,
  flood: { color: [255, 214, 130], power: 0.85 },
  draw(m) {
    const gold: Paint = { color: [255, 184, 74] };
    const white: Paint = { color: MARBLE };
    // The way over the water, out to its gate.
    m.wall(6, 0, 36, 0.9, { ...white, turn: SIDE });
    for (const x of spread(15, 8.6, 35.4))
      m.line(
        [
          [x, 0.9],
          [x, 2],
        ],
        0.16,
        white,
      );
    m.line(
      [
        [7, 1.9],
        [36, 1.9],
      ],
      0.16,
      white,
    );
    m.wall(-10, 0, 10.4, 0.9, { ...white, turn: FRONT, open: 0.7 });
    m.wall(-10, 0.9, 10.4, 1.1, { ...white, tilt: 0.8 });
    const [left, right, deep] = [-7.4, 4.6, 2.6];
    block(m, [left, 1, right, 5.1], deep, white);
    for (const x of spread(3, left + 2.4, right - 2.4))
      niche(
        m,
        x,
        x === -1.4 ? 2.6 : 1.9,
        [1, 3, 4.2],
        { ...white, turn: FRONT, open: 0.4, flood: 1.3 },
        "pointed",
      );
    ledge(m, [left - 0.5, right + 0.5], 5.1, 0.3, gold);
    block(m, [left, 5.4, right, 9.4], deep, gold);
    for (const x of spread(5, left + 1.5, right - 1.5))
      niche(
        m,
        x,
        1.4,
        [6, 7.7, 8.5],
        { ...gold, turn: FRONT, open: 0.44 },
        "round",
      );
    ledge(m, [left - 0.7, right + 0.7], 9.4, 0.4, gold);
    // A row of small domes along the roof, a larger one at each corner.
    for (const x of spread(9, left + 1.9, right - 1.9))
      m.turned(x, onion(9.9, 0.4, 0.55, 11.2), gold);
    for (const [x, by] of [
      [right + deep, 0.86],
      [left, 1],
      [right, 1],
    ]) {
      m.turned(x, drum(9.8, 0.95 * by, 11.2), { ...gold, open: 0.5 });
      m.turned(
        x,
        [
          [11.2, 1.35 * by],
          [11.5, 1.35 * by],
        ],
        gold,
      );
      m.turned(x, onion(11.5, 1 * by, 1.2 * by, 11.5 + 2.2 * by), gold);
    }
    const middle = (left + right) / 2 + 0.7;
    block(m, [middle - 3.1, 9.8, middle + 2.6, 12.2], 1, {
      ...gold,
      open: 0.74,
    });
    m.turned(
      middle,
      [
        [12.1, 3.5],
        [12.5, 3.5],
      ],
      gold,
    );
    // Low and ribbed, like a lotus turned over.
    m.turned(
      middle,
      smooth(
        [
          [2.9, 12.5],
          [3.25, 13.2],
          [2.95, 14.2],
          [1.9, 15.2],
          [0.7, 15.9],
          [0.25, 16.4],
        ],
        4,
      ).map(([r, y]) => [y, r]),
      {
        ...gold,
        skin: (angle, _y, into) => {
          return dim(into, 1 - 0.2 * m.stripe(angle * 3.2, 0.95, 0, 0.35));
        },
      },
    );
    m.line(
      [
        [middle, 16],
        [middle, 17.6],
      ],
      [0.3, 0.12],
      gold,
    );
  },
};

/** Nets on long bent poles that tip into the water, stones as weights. */
export const fishingNets: Drawing = {
  tall: 13,
  wide: 58,
  isInWater: true,
  isBySea: true,
  draw(m) {
    const net = (x: number, by: number, lift: number, paint: Paint) => {
      const at = (dx: number, y: number): [number, number] => [
        x + dx * by,
        y * by,
      ];
      // A frame on stilts, and a long arm that reaches out over the water.
      m.wall(x - 2 * by, 0, x + 8.5 * by, 1.1 * by, { ...paint, open: 0.5 });
      for (const dx of [-1, 1.6, 4.6, 7.6])
        m.line([at(dx, -1), at(dx, 1.2)], 0.3 * by, paint);
      const tip = at(-8.2, 9.6 + lift);
      m.line([at(3.4, 1), at(-1, 6), tip], [0.52 * by, 0.3 * by], paint);
      m.line([at(0.4, 1), at(-1, 6), tip], [0.46 * by, 0.26 * by], paint);
      const mast = at(2, 11.4);
      m.line([at(1.4, 1), mast], 0.42 * by, paint);
      m.line([at(3.8, 1), mast], 0.42 * by, paint);
      m.line([tip, mast, at(9.4, 6.4 - lift)], 0.15 * by, paint);
      for (let i = 0; i < 4; i++) {
        const [sx, sy] = at(5 + 1.3 * i, 9.3 - 0.85 * i - lift);
        m.line(
          [
            [sx, sy],
            [sx, sy - 2.2 * by],
          ],
          0.1 * by,
          paint,
        );
        m.turned(
          sx,
          [
            [sy - 3 * by, 0.2 * by],
            [sy - 2.6 * by, 0.42 * by],
            [sy - 2.1 * by, 0.2 * by],
          ],
          { ...paint, color: [128, 120, 112] },
        );
      }
      // Four poles bow down from the tip and hold the corners of the net.
      const rim = 3 + lift;
      const corner = [-9.6, -3.6, 4.2, 9].map((dx): [number, number] => [
        tip[0] + dx * by,
        (rim + (Math.abs(dx) < 5 ? 0.9 : 0)) * by,
      ]);
      for (const [cx, cy] of corner) {
        const out = cx - tip[0];
        m.line(
          smooth(
            [
              [tip[0], tip[1]],
              [tip[0] + out * 0.52, tip[1] - 0.9 * by],
              [cx, cy],
            ],
            5,
          ),
          0.26 * by,
          paint,
        );
      }
      const [a, , , d] = corner;
      const sag: Ring = Array.from({ length: 11 }, (_, i) => {
        const t = i / 10;
        return [
          a[0] + (d[0] - a[0]) * t,
          a[1] - 2.4 * by * Math.sin(Math.PI * t) ** 0.8,
        ];
      });
      m.fill([[...sag, corner[2], corner[1]]], {
        color: [150, 150, 142],
        mesh: (px, y) =>
          0.2 +
          0.24 * m.stripe(px + y, 1 * by, 0, 0.35) +
          0.2 * m.stripe(px - y, 1 * by, 0, 0.35),
      });
      m.line([a, corner[1], corner[2], d], 0.16 * by, paint);
      m.line(sag, 0.14 * by, paint);
    };
    const wood: Paint = { color: [120, 94, 70], open: 0.7 };
    net(23, 0.62, 0.2, wood);
    net(10, 0.78, 1.4, wood);
    net(-7.5, 1, 0.4, wood);
  },
};

/** A long granite front, tall columns over wide steps, and a great dome. */
export const vidhanaSoudha: Drawing = {
  tall: 46,
  wide: 158,
  room: 240,
  flood: { color: [255, 222, 176], power: 0.6 },
  draw(m) {
    const stone: Paint = { color: [206, 200, 190] };
    const windows = (x: number, y: number, into: Rgb) => {
      const pane =
        m.stripe(x, 4.4, 0.28, 0.72) * m.stripe(y - 1.4, 5.6, 0.22, 0.72);
      for (let c = 0; c < 3; c++) into[c] *= 1 - 0.5 * pane;
      return pane * m.room(Math.floor(x / 4.4), Math.floor(y / 5.6), 5);
    };
    const dome = (x: number, foot: number, half: number, by = 1) => {
      m.turned(x, drum(foot, half * 0.86, foot + half * 0.9), {
        ...stone,
        open: 0.46,
      });
      for (const at of [-0.78, -0.28, 0.28, 0.78])
        m.line(
          [
            [x + at * half, foot],
            [x + at * half, foot + half * 0.9],
          ],
          half * 0.17,
          stone,
        );
      m.turned(
        x,
        [
          [foot + half * 0.9, half * 1.12],
          [foot + half * 1.08, half * 1.12],
        ],
        stone,
      );
      m.turned(
        x,
        onion(
          foot + half * 1.08,
          half * 0.86,
          half * 0.98,
          foot + half * (2.5 * by),
        ),
        stone,
      );
    };
    m.wall(-79, 0, 79, 20, { ...stone, skin: windows });
    for (const way of [-1, 1]) {
      m.wall(way > 0 ? 62 : -79, 0, way > 0 ? 79 : -62, 21.6, {
        ...stone,
        skin: windows,
        open: 0.94,
      });
      ledge(m, way > 0 ? [61, 80] : [-80, -61], 21, 0.9, stone);
      dome(way * 70.5, 22, 5);
    }
    ledge(m, [-61, 61], 19.6, 0.9, stone);
    m.wall(-31, 0, 31, 24.4, { ...stone, skin: windows, open: 0.95 });
    for (const way of [-1, 1]) dome(way * 25.5, 25, 4.2);
    // The porch: a dark hall behind twelve columns, over a wide flight of steps.
    m.wall(-21, 0, 21, 26.5, { ...stone, open: 1 });
    m.wall(-19.4, 7, 19.4, 20, { ...stone, open: 0.34 });
    for (const x of spread(12, -18.6, 18.6))
      m.turned(
        x,
        [
          [7, 0.86],
          [20, 0.78],
        ],
        stone,
      );
    ledge(m, [-22, 22], 20.4, 1.1, stone);
    ledge(m, [-22, 22], 26, 0.9, stone);
    m.wall(-26, 0, 26, 7, {
      ...stone,
      tilt: 0.45,
      skin: (_x, y, into) => {
        return dim(into, 1 - 0.16 * m.stripe(y, 1.4, 0, 0.5));
      },
    });
    dome(0, 27.4, 7.6, 0.92);
    m.line(
      [
        [0, 43],
        [0, 46],
      ],
      1.2,
      { color: [226, 190, 104] },
    );
  },
};

/** A temple tower of the south: many tiers of painted figures, a barrel on top. */
const gopuram = (
  tiers: number,
  tall: number,
  base: number,
  /** The colour of the painted figures, taken together. */
  hue: Rgb,
  /** How far the wall around the temple reaches, if it is in view. */
  wall = 0,
): Drawing => ({
  tall,
  wide: base + 2 + wall * 2,
  flood: { color: [255, 226, 180], power: 0.5 },
  draw(m) {
    const colors: Rgb[] = [
      [86, 160, 200],
      [220, 128, 120],
      [244, 194, 104],
      [104, 176, 130],
      [240, 214, 178],
      [214, 104, 78],
    ];
    const granite: Paint = { color: [172, 158, 140] };
    const stone = tall * 0.17;
    const roof = tall * 0.87;
    const half = (y: number) => {
      const t = (y - stone) / (roof - stone);
      return (base / 2) * (0.93 - 0.52 * t ** 0.86);
    };
    if (wall > 0) {
      // Red and white stripes, as on the walls of the temples of the south.
      const end = base / 2 + wall;
      m.wall(-end, 0, end, stone * 0.62, {
        color: [240, 232, 218],
        open: 0.8,
        skin: (x, y, into) => {
          if (y < stone * 0.54)
            tint(into, [190, 84, 68], m.stripe(x, 3, 0, 0.5));
          return undefined;
        },
      });
    }
    m.wall(-base / 2, 0, base / 2, stone, {
      ...granite,
      skin: (x, y, into) => {
        return dim(
          into,
          1 -
            0.22 * m.stripe(x, base / 11, 0, 0.3) -
            0.16 * m.stripe(y, stone / 4, 0, 0.2),
        );
      },
    });
    m.fill([box(-base * 0.085, 0, base * 0.085, stone * 0.82)], {
      ...granite,
      open: 0.2,
    });
    const step = (roof - stone) / tiers;
    for (let i = 0; i < tiers; i++) {
      const [y0, y1] = [stone + i * step, stone + (i + 1) * step];
      const [wide, next] = [half(y0), half(y1)];
      m.fill(
        [
          both([
            [wide, y0],
            [wide * 0.97, y0 + step * 0.78],
            [next, y1],
          ]),
        ],
        {
          color: [226, 194, 158],
          skin: (x, y, into) => {
            // Rows of figures, each painted its own colour.
            const cell = Math.max(step * 0.24, m.dot * 1.5);
            const at = Math.floor(x / cell);
            const row = Math.floor((y - y0) / (step * 0.4));
            const pick = hash(at, row + i * 7, 41);
            const paint = colors[Math.floor(pick * colors.length)];
            const relief = 0.78 + 0.4 * hash(at, row + i * 7, 43);
            for (let c = 0; c < 3; c++)
              into[c] =
                (into[c] * 0.2 + hue[c] * 0.3 + paint[c] * 0.5) * relief;
            return undefined;
          },
        },
      );
      // A shelf at the foot of each tier, in its own shadow above.
      m.wall(-wide * 1.02, y0 - step * 0.05, wide * 1.02, y0 + step * 0.07, {
        color: [226, 208, 184],
        tilt: 0.3,
      });
      m.wall(-wide * 0.98, y0 + step * 0.8, wide * 0.98, y0 + step * 0.92, {
        color: [150, 124, 110],
        open: 0.5,
      });
      m.fill(
        [box(-wide * 0.1, y0 + step * 0.08, wide * 0.1, y0 + step * 0.72)],
        { ...granite, open: 0.2 },
      );
      for (const way of [-1, 1])
        m.fill(
          [
            both(
              [
                [wide * 0.17, y0 + step * 0.08],
                [wide * 0.15, y0 + step * 0.9],
              ],
              way * wide * 0.52,
            ),
          ],
          { color: [222, 198, 172], open: 0.95 },
        );
    }
    const top = half(roof);
    m.fill(
      [
        both(
          smooth(
            [
              [top * 1.04, roof],
              [top * 1.1, roof + tall * 0.035],
              [top * 0.9, roof + tall * 0.075],
              [top * 0.62, roof + tall * 0.09],
            ],
            4,
          ),
        ),
      ],
      {
        color: [206, 170, 128],
        tilt: 0.3,
        skin: (x, _y, into) => {
          return dim(into, 1 - 0.22 * m.stripe(x, top / 5, 0, 0.4));
        },
      },
    );
    for (const way of [-1, 1])
      m.turned(
        way * top * 1.02,
        cap(roof + tall * 0.005, top * 0.2, roof + tall * 0.088),
        { color: [214, 160, 120] },
      );
    for (const x of spread(tiers, -top * 0.8, top * 0.8)) {
      const foot = roof + tall * 0.082;
      const pot: Profile = [
        [foot, 0.2],
        [foot + tall * 0.012, tall * 0.0085],
        [foot + tall * 0.026, 0.16],
        [tall, 0.04],
      ];
      m.turned(x, pot, { color: [232, 190, 92] });
    }
  },
});

export const maduraiTower = gopuram(9, 51.9, 34, [232, 160, 120], 22);
export const chennaiTower = gopuram(7, 37, 23, [120, 172, 186]);
