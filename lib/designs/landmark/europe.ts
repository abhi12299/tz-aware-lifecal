import { noise2, type Rgb } from "../land/canvas";
import { clamp } from "../svg";
import { box, type Paint, type Profile, type Ring } from "./kit";
import { lattice } from "./lattice";
import { block, dim, FRONT, ledge, niche, SIDE, tint } from "./parts";
import { arch, ball, both, cap, drum, onion, smooth, spread } from "./shapes";
import type { Drawing } from "./types";

const GOLD: Rgb = [255, 190, 84];
const LEAD: Rgb = [146, 160, 170];

const _turnedBy = (points: Ring): Profile => points.map(([r, y]) => [y, r]);

/** Weathered stone: patches a few metres wide, and finer ones in them. */
const rough =
  (wide: number, deep: number, seed: number) =>
  (x: number, y: number, into: Rgb) =>
    dim(
      into,
      1 +
        deep *
          (noise2(x / wide, y / wide / 1.7, seed) +
            0.5 * noise2((x * 2.7) / wide, (y * 2.1) / wide, seed + 1) -
            0.8),
    );

export const eiffelTower: Drawing = {
  tall: 330,
  wide: 126,
  flood: { color: [255, 186, 92], power: 1.05 },
  draw(m) {
    const iron: Paint = { color: [150, 120, 92] };
    const outer = smooth(
      [
        [62.4, 0],
        [48, 28],
        [35, 57.6],
        [26, 85],
        [19.4, 115.7],
        [13.6, 150],
        [9.4, 195],
        [6.4, 240],
        [5, 276],
      ],
      5,
    );
    const inner = smooth(
      [
        [37.4, 0],
        [28.4, 28],
        [19, 57.6],
        [12.4, 85],
        [7.4, 115.7],
        [3.6, 150],
        [0, 192],
        [0, 276],
      ],
      5,
    );
    lattice(m, { outer, inner }, iron, 3.4);
    const span: Ring = Array.from({ length: 17 }, (_, i) => {
      const angle = (i / 16) * Math.PI;
      return [33 * Math.cos(angle), 13 + 28 * Math.sin(angle)];
    });
    m.line(span, 4, { ...iron, open: 0.7 });
    const deck = (y: number, half: number, tall: number) => {
      m.wall(-half, y - tall * 0.4, half, y, { ...iron, open: 0.5 });
      m.wall(-half, y, half, y + tall, iron);
      m.wall(-half, y + tall, half, y + tall * 1.25, { ...iron, tilt: 0.8 });
    };
    m.wall(-33, 50, 33, 57, {
      ...iron,
      open: 0.66,
      mesh: (x) => 0.55 + 0.4 * m.stripe(x, 9, 0, 0.3),
    });
    deck(57, 36.4, 5.6);
    deck(115, 21, 5);
    m.turned(
      0,
      [
        [274, 5.4],
        [277, 8.4],
        [283, 8.4],
        [284, 6.4],
        [291, 6],
        [296, 3.4],
        [302, 2.6],
      ],
      iron,
    );
    m.line(
      [
        [0, 300],
        [0, 330],
      ],
      [3.2, 1.3],
      iron,
    );
    for (const way of [-1, 1])
      m.wall(way > 0 ? 36.5 : -63.4, -3, way > 0 ? 63.4 : -36.5, 2, {
        ...iron,
        open: 0.4,
      });
  },
};

/** The clock tower, with the beginning of the long palace beside it. */
export const elizabethTower: Drawing = {
  tall: 96,
  wide: 62,
  flood: { color: [255, 206, 130], power: 0.62 },
  draw(m) {
    const stone: Paint = { color: [218, 190, 142] };
    const iron: Paint = { color: [92, 102, 108] };
    const ribs =
      (pitch: number, dark: number) => (x: number, y: number, into: Rgb) => {
        dim(
          into,
          1 -
            dark * m.stripe(x, pitch, 0.3, 0.7) -
            0.12 * m.stripe(y, 8, 0, 0.12),
        );
        return 0;
      };
    // The palace: tall windows, buttresses and a row of pinnacles.
    m.wall(-6, 0, 40, 24, {
      ...stone,
      turn: FRONT,
      open: 0.8,
      skin: (x, y, into) => {
        const pane =
          m.stripe(x + 6, 4.6, 0.3, 0.8) * m.stripe(y - 1, 11, 0.14, 0.84);
        dim(into, 1 - 0.46 * pane);
        return (
          pane * 0.7 * m.room(Math.floor((x + 6) / 4.6), Math.floor(y / 11), 4)
        );
      },
    });
    m.wall(-6, 23.4, 40, 25.4, { ...stone, skin: ribs(1.6, 0.4) });
    for (const x of spread(11, -6, 40)) {
      m.wall(x - 0.6, 0, x + 0.6, 27, stone);
      m.fill(
        [
          both(
            [
              [0.9, 27],
              [0.1, 31.5],
            ],
            x,
          ),
        ],
        stone,
      );
    }
    m.fill(
      [
        [
          [-6, 25.4],
          [40, 25.4],
          [36, 32],
          [-6, 32],
        ],
      ],
      { ...iron, tilt: 0.5 },
    );
    const [left, right, deep] = [-19, -8.6, 3.4];
    const middle = (left + right) / 2;
    block(m, [left, 0, right, 48], deep, { ...stone, skin: ribs(2.6, 0.28) });
    for (const x of [left, right, right + deep])
      m.wall(x - 0.5, 0, x + 0.5, 48, stone);
    ledge(m, [left - 0.7, right + 0.7], 48, 1, stone);
    // The clock stage is a little wider, under a dark iron roof.
    block(m, [left - 0.6, 49, right + 0.6, 62], deep, stone);
    m.wall(left + 0.6, 50.3, right - 0.6, 60.8, { ...stone, open: 0.6 });
    const dial = (x: number, wide: number, turn: number) => {
      const face = (r: number, paint: Paint) =>
        m.fill(
          [
            Array.from({ length: 24 }, (_, i): [number, number] => [
              x + r * wide * Math.cos((i / 12) * Math.PI),
              55.5 + r * Math.sin((i / 12) * Math.PI),
            ]),
          ],
          { turn, ...paint },
        );
      face(4.5, { color: GOLD, open: 0.8 });
      face(3.9, {
        color: [250, 246, 230],
        open: 1,
        skin: () => 0.92 * Math.min(1, m.darkness * 1.5),
        glow: [255, 240, 204],
      });
    };
    dial(middle, 1, FRONT);
    dial(right + deep / 2 + 0.7, 0.3, SIDE);
    const hands: Paint = { color: [40, 46, 60] };
    m.line(
      [
        [middle, 55.5],
        [middle + 1.5, 57.2],
      ],
      0.7,
      hands,
    );
    m.line(
      [
        [middle, 55.5],
        [middle - 0.7, 58.8],
      ],
      0.5,
      hands,
    );
    ledge(m, [left - 1.1, right + 1.1], 62, 0.9, stone);
    block(m, [left, 63, right, 68], deep, {
      ...stone,
      skin: (x, _y, into) =>
        dim(into, 1 - 0.55 * m.stripe(x - left, 1.5, 0.25, 0.8)),
    });
    const roof = (y0: number, half0: number, y1: number, half1: number) => {
      const cx = middle + deep / 2;
      m.fill(
        [
          [
            [cx - half0, y0],
            [cx + half0, y0],
            [cx + half1, y1],
            [cx - half1, y1],
          ],
        ],
        { ...iron, turn: FRONT, tilt: 0.3 },
      );
      m.fill(
        [
          [
            [cx + half0 * 0.5, y0],
            [cx + half0, y0],
            [cx + half1, y1],
            [cx + half1 * 0.5, y1],
          ],
        ],
        { ...iron, turn: SIDE, tilt: 0.3 },
      );
    };
    roof(68, 7.6, 77.5, 4);
    m.wall(middle + deep / 2 - 3.8, 77.5, middle + deep / 2 + 3.8, 81, {
      color: GOLD,
      open: 0.6,
      skin: (x, _y, into) => dim(into, 1 - 0.5 * m.stripe(x, 1.5, 0.3, 0.8)),
    });
    roof(81, 4.2, 92, 0.4);
    m.line(
      [
        [middle + deep / 2, 91],
        [middle + deep / 2, 96],
      ],
      0.6,
      { color: GOLD },
    );
  },
};

/** Rings of arches, the outer one broken off on one side. */
export const colosseum: Drawing = {
  tall: 48.5,
  wide: 190,
  room: 232,
  flood: { color: [255, 196, 116], power: 0.5 },
  draw(m) {
    const stone: Rgb = [224, 196, 150];
    const step = (2 * Math.PI) / 80;
    /** How much of a dot lies in an arch, from the angle and the height. */
    const hole = (
      angle: number,
      y: number,
      r: number,
      foot: number,
      wide: number,
      tall: number,
    ) => {
      const place = angle / step + 0.5;
      const dx = Math.abs(place - Math.floor(place) - 0.5) * step * r;
      const up = y - foot;
      const half = wide / 2;
      const spring = tall - half;
      if (up < 0 || up > tall) return 0;
      const edge =
        up < spring
          ? half
          : Math.sqrt(Math.max(0, half * half - (up - spring) ** 2));
      return clamp((edge - dx) / m.dot + 0.5, 0, 1);
    };
    const wall = (
      r: number,
      floors: number[],
      top: number,
      mesh?: Paint["mesh"],
      open = 0.88,
    ) =>
      m.turned(0, drum(0, r, top), {
        color: stone,
        open,
        mesh,
        skin: (angle, y, into) => {
          let inside = 0;
          for (const foot of floors) {
            inside = Math.max(inside, hole(angle, y, r, foot + 1, 4.4, 7.6));
            if (y > foot + 9.2 && y < foot + 10.4) dim(into, 0.8);
          }
          // Small square windows in the plain storey at the top.
          if (y > 37)
            inside = Math.max(
              inside,
              0.9 *
                m.stripe(angle, step * 2, 0.4, 0.6) *
                m.stripe(y - 41.6, 20, 0, 0.12),
            );
          dim(into, 1 - 0.7 * inside);
          return inside * 0.62 * Math.min(1, m.darkness * 1.4);
        },
      });
    // Behind the break one sees the inner ring, lower and worn.
    wall(
      82,
      [0, 11.4, 22.6],
      33.6,
      (angle, y) => (y < 30.6 + 3.4 * noise2(angle * 9, 0.5, 12) ? 1 : 0),
      0.7,
    );
    const limit = (y: number) =>
      y > 38 ? 0.3 : y > 24 ? 0.3 + (38 - y) * 0.012 : 0.47 + (24 - y) * 0.006;
    wall(95, [0, 11.4, 23], 48.5, (angle, y) =>
      clamp(((limit(y) - angle) * 95) / m.dot + 0.5, 0, 1),
    );
    // The slope of brick that holds up the broken end.
    m.turned(0, drum(0, 95, 46), {
      color: [196, 138, 104],
      mesh: (angle, y) =>
        clamp(((limit(y) - angle) * 95) / m.dot + 0.5, 0, 1) *
        clamp(((angle - limit(y) + 0.045) * 95) / m.dot + 0.5, 0, 1),
    });
  },
};

/** Eight rings of white columns that lean, beside the cathedral. */
export const towerOfPisa: Drawing = {
  tall: 56,
  wide: 78,
  flood: { color: [255, 234, 200], power: 0.62 },
  draw(m) {
    const marble: Paint = { color: [240, 234, 220] };
    const bands = (_: number, y: number, into: Rgb) =>
      dim(into, 1 - 0.14 * m.stripe(y, 2.6, 0, 0.35));
    // The end of the cathedral and its dome, farther off.
    const far: Paint = { ...marble, open: 0.72 };
    m.wall(-39, 0, 2, 20, {
      ...far,
      skin: (x, y, into) => {
        bands(x, y, into);
        return dim(
          into,
          1 - 0.3 * m.stripe(x, 4.6, 0.25, 0.75) * (y > 3 && y < 11 ? 1 : 0),
        );
      },
    });
    m.fill(
      [
        [
          [-39, 20],
          [2, 20],
          [-1, 26],
          [-39, 26],
        ],
      ],
      { color: LEAD, tilt: 0.5 },
    );
    m.wall(-39, 26, -4, 32, {
      ...far,
      skin: (x, y, into) => {
        bands(x, y, into);
        return dim(into, 1 - 0.3 * m.stripe(x, 3, 0.3, 0.7));
      },
    });
    m.fill(
      [
        [
          [-39, 32],
          [-4, 32],
          [-7, 37],
          [-39, 37],
        ],
      ],
      { color: LEAD, tilt: 0.5 },
    );
    m.turned(-26, drum(34, 8, 39), {
      ...far,
      skin: (angle, _y, into) =>
        dim(into, 1 - 0.36 * m.stripe(angle, 0.3, 0.3, 0.75)),
    });
    m.turned(-26, cap(39, 8, 48.6), { color: LEAD });
    m.line(
      [
        [-26, 48],
        [-26, 51.4],
      ],
      0.8,
      marble,
    );
    const lean = Math.tan((3.97 * Math.PI) / 180);
    const x = 24;
    const pillars =
      (count: number, foot: number, top: number, dark: number) =>
      (angle: number, y: number, into: Rgb) => {
        const post = m.stripe(angle, (2 * Math.PI) / count, 0, 0.3);
        const high = (y - foot) / (top - foot);
        return dim(
          into,
          high > 0.86 ? 1 : 1 - dark * (1 - post) * (high < 0.72 ? 1 : 0.6),
        );
      };
    m.turned(x, drum(-0.4, 8.6, 0.8), marble, lean);
    m.turned(
      x,
      drum(0.6, 7.8, 11),
      { ...marble, skin: pillars(15, 0.6, 11, 0.24) },
      lean,
    );
    for (let i = 0; i < 6; i++) {
      const y = 11 + i * 6;
      m.turned(x, drum(y, 8.4, y + 0.8), marble, lean);
      m.turned(
        x,
        drum(y + 0.8, 7.7, y + 6),
        { ...marble, skin: pillars(30, y + 0.8, y + 6, 0.52) },
        lean,
      );
    }
    m.turned(x, drum(47, 8.4, 48), marble, lean);
    m.turned(
      x,
      drum(48, 5.9, 54.6),
      { ...marble, skin: pillars(12, 48, 54.6, 0.44) },
      lean,
    );
    m.turned(x, drum(54.6, 6.3, 55.4), marble, lean);
  },
};

/** A temple of tall columns on its steep flat rock. */
export const parthenon: Drawing = {
  tall: 52,
  base: 31,
  wide: 150,
  room: 236,
  flood: { color: [255, 226, 176], power: 0.66 },
  draw(m) {
    const marble: Paint = { color: [236, 214, 174] };
    const rock: Rgb = [178, 160, 134];
    const worn = rough(7, 0.5, 31);
    const crag = (x: number, y: number, into: Rgb) => {
      worn(x + y * 0.2, y * 0.5, into);
      // Pines and bushes cover the slope below the cliff.
      return tint(
        into,
        [104, 124, 78],
        clamp((13 - y) / 9 + noise2(x / 5, y / 3, 33) - 0.5, 0, 1) * 0.85,
      );
    };
    const cliff = [
      ...smooth(
        [
          [-75, 0],
          [-66, 6],
          [-60, 16],
          [-57, 28],
        ],
        5,
      ),
      ...smooth(
        [
          [60, 29],
          [63, 17],
          [70, 7],
          [75, 0],
        ],
        5,
      ),
    ];
    m.fill([cliff], { color: rock, turn: FRONT, skin: crag, flood: 0.5 });
    m.fill(
      [
        [
          [26, 0],
          [30, 14],
          [27, 30],
          [52, 30],
          [60, 28],
          [63, 17],
          [70, 7],
          [75, 0],
        ],
      ],
      { color: rock, turn: 0.9, skin: crag, flood: 0.5 },
    );
    // The wall along the edge, and the gate at the western end.
    m.wall(-55, 27.4, 57, 31, {
      color: [204, 184, 150],
      turn: FRONT,
      open: 0.8,
    });
    m.wall(-52, 31, -37, 37, {
      ...marble,
      turn: FRONT,
      open: 0.84,
      skin: (x, y, into) =>
        dim(into, y < 35.4 ? 1 - 0.5 * m.stripe(x + 52, 2.6, 0.36, 1) : 1),
    });
    m.fill(
      [
        [
          [-53, 37],
          [-36, 37],
          [-44.5, 39.6],
        ],
      ],
      marble,
    );
    const base = 30.6;
    const [left, corner, right] = [-24, -1, 43];
    // Its narrow front looks left of us, its long side right.
    m.wall(left - 1, base, corner, base + 1.6, {
      ...marble,
      turn: FRONT,
      open: 0.92,
    });
    m.wall(corner, base, right + 1, base + 1.6, {
      ...marble,
      turn: 0.8,
      open: 0.92,
    });
    m.wall(left + 2, base + 1.6, right - 2, base + 12, {
      ...marble,
      open: 0.3,
      flood: 1.5,
    });
    const cut = (x: number) => x > 16 && x < 26;
    for (const x of spread(13, corner + 3.4, right - 0.8))
      m.turned(
        x,
        [
          [base + 1.6, 0.92],
          [base + (cut(x) ? 7.4 : 12), 0.76],
        ],
        marble,
      );
    for (const x of spread(8, left + 0.8, corner - 0.4))
      m.turned(
        x,
        [
          [base + 1.6, 1.02],
          [base + 12, 0.82],
        ],
        marble,
      );
    const beam = (x0: number, x1: number, turn: number) => {
      m.wall(x0, base + 12, x1, base + 15.2, {
        ...marble,
        turn,
        skin: (x, y, into) =>
          dim(
            into,
            y > base + 13.4 ? 1 - 0.24 * m.stripe(x, 2.2, 0.3, 0.8) : 1,
          ),
      });
      m.wall(x0 - 0.4, base + 15, x1 + 0.4, base + 15.8, {
        ...marble,
        turn,
        tilt: 0.4,
      });
    };
    beam(corner, 15, 0.8);
    beam(27, right + 0.4, 0.8);
    beam(left - 0.4, corner, FRONT);
    // What is left of the gable.
    m.fill(
      [
        [
          [left - 0.6, base + 15.8],
          [corner + 0.4, base + 15.8],
          [corner - 4, base + 17.6],
          [-9.6, base + 19.6],
          [-12.4, base + 20.4],
          [-15, base + 19.4],
          [-19, base + 17.8],
        ],
      ],
      { ...marble, turn: FRONT, open: 0.8 },
    );
  },
};

/** A heap of grey domes between six slim minarets. */
export const sultanAhmedMosque: Drawing = {
  tall: 64,
  wide: 138,
  room: 226,
  flood: { color: [255, 214, 158], power: 0.66 },
  draw(m) {
    const stone: Paint = { color: [218, 208, 192] };
    const lead: Paint = { color: LEAD };
    const minaret = (
      x: number,
      top: number,
      balconies: number[],
      paint: Paint,
    ) => {
      m.turned(
        x,
        [
          [0, 2],
          [15, 1.9],
          [17, 1.35],
          [top * 0.8, 1.15],
        ],
        {
          ...paint,
          skin: (angle, _y, into) =>
            dim(into, 1 - 0.14 * m.stripe(angle, 0.5, 0, 0.35)),
        },
      );
      for (const y of balconies)
        m.turned(
          x,
          [
            [y - 1.4, 1.3],
            [y, 2.1],
            [y + 1.1, 2.1],
          ],
          paint,
        );
      m.turned(
        x,
        [
          [top * 0.8, 1.5],
          [top * 0.8 + 0.6, 1.4],
          [top * 0.955, 0.14],
        ],
        lead,
      );
      m.line(
        [
          [x, top * 0.95],
          [x, top],
        ],
        0.3,
        { color: GOLD },
      );
    };
    const dome = (
      x: number,
      foot: number,
      half: number,
      top: number,
      paint: Paint = lead,
    ) => {
      m.turned(x, drum(foot - half * 0.24, half * 1.01, foot), {
        ...stone,
        open: 0.66,
        skin: (angle, _y, into) =>
          dim(into, 1 - 0.4 * m.stripe(angle, 0.24, 0.3, 0.75)),
      });
      m.turned(x, cap(foot, half, top), {
        ...paint,
        skin: (angle, _y, into) =>
          dim(into, 1 - 0.1 * m.stripe(angle, 0.22, 0, 0.3)),
      });
      m.line(
        [
          [x, top - 0.2],
          [x, top + half * 0.24],
        ],
        0.36,
        { color: GOLD },
      );
    };
    const mid = 18;
    minaret(-62, 55, [30, 38], { ...stone, open: 0.7 });
    for (const x of [-12, 48])
      minaret(x, 61, [26, 35, 43], { ...stone, open: 0.7 });
    // The court on the left, with a row of small domes.
    m.wall(-66, 0, -14, 12, {
      ...stone,
      turn: FRONT,
      skin: (x, y, into) =>
        dim(
          into,
          1 -
            0.34 *
              m.stripe(x, 4.8, 0.32, 0.7) *
              m.stripe(y - 1.5, 5.4, 0.1, 0.7),
        ),
    });
    for (const x of spread(8, -62, -20)) dome(x, 12.4, 2.5, 14.6);
    // The hall: walls with rows of windows, then dome upon dome.
    const windows = (x: number, y: number, into: Rgb) => {
      const pane = m.stripe(x, 4, 0.32, 0.7) * m.stripe(y - 1, 5.4, 0.16, 0.72);
      dim(into, 1 - 0.42 * pane);
      return pane * 0.5 * Math.min(1, m.darkness * 1.4);
    };
    m.wall(mid - 32, 0, mid + 32, 17, { ...stone, turn: FRONT, skin: windows });
    m.wall(mid + 24, 0, mid + 32, 17, { ...stone, turn: SIDE, skin: windows });
    for (const x of [mid - 25.5, mid + 25.5]) dome(x, 19.4, 5, 24.4);
    m.wall(mid - 21, 16, mid + 21, 21.4, { ...stone, skin: windows });
    for (const x of [mid - 15, mid + 15]) dome(x, 23, 6.4, 28.4);
    for (const x of [mid - 13.6, mid + 13.6]) {
      m.turned(x, drum(20, 2.1, 35), stone);
      m.turned(x, onion(35, 2, 2.2, 39.4), lead);
    }
    m.wall(mid - 13, 20, mid + 13, 33, { ...stone, open: 0.7, skin: windows });
    dome(mid, 23, 11.4, 31.4);
    dome(mid, 34.6, 12.6, 45);
    minaret(-66, 55, [30, 38], stone);
    for (const x of [mid - 34, mid + 34]) minaret(x, 64, [27, 36.5, 45], stone);
  },
};

/** A cluster of tall pierced spires around a cross. */
export const sagradaFamilia: Drawing = {
  tall: 172.5,
  wide: 104,
  flood: { color: [255, 222, 176], power: 0.6 },
  draw(m) {
    const pale: Paint = { color: [230, 212, 180] };
    const old: Paint = { color: [196, 164, 126] };
    const spire = (
      x: number,
      foot: number,
      half: number,
      top: number,
      paint: Paint,
      tip: Rgb,
    ) => {
      const tall = top - foot;
      const line = smooth(
        [
          [half, 0],
          [half * 0.94, 0.3],
          [half * 0.76, 0.6],
          [half * 0.46, 0.86],
          [half * 0.26, 1],
        ],
        5,
      );
      m.turned(
        x,
        line.map(([r, t]) => [foot + t * tall * 0.86, r]),
        {
          ...paint,
          // Long slots with slanted shutters, all the way up.
          skin: (angle, y, into) =>
            dim(
              into,
              1 -
                0.46 *
                  m.stripe(angle, 0.62, 0.32, 0.72) *
                  m.stripe(y - foot, tall / 15, 0.2, 0.84) *
                  (y < foot + tall * 0.2 ? 0.4 : 1),
            ),
        },
      );
      const y = foot + tall * 0.86;
      m.turned(
        x,
        [
          [y, half * 0.3],
          [y + tall * 0.05, half * 0.24],
          [y + tall * 0.09, half * 0.34],
          [y + tall * 0.14, half * 0.06],
        ],
        { color: tip },
      );
    };
    const white: Rgb = [248, 244, 234];
    spire(4, 40, 9.4, 138, { ...pale, open: 0.74 }, white);
    for (const x of [-20, 22])
      spire(x, 40, 7.6, 134, { ...pale, open: 0.72 }, white);
    m.wall(-46, 0, 46, 40, {
      ...pale,
      open: 0.7,
      skin: (x, y, into) =>
        dim(
          into,
          1 - 0.4 * m.stripe(x, 6.4, 0.3, 0.74) * m.stripe(y, 14, 0.12, 0.8),
        ),
    });
    for (const x of spread(12, -44, 44))
      m.fill(
        [
          both(
            [
              [2.6, 39],
              [0.2, 50],
            ],
            x,
          ),
        ],
        { ...pale, open: 0.8 },
      );
    // The tower in the middle, with its white cross of four arms.
    spire(0, 40, 12.4, 160, pale, white);
    m.line(
      [
        [0, 154],
        [0, 172.5],
      ],
      3,
      { color: white, flood: 1.7 },
    );
    m.line(
      [
        [-6.4, 165.6],
        [6.4, 165.6],
      ],
      3,
      { color: white, flood: 1.7 },
    );
    for (const x of [-13, 14]) spire(x, 40, 7.8, 132, pale, white);
    // The front of the Nativity: four towers over three deep porches.
    for (const [x, top] of [
      [-24.6, 98],
      [-9.4, 107],
      [9.4, 107],
      [24.6, 98],
    ])
      spire(x, 14, 5.6, top, old, [224, 150, 92]);
    m.wall(-31, 0, 31, 27, {
      ...old,
      turn: 0,
      skin: (x, y, into) =>
        dim(
          into,
          0.94 -
            0.16 *
              Math.abs(
                Math.sin(x * 1.3 + y * 0.7) * Math.sin(y * 1.1 - x * 0.4),
              ),
        ),
    });
    for (const [x, half, top] of [
      [-20, 8.4, 40],
      [0, 11, 56],
      [20, 8.4, 40],
    ]) {
      m.fill(
        [
          both(
            smooth(
              [
                [half, 4],
                [half * 0.92, top * 0.5],
                [half * 0.5, top * 0.8],
                [0.3, top],
              ],
              4,
            ),
            x,
          ),
        ],
        {
          ...old,
          open: 0.92,
          skin: (px, y, into) =>
            dim(
              into,
              0.96 - 0.18 * Math.abs(Math.sin(px * 1.6) * Math.sin(y * 1.2)),
            ),
        },
      );
      niche(m, x, half * 1.24, [0, top * 0.3, top * 0.52], {
        ...old,
        open: 0.34,
      });
    }
    m.turned(
      0,
      [
        [55, 2.4],
        [60, 2],
        [68, 0.3],
      ],
      { color: [82, 128, 92] },
    );
  },
};

/** Six pairs of columns under a flat stone roof, four horses on top. */
export const brandenburgGate: Drawing = {
  tall: 26,
  wide: 66,
  room: 212,
  flood: { color: [255, 224, 170], power: 0.85 },
  draw(m) {
    const stone: Paint = { color: [226, 206, 170] };
    const copper: Paint = { color: [116, 160, 142] };
    // Low houses on both sides, with columns of their own.
    for (const [from, to] of [
      [-33, -24.5],
      [24.5, 33],
    ]) {
      m.wall(from, 0, to, 8, {
        ...stone,
        open: 0.76,
        skin: (x, y, into) =>
          dim(into, y < 6.4 ? 1 - 0.46 * m.stripe(x - from, 2.1, 0.4, 1) : 1),
      });
      m.fill(
        [
          [
            [from - 0.4, 8],
            [to + 0.4, 8],
            [(from + to) / 2, 10.6],
          ],
        ],
        { ...stone, open: 0.9 },
      );
    }
    m.wall(-25, 0, 25.6, 0.9, { ...stone, open: 0.7 });
    // Walls run back between the passages, so we see the side of each.
    const edges = [-24, -15.4, -7.2, 7.2, 15.4, 24].map((x) => x * 0.93);
    for (const x of edges) {
      m.wall(x + 0.2, 0.9, x + 3.4, 13.6, { ...stone, turn: SIDE, open: 0.6 });
      m.wall(x - 1.3, 0.9, x + 1.2, 13.6, {
        ...stone,
        turn: FRONT,
        open: 0.66,
      });
      m.turned(
        x,
        [
          [0.9, 1.2],
          [13.2, 0.96],
        ],
        {
          ...stone,
          skin: (angle, _y, into) =>
            dim(into, 1 - 0.16 * m.stripe(angle, 0.42, 0, 0.4)),
        },
      );
      m.wall(x - 1.4, 13, x + 1.4, 13.8, stone);
    }
    block(m, [-24.6, 13.7, 24.6, 16.2], 1.6, {
      ...stone,
      skin: (x, y, into) =>
        dim(
          into,
          y > 14.6 && y < 15.6 ? 1 - 0.24 * m.stripe(x, 1.8, 0.3, 0.75) : 1,
        ),
    });
    ledge(m, [-25.4, 25.4], 16.2, 0.6, stone);
    block(m, [-22.6, 16.8, 22.6, 18.4], 1.4, stone);
    block(m, [-9.4, 18.4, 9.4, 20.3], 1, {
      ...stone,
      skin: (x, y, into) =>
        dim(
          into,
          y > 18.8 && y < 20 ? 0.9 - 0.16 * m.stripe(x, 1.1, 0.2, 0.7) : 1,
        ),
    });
    ledge(m, [-23.2, 23.2], 18, 0.35, stone);
    // Four horses side by side, a chariot, and the goddess with her staff.
    m.wall(-1.2, 20.6, 1.2, 22.4, { ...copper, open: 0.6 });
    m.fill(
      [
        both([
          [0.75, 22],
          [0.62, 24],
          [0.34, 24.6],
          [0.28, 25.2],
        ]),
      ],
      copper,
    );
    for (const way of [-1, 1])
      m.fill(
        [
          [
            [way * 0.3, 24.3],
            [way * 1.7, 25.2],
            [way * 1.5, 23.4],
            [way * 0.5, 23],
          ],
        ],
        copper,
      );
    m.line(
      [
        [0.9, 22.4],
        [0.9, 26],
      ],
      0.22,
      copper,
    );
    m.turned(0.9, ball(25.7, 0.42), copper);
    for (const x of [-2.7, -0.95, 0.85, 2.6]) {
      const way = Math.sign(x);
      m.fill(
        [
          [
            [x - 0.62, 21.6],
            [x + 0.62, 21.6],
            [x + 0.55, 23],
            [x + 0.16 + way * 0.24, 24.2],
            [x - 0.34 + way * 0.24, 24.1],
            [x - 0.5, 23],
          ],
        ],
        { ...copper, open: 0.98 },
      );
      m.line(
        [
          [x - 0.42, 20.3],
          [x - 0.4, 21.8],
        ],
        0.3,
        { ...copper, open: 0.98 },
      );
      m.line(
        [
          [x + 0.42, 20.3],
          [x + 0.4, 21.8],
        ],
        0.3,
        { ...copper, open: 0.98 },
      );
    }
  },
};

/** Two spires of open stonework, side by side. */
export const cologneCathedral: Drawing = {
  tall: 157,
  wide: 88,
  flood: { color: [226, 240, 222], power: 1.1 },
  draw(m) {
    const stone: Paint = { color: [150, 142, 130] };
    const slate: Paint = { color: [124, 138, 146] };
    const panels = (x: number, y: number, into: Rgb) =>
      dim(
        into,
        1 -
          0.42 * m.stripe(x, 5.2, 0.3, 0.7) * m.stripe(y, 22, 0.1, 0.86) -
          0.12 * m.stripe(y, 11, 0, 0.12),
      );
    const pinnacle = (
      x: number,
      foot: number,
      half: number,
      top: number,
      paint: Paint = stone,
    ) => {
      m.wall(x - half, foot, x + half, foot + (top - foot) * 0.45, paint);
      m.fill(
        [
          both(
            [
              [half * 1.15, foot + (top - foot) * 0.45],
              [0.1, top],
            ],
            x,
          ),
        ],
        paint,
      );
    };
    // The long roof behind, with a thin spire where the arms cross.
    m.fill(
      [
        [
          [24, 0],
          [43, 0],
          [43, 42],
          [36, 60],
          [24, 60],
        ],
      ],
      { ...slate, open: 0.7 },
    );
    m.wall(24, 0, 43, 42, { ...stone, open: 0.7, skin: panels });
    for (const x of spread(4, 28, 43))
      pinnacle(x, 34, 1, 56, { ...stone, open: 0.7 });
    pinnacle(35, 58, 1.6, 108, { ...slate, open: 0.8 });
    m.wall(-10, 0, 8, 48, { ...stone, turn: FRONT, open: 0.8 });
    m.fill(
      [
        both(
          [
            [10, 46],
            [0.3, 66],
          ],
          -1,
        ),
      ],
      { ...stone, open: 0.88 },
    );
    niche(m, -1, 11, [16, 34, 44], { ...stone, open: 0.4 });
    niche(m, -1, 7, [0, 8, 14], { ...stone, open: 0.3 });
    for (const x of [-21, 19]) {
      block(m, [x - 11.5, 0, x + 8.5, 70], 4, { ...stone, skin: panels });
      for (const dx of [-11.5, 8.5, 12.5]) {
        m.wall(x + dx - 1.4, 0, x + dx + 1.4, 66, { ...stone, open: 0.92 });
        pinnacle(x + dx, 60, 1.5, 92);
      }
      niche(m, x - 1.5, 6, [0, 7, 12], { ...stone, open: 0.3 });
      // Eight sides from here, and then ribs with the sky between them.
      m.turned(x, drum(70, 9, 100), {
        ...stone,
        skin: (angle, y, into) =>
          dim(
            into,
            1 -
              0.55 *
                m.stripe(angle, Math.PI / 4, 0.28, 0.72) *
                (y < 96 ? 1 : 0),
          ),
      });
      for (const dx of [-8.4, -3.4, 3.4, 8.4]) pinnacle(x + dx, 92, 0.9, 112);
      const line = smooth(
        [
          [8.4, 100],
          [4.6, 126],
          [1.2, 150],
        ],
        5,
      );
      m.fill([both(line, x)], {
        ...stone,
        mesh: (_x, y) => 0.46 + 0.5 * m.stripe(y, 4.6, 0, 0.3),
      });
      for (const share of [-1, -0.42, 0.42, 1])
        m.line(
          line.map(([r, y]) => [x + r * share, y]),
          [1.3, 0.8],
          stone,
        );
      m.line(
        [
          [x, 149],
          [x, 157],
        ],
        [1, 0.4],
        stone,
      );
      m.wall(x - 1.7, 152.4, x + 1.7, 153.8, stone);
    }
  },
};

/** Painted onion domes, no two alike, around a tall tent of stone. */
export const saintBasil: Drawing = {
  tall: 60,
  wide: 62,
  flood: { color: [255, 226, 186], power: 0.85 },
  draw(m) {
    const brick: Paint = { color: [196, 96, 72] };
    const white: Rgb = [246, 236, 220];
    const trim = (x: number, y: number, into: Rgb) =>
      tint(
        into,
        white,
        0.62 * m.stripe(y, 5.2, 0, 0.16) + 0.4 * m.stripe(x, 3, 0, 0.12),
      );
    type Skin = NonNullable<Paint["skin"]>;
    const twist =
      (a: Rgb, turn: number): Skin =>
      (angle, y, into) =>
        tint(into, a, m.stripe(angle * 2.4 + y * turn, 1.5, 0, 0.5));
    const ribs =
      (a: Rgb): Skin =>
      (angle, _y, into) =>
        tint(into, a, m.stripe(angle, 0.52, 0, 0.46));
    const zigzag =
      (a: Rgb): Skin =>
      (angle, y, into) =>
        tint(
          into,
          a,
          m.stripe(
            y + 0.55 * Math.abs(((angle * 1.9 + 9) % 1) - 0.5) * 2,
            1.8,
            0,
            0.5,
          ),
        );
    const chapel = (
      x: number,
      half: number,
      shoulder: number,
      r: number,
      top: number,
      color: Rgb,
      skin: Skin,
      by = 1,
    ) => {
      m.turned(x, drum(6, half, shoulder - 5), {
        ...brick,
        open: 0.84 * by,
        skin: (angle, y, into) => {
          trim(angle * half, y, into);
          return dim(
            into,
            1 -
              0.45 *
                m.stripe(angle, 0.78, 0.36, 0.64) *
                m.stripe(y - 10, 9, 0.2, 0.7),
          );
        },
      });
      // Round gables climb to a narrow neck under the dome.
      for (const [k, share] of [
        [0, 1.06],
        [1, 0.86],
        [2, 0.68],
      ])
        m.turned(
          x,
          [
            [shoulder - 5 + k * 1.5, half * share],
            [shoulder - 3.6 + k * 1.5, half * (share - 0.1)],
          ],
          { color: k % 2 ? white : brick.color, open: 0.8 * by },
        );
      m.turned(x, drum(shoulder - 0.6, r * 0.62, shoulder + 2.2), {
        color: white,
        open: 0.84 * by,
        skin: (angle, _y, into) =>
          dim(into, 1 - 0.4 * m.stripe(angle, 0.6, 0.35, 0.7)),
      });
      m.turned(x, onion(shoulder + 2.2, r * 0.66, r, top), {
        color,
        skin,
        open: 0.86 * by,
      });
      m.line(
        [
          [x, top - 0.4],
          [x, top + 3],
        ],
        0.34,
        { color: GOLD },
      );
      m.line(
        [
          [x - 0.7, top + 2],
          [x + 0.7, top + 2],
        ],
        0.3,
        { color: GOLD },
      );
    };
    const [green, red, blue, gold]: Rgb[] = [
      [66, 146, 98],
      [206, 72, 60],
      [70, 118, 190],
      [240, 190, 84],
    ];
    chapel(-13, 4.4, 27, 3.9, 39, green, twist(gold, 0.7), 0.86);
    chapel(13.5, 4.4, 27, 3.9, 39, blue, ribs(white), 0.86);
    // The tent in the middle, with one small golden dome.
    m.turned(0, drum(6, 6.6, 30), {
      ...brick,
      skin: (angle, y, into) => trim(angle * 6.6, y, into),
    });
    for (const [k, r] of [
      [0, 7],
      [1, 6.2],
      [2, 5.4],
    ])
      m.turned(
        0,
        [
          [29 + k * 1.7, r],
          [30.6 + k * 1.7, r - 0.9],
        ],
        { color: k % 2 ? brick.color : white },
      );
    m.turned(
      0,
      [
        [34, 4.9],
        [51, 1.5],
      ],
      {
        ...brick,
        skin: (angle, y, into) => {
          tint(into, white, 0.6 * m.stripe(angle, 0.78, 0, 0.16));
          return tint(into, gold, 0.5 * m.stripe(y, 3.4, 0, 0.14));
        },
      },
    );
    m.turned(0, drum(51, 1.4, 53), { color: white });
    m.turned(0, onion(53, 1.3, 2.1, 58.4), {
      color: GOLD,
      skin: ribs([222, 150, 60]),
    });
    m.line(
      [
        [0, 58],
        [0, 62],
      ],
      0.34,
      { color: GOLD },
    );
    chapel(-20.5, 4.6, 23, 4.5, 36, red, twist(white, -0.8));
    chapel(21, 4.6, 23, 4.5, 36, green, zigzag(gold));
    chapel(-8.8, 4.2, 17.4, 4, 29, blue, zigzag(white));
    chapel(9.4, 4.2, 17.4, 4, 29, gold, twist(green, 0.8));
    m.wall(-28, 0, 28, 8, {
      ...brick,
      skin: (x, y, into) => {
        trim(x, y, into);
        return dim(
          into,
          1 - 0.5 * m.stripe(x, 4.4, 0.24, 0.76) * (y < 5.6 ? 1 : 0),
        );
      },
    });
    m.fill(
      [
        [
          [-29, 8],
          [29, 8],
          [27, 10.4],
          [-27, 10.4],
        ],
      ],
      { color: [88, 150, 116], tilt: 0.4 },
    );
    for (const x of [-30, 29.4]) {
      m.turned(x, drum(0, 1.8, 11), brick);
      m.turned(
        x,
        [
          [11, 2.3],
          [17, 0.1],
        ],
        { color: [88, 150, 116] },
      );
    }
  },
};

/** A tower of blue and white tiers under a dome of gold. */
export const sophiaBellTower: Drawing = {
  tall: 76,
  wide: 42,
  flood: { color: [255, 236, 206], power: 0.7 },
  draw(m) {
    const blue: Paint = { color: [130, 190, 190] };
    const white: Paint = { color: [248, 244, 234] };
    const gold: Paint = { color: GOLD };
    m.wall(-21, 0, 21, 7, { ...white, open: 0.76 });
    m.wall(-21, 7, 21, 8, { color: [110, 150, 126], tilt: 0.6 });
    const tiers: [foot: number, top: number, half: number][] = [
      [0, 21, 10.6],
      [22, 38, 9.2],
      [39.4, 51.6, 7],
      [53, 61, 5.4],
    ];
    for (const [foot, top, half] of tiers) {
      m.wall(half, foot, half + 2.4, top, { ...blue, turn: SIDE });
      m.wall(-half, foot, half, top, { ...blue, turn: FRONT });
      const tall = top - foot;
      niche(
        m,
        0,
        half * 0.62,
        [foot + tall * 0.08, foot + tall * 0.52, foot + tall * 0.76],
        { color: [92, 108, 120], open: 0.4 },
        "round",
      );
      // White columns in pairs, and white carving between them.
      for (const share of [-0.94, -0.72, -0.44, 0.44, 0.72, 0.94])
        m.wall(
          half * share - 0.42,
          foot,
          half * share + 0.42,
          top - 0.6,
          white,
        );
      for (const way of [-1, 1])
        m.wall(
          way * half * 0.58 - 0.5,
          foot + tall * 0.3,
          way * half * 0.58 + 0.5,
          foot + tall * 0.62,
          white,
        );
      ledge(m, [-half - 0.8, half + 0.8], top, 0.7, white);
    }
    m.turned(
      1,
      smooth(
        [
          [5.6, 62],
          [6.6, 64.4],
          [5.2, 67],
          [2.2, 68.8],
          [1.8, 70.6],
          [2.3, 72],
          [1, 73.4],
          [0.2, 74.4],
        ],
        4,
      ).map(([r, y]) => [y, r]),
      gold,
    );
    m.line(
      [
        [1, 74],
        [1, 78],
      ],
      0.4,
      gold,
    );
    m.line(
      [
        [0.1, 76.6],
        [1.9, 76.6],
      ],
      0.36,
      gold,
    );
  },
};

/** Thatched mills with four long sails, a small one farther along the dyke. */
export const windmills: Drawing = {
  tall: 27,
  wide: 78,
  isInWater: true,
  draw(m) {
    const thatch: Paint = { color: [150, 124, 90] };
    const wood: Paint = { color: [112, 84, 62] };
    const mill = (x: number, by: number, turn: number) => {
      const at = (dx: number, y: number): [number, number] => [
        x + dx * by,
        y * by,
      ];
      m.wall(x - 4.9 * by, 0, x + 4.9 * by, 2.2 * by, {
        color: [178, 104, 78],
      });
      m.wall(x - 0.8 * by, 0, x + 0.8 * by, 2 * by, { color: [70, 104, 84] });
      const side = smooth(
        [
          [4.7, 2.2],
          [3.7, 7],
          [3, 12.4],
        ],
        4,
      );
      m.turned(
        x,
        side.map(([r, y]) => [y * by, r * by]),
        {
          ...thatch,
          skin: (angle, y, into) =>
            dim(
              into,
              1 -
                0.1 * m.stripe(angle, 0.7, 0, 0.12) -
                0.08 * m.stripe(y, 1.3, 0, 0.3),
            ),
        },
      );
      for (const y of [5.4, 9])
        m.fill([box(x - 1.9 * by, y * by, x - 1 * by, (y + 1.3) * by)], {
          color: [238, 232, 220],
          skin: () => 0.6 * m.room(Math.round(x), Math.round(y), 2),
        });
      // Poles at the back turn the cap into the wind.
      m.line([at(2.6, 14), at(8.4, 1)], 0.34 * by, wood);
      m.line([at(1.4, 13), at(6.8, 1.6)], 0.26 * by, wood);
      m.fill(
        [
          [
            at(-3.4, 12.2),
            at(3.2, 12.2),
            at(3.5, 14),
            at(2, 16),
            at(-1.6, 15.8),
            at(-3.5, 14.4),
          ],
        ],
        { ...thatch, color: [124, 104, 80], tilt: 0.3 },
      );
      const [hx, hy] = at(-1.2, 14);
      for (let i = 0; i < 4; i++) {
        const angle = turn + (i * Math.PI) / 2;
        const [c, s] = [Math.cos(angle), Math.sin(angle)];
        const along = (r: number, off: number): [number, number] => [
          hx + (c * r - s * off) * by,
          hy + (s * r + c * off) * by,
        ];
        m.line([[hx, hy], along(12.8, 0)], [0.62 * by, 0.3 * by], wood);
        const from = 2.6;
        m.fill(
          [
            [
              along(from, 0.1),
              along(12.7, 0.1),
              along(12.7, 2),
              along(from, 2),
            ],
          ],
          { color: [214, 196, 166], mesh: () => 0.4 },
        );
        for (const off of [1, 2])
          m.line([along(from, off), along(12.7, off)], 0.15 * by, wood);
        for (let r = from; r < 12.8; r += 1.44)
          m.line([along(r, 0), along(r, 2)], 0.15 * by, wood);
      }
      m.turned(hx, ball(hy, 0.6 * by), wood);
    };
    mill(33, 0.36, 0.2);
    mill(13, 0.58, 0.62);
    mill(-22, 1, 0.98);
    m.wall(-39, -0.8, 39, 0.2, { color: [122, 142, 88], tilt: 0.6 });
  },
};

/** Grey stones on end, some still with their lintels. */
export const stonehenge: Drawing = {
  tall: 7.3,
  wide: 36,
  room: 236,
  draw(m) {
    const stone: Rgb = [182, 178, 166];
    const grain = rough(1.1, 0.34, 21);
    const upright = (
      x: number,
      half: number,
      tall: number,
      paint: Partial<Paint> = {},
    ) => {
      const lean = 0.03 * Math.sin(x * 7);
      const ring: Ring = [
        [x - half * 1.06, 0],
        [x + half * 0.7, 0],
        [x + half * (0.66 + lean), tall],
        [x - half * (0.94 - lean), tall * 0.985],
      ];
      m.fill(
        [
          [
            [x + half * 0.6, 0],
            [x + half * 1.08, 0],
            [x + half * (0.98 + lean), tall * 0.97],
            [x + half * (0.6 + lean), tall],
          ],
        ],
        { color: stone, turn: SIDE, skin: grain, ...paint },
      );
      m.fill([ring], { color: stone, turn: FRONT, skin: grain, ...paint });
    };
    const lintel = (
      x0: number,
      x1: number,
      y: number,
      tall: number,
      paint: Partial<Paint> = {},
    ) => {
      m.fill(
        [
          [
            [x0, y],
            [x1, y - 0.03],
            [x1 - 0.05, y + tall],
            [x0 + 0.08, y + tall * 0.96],
          ],
        ],
        { color: stone, turn: FRONT, skin: grain, ...paint },
      );
      m.fill(
        [
          [
            [x0 + 0.08, y + tall * 0.94],
            [x1 - 0.05, y + tall * 0.94],
            [x1 - 0.12, y + tall * 1.08],
            [x0 + 0.2, y + tall * 1.08],
          ],
        ],
        { color: stone, tilt: 0.9, ...paint },
      );
    };
    const far: Partial<Paint> = { open: 0.7 };
    // The far side of the ring.
    for (const x of [-14.4, -11.6, -4.6, 2, 5.4, 11.2])
      upright(x, 0.86, 3.7, far);
    lintel(-15.3, -10.7, 3.7, 0.7, far);
    lintel(1.1, 6.3, 3.7, 0.7, far);
    // Three of the great pairs in the middle, and the lone one.
    for (const [x, tall] of [
      [-7.8, 5.6],
      [0.4, 6.4],
      [8, 5.7],
    ]) {
      if (x === 0.4) {
        upright(x, 1.15, 6.7);
        m.wall(x - 0.3, 6.6, x + 0.2, 6.95, { color: stone });
        continue;
      }
      upright(x - 1.5, 1.05, tall);
      upright(x + 1.5, 1.05, tall);
      lintel(x - 2.8, x + 2.8, tall, 0.95);
    }
    // The near side: four in a row still carry their beams.
    for (const x of [-16.6, -13.2, -9.7, -5.9]) upright(x, 1.08, 4.1);
    lintel(-17.8, -14.9, 4.1, 0.8);
    lintel(-14.8, -11.4, 4.1, 0.8);
    lintel(-11.3, -4.8, 4.1, 0.8);
    upright(3.6, 1.04, 4);
    upright(12.6, 1.06, 4.1);
    upright(16.4, 1, 3.6);
    lintel(11.4, 17.5, 4.1, 0.75);
    // Fallen ones in the grass.
    m.fill(
      [
        smooth(
          [
            [-2.4, 0],
            [-2.2, 0.8],
            [0.4, 1],
            [1.2, 0.5],
            [1.3, 0],
          ],
          3,
        ),
      ],
      { color: stone, turn: FRONT, tilt: 0.3, skin: grain },
    );
    m.fill(
      [
        smooth(
          [
            [6.6, 0],
            [6.8, 0.6],
            [9, 0.7],
            [9.6, 0],
          ],
          3,
        ),
      ],
      { color: stone, turn: FRONT, tilt: 0.3, skin: grain },
    );
  },
};

/** An abbey that grows out of its rock in the bay, up to one thin spire. */
export const montSaintMichel: Drawing = {
  tall: 156,
  wide: 272,
  room: 250,
  isInWater: true,
  isBySea: true,
  flood: { color: [255, 208, 140], power: 0.56 },
  draw(m) {
    const granite: Paint = { color: [204, 188, 162] };
    const slate: Paint = { color: [118, 126, 140] };
    const rock = smooth(
      [
        [-132, 0],
        [-120, 10],
        [-98, 26],
        [-74, 46],
        [-50, 66],
        [0, 78],
        [48, 68],
        [78, 44],
        [104, 24],
        [124, 10],
        [134, 0],
      ],
      5,
    );
    m.fill([rock], {
      color: [128, 136, 96],
      turn: FRONT,
      tilt: 0.3,
      flood: 0.3,
      skin: (x, y, into) => {
        dim(
          into,
          0.9 +
            0.14 *
              Math.sin(x * 0.42 + Math.sin(y * 0.3) * 2) *
              Math.sin(y * 0.36 + x * 0.1),
        );
        return tint(into, [168, 156, 138], y > 40 ? 0.5 : 0.1);
      },
    });
    // Houses climb the slope behind the walls.
    const house = (
      x: number,
      y: number,
      wide: number,
      tall: number,
      seed: number,
    ) => {
      m.wall(x, y, x + wide, y + tall, {
        ...granite,
        turn: seed % 2 ? FRONT : 0.5,
        skin: (px, py, into) => {
          const pane =
            m.stripe(px - x, wide / 2, 0.3, 0.6) *
            m.stripe(py - y, tall / 2, 0.3, 0.7);
          dim(into, 1 - 0.4 * pane);
          return pane * m.room(seed, Math.floor(py / 5), 3);
        },
      });
      m.fill(
        [
          [
            [x - 0.8, y + tall],
            [x + wide + 0.8, y + tall],
            [x + wide * 0.7, y + tall + 6],
            [x + wide * 0.3, y + tall + 6],
          ],
        ],
        { ...slate, tilt: 0.4 },
      );
    };
    for (let i = 0; i < 40; i++) {
      const t = (i * 0.618) % 1;
      const row = i % 4;
      const x = -86 + t * 176 + row * 3;
      const y = 8 + row * 9.4 - Math.max(0, (Math.abs(x) - 66) * 0.5);
      if (y > 4) house(x, y, 8 + (i % 3) * 2, 8 + (i % 2) * 2, i);
    }
    // The walls and round towers at the edge of the water.
    m.wall(-104, 0, 112, 10, {
      ...granite,
      open: 0.8,
      skin: (x, y, into) =>
        dim(
          into,
          y > 8.6
            ? 1 - 0.4 * m.stripe(x, 3.4, 0.4, 0.8)
            : 1 - 0.08 * m.stripe(y, 2.6, 0, 0.3),
        ),
    });
    for (const [x, r, top] of [
      [-104, 8, 13],
      [-52, 7, 14],
      [4, 8, 15],
      [58, 7, 14],
      [110, 8, 12],
    ])
      m.turned(
        x,
        [
          [0, r * 1.08],
          [top, r],
        ],
        granite,
      );
    // The abbey: sheer walls with buttresses, then the church.
    const buttress = (x: number, y: number, into: Rgb) =>
      dim(
        into,
        1 - 0.3 * m.stripe(x, 7.4, 0.3, 0.72) * m.stripe(y, 24, 0.12, 0.9),
      );
    m.wall(-52, 46, -8, 82, { ...granite, turn: FRONT, skin: buttress });
    m.wall(-8, 50, 50, 78, { ...granite, turn: 0.5, skin: buttress });
    for (const x of spread(6, -52, -8)) m.wall(x - 1, 46, x + 1, 84, granite);
    m.fill(
      [
        [
          [-54, 82],
          [-6, 82],
          [-14, 92],
          [-46, 92],
        ],
      ],
      { ...slate, tilt: 0.4 },
    );
    m.fill(
      [
        [
          [-8, 78],
          [52, 78],
          [46, 86],
          [-2, 86],
        ],
      ],
      { ...slate, tilt: 0.4 },
    );
    m.wall(-30, 84, 38, 98, { ...granite, turn: 0.3, skin: buttress });
    m.fill(
      [
        [
          [-32, 98],
          [40, 98],
          [36, 107],
          [-28, 107],
        ],
      ],
      { ...slate, tilt: 0.5 },
    );
    for (const x of spread(6, 20, 40))
      m.fill(
        [
          both(
            [
              [1.2, 88],
              [0.2, 104],
            ],
            x,
          ),
        ],
        granite,
      );
    block(m, [-7, 98, 6, 119], 4, {
      ...granite,
      skin: (x, y, into) =>
        dim(
          into,
          1 -
            0.5 *
              m.stripe(x + 7, 4.3, 0.3, 0.72) *
              m.stripe(y - 98, 10.5, 0.2, 0.84),
        ),
    });
    m.fill(
      [
        both(
          [
            [9, 119],
            [4.4, 126],
          ],
          1.4,
        ),
      ],
      { ...slate, tilt: 0.3 },
    );
    m.fill(
      [
        both(
          [
            [4, 125],
            [0.4, 152],
          ],
          1.4,
        ),
      ],
      slate,
    );
    m.fill(
      [
        [
          [1.4, 125],
          [5.4, 125],
          [1.8, 152],
          [1.4, 152],
        ],
      ],
      { ...slate, turn: SIDE },
    );
    m.line(
      [
        [1.4, 151],
        [1.4, 156],
      ],
      0.9,
      { color: GOLD },
    );
  },
};

/** A white tower between two wings of concrete columns, like cooled lava. */
export const hallgrimskirkja: Drawing = {
  tall: 74.5,
  wide: 46,
  flood: { color: [255, 236, 204], power: 0.6 },
  draw(m) {
    const pale: Paint = { color: [226, 224, 216] };
    m.fill(
      [
        [
          [4, 0],
          [22, 0],
          [22, 14],
          [16, 24],
          [4, 24],
        ],
      ],
      { color: [150, 156, 160], open: 0.7 },
    );
    const post = (x: number, half: number, top: number) => {
      m.wall(x - half, 0, x + half * 0.3, top, { ...pale, turn: FRONT });
      m.wall(x + half * 0.3, 0, x + half, top - half * 0.5, {
        ...pale,
        turn: SIDE,
      });
    };
    // The wings swing up toward the tower, steeper with each column.
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      const top = 7 + 41 * t ** 2.1;
      for (const way of [-1, 1]) post(way * (22 - 15.6 * t), 0.86, top);
    }
    m.wall(-6, 0, 6, 58, { ...pale, open: 0.8 });
    for (const [x, half, top] of [
      [5.6, 0.9, 55],
      [-5.6, 0.9, 55],
      [4.1, 0.9, 60],
      [-4.1, 0.9, 60],
      [2.7, 0.8, 64],
      [-2.7, 0.8, 64],
    ])
      post(x, half, top);
    m.fill(
      [
        both([
          [2.2, 58],
          [2, 66],
          [0.4, 71],
        ]),
      ],
      pale,
    );
    m.fill(
      [
        [
          [0.3, 58],
          [2.2, 58],
          [2, 66],
          [0.4, 71],
          [0.3, 71],
        ],
      ],
      { ...pale, turn: SIDE },
    );
    m.fill([arch(0, 4, 0, 11, 17, "pointed")], {
      color: [104, 110, 116],
      open: 0.4,
    });
    m.fill([arch(0, 2.6, 20, 34, 42, "pointed")], {
      color: [104, 116, 126],
      open: 0.46,
      skin: () => 0.5 * Math.min(1, m.darkness * 1.4),
    });
    m.turned(0, ball(52, 2), { color: [84, 92, 100] });
    for (const y of [57, 61])
      m.wall(-1.1, y, 1.1, y + 2.6, { ...pale, open: 0.4 });
    m.line(
      [
        [0, 70.4],
        [0, 74.5],
      ],
      0.5,
      pale,
    );
    m.line(
      [
        [-1.1, 73],
        [1.1, 73],
      ],
      0.5,
      pale,
    );
  },
};

/** A white tower with round watch turrets on a bastion in the river. */
export const belemTower: Drawing = {
  tall: 34,
  wide: 46,
  isInWater: true,
  flood: { color: [255, 224, 170], power: 0.7 },
  draw(m) {
    const stone: Paint = { color: [238, 226, 200] };
    const turret = (
      x: number,
      foot: number,
      r: number,
      paint: Paint = stone,
    ) => {
      m.turned(
        x,
        [
          [foot - r * 1.4, r * 0.3],
          [foot, r],
          [foot + r * 2.2, r],
        ],
        {
          ...paint,
          skin: (angle, y, into) =>
            dim(
              into,
              y > foot + r * 0.6 && y < foot + r * 1.6
                ? 1 - 0.5 * m.stripe(angle, 1, 0.38, 0.62)
                : 1,
            ),
        },
      );
      m.turned(x, drum(foot + r * 2.2, r * 1.12, foot + r * 2.4), paint);
      m.turned(x, cap(foot + r * 2.4, r * 0.98, foot + r * 3.6), {
        ...paint,
        skin: (angle, _y, into) =>
          dim(into, 1 - 0.24 * m.stripe(angle, 0.44, 0, 0.35)),
      });
      m.turned(x, ball(foot + r * 3.75, r * 0.2), paint);
    };
    /** Battlements like a row of small shields. */
    const shields = (x0: number, x1: number, y: number, paint: Paint) => {
      for (const x of spread(Math.round((x1 - x0) / 1.9), x0 + 0.9, x1 - 0.9))
        m.fill(
          [
            both(
              [
                [0.72, y],
                [0.72, y + 1.1],
                [0, y + 1.9],
              ],
              x,
            ),
          ],
          paint,
        );
    };
    m.wall(-23, 0, 14, 1, { ...stone, open: 0.6 });
    // The tower stands at the back, its balcony toward the water.
    block(m, [3, 0, 16, 25], 4, stone);
    ledge(m, [2.4, 16.6], 24.6, 0.7, stone);
    shields(3, 16, 25.4, stone);
    block(m, [5, 25.4, 14, 30], 3, { ...stone, open: 0.8 });
    shields(5, 14, 30, stone);
    for (const x of [3, 16, 20]) turret(x, 24.4, 1.4);
    m.wall(4, 15.6, 15, 16.4, { ...stone, tilt: 0.4 });
    m.wall(4.2, 12.4, 14.8, 15.4, { ...stone, open: 0.36 });
    for (const x of spread(8, 4.4, 14.6))
      m.wall(x - 0.24, 12.4, x + 0.24, 15.4, stone);
    m.wall(4, 11, 15, 12.4, stone);
    for (const x of [6.4, 12.6])
      niche(m, x, 1.7, [19, 21, 22], { ...stone, open: 0.34 }, "round");
    // The low bastion runs out to a point.
    m.wall(-20, 1, -4, 9, {
      ...stone,
      turn: -0.8,
      skin: (x, y, into) =>
        dim(
          into,
          1 -
            0.55 *
              m.stripe(x + 20, 5.3, 0.34, 0.66) *
              m.stripe(y - 3, 20, 0, 0.13),
        ),
    });
    m.wall(-4, 1, 12, 9, {
      ...stone,
      turn: 0.4,
      skin: (x, y, into) =>
        dim(
          into,
          1 -
            0.55 *
              m.stripe(x + 4, 5.3, 0.34, 0.66) *
              m.stripe(y - 3, 20, 0, 0.13),
        ),
    });
    ledge(m, [-20.6, 12.4], 9, 0.6, stone);
    shields(-20, 12, 9.7, stone);
    for (const x of [-20, -4, 12]) turret(x, 8.6, 1.7);
  },
};
