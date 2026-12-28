import { noise2, type Rgb } from "../land/canvas";
import type { Ground } from "../land/relief";
import { ease } from "../noise";
import { clamp } from "../svg";
import type { Mason, Paint, Ring } from "./kit";
import { dim, FRONT, tint } from "./parts";
import { both, smooth, spread } from "./shapes";
import type { Drawing, Setting } from "./types";

const SNOW: Rgb = [246, 249, 255];

/** How far off such a piece of land is worked out, and the measure for it. */
const FAR = 10;
const FRAME = 520;
/** Units below the horizon where it meets the land. */
const SINK = 4;

/** A mountain, a rock or islands, in metres from the middle of its foot. */
interface Massif {
  /** How far it reaches toward us and away. */
  front: number;
  back: number;
  height: (x: number, z: number, fine: number) => number;
  /** Writes the colour there into `into`, which starts as black. */
  color: (
    x: number,
    z: number,
    height: number,
    slope: number,
    into: Rgb,
  ) => void;
  steps?: number;
  isShore?: boolean;
}

/** Puts it where it stands, as land that is drawn like all the rest. */
function massif(
  { look, up, x, away, k }: Setting,
  tall: number,
  land: Massif,
): Ground {
  const size = ((up / tall) * FAR) / FRAME;
  // On a short screen it gets narrower along with its height.
  const wide = FRAME * k;
  const middle = ((x - 500) / wide) * FAR;
  const eye = (SINK * FAR) / FRAME;
  const { haze } = look;
  const clear = Math.exp(-(0.32 + 0.5 * away) * (1.25 + 2.9 * haze));
  return {
    near: FAR - land.front * size,
    far: FAR + land.back * size,
    steps: land.steps ?? 90,
    eye,
    zoom: FRAME,
    wide,
    isShore: land.isShore,
    height: (px, z, fine) =>
      size * land.height((px - middle) / size, (z - FAR) / size, fine / size),
    color(px, z, h, slope, into) {
      land.color((px - middle) / size, (z - FAR) / size, h / size, slope, into);
      for (let i = 0; i < 3; i++)
        into[i] += (SNOW[i] - into[i]) * look.white * ease(1.7, 0.5, slope);
    },
    // Thickest low down, so that a peak floats above the haze at its foot.
    haze: (_z, h) =>
      1 -
      clear * (1 - (0.2 + 0.6 * haze) * Math.exp((-3.2 * h) / (tall * size))),
  };
}

const paint = (into: Rgb, color: Rgb, amount = 1) => {
  for (let i = 0; i < 3; i++) into[i] += (color[i] - into[i]) * amount;
};

/** Uneven ground: patches of a size, and finer ones in them, around 0. */
function rough(
  x: number,
  z: number,
  wide: number,
  seed: number,
  fine: number,
  layers = 4,
) {
  let [sum, size, wave] = [0, 0.5, wide];
  for (let i = 0; i < layers && wave > fine; i++) {
    sum += (noise2(x / wave, z / wave, seed + i) - 0.5) * size;
    size *= 0.5;
    wave *= 0.47;
  }
  return sum;
}

/** Ribs and gullies that run down from a summit, from 0 to 1. */
const ribs = (x: number, z: number, count: number, seed: number) => {
  const angle = Math.atan2(z, x) + Math.PI;
  const r = Math.hypot(x, z);
  return noise2((angle * count) / 6.2832 + r / 9000, r / 2600, seed);
};

/** Height by distance, as straight pieces between points. */
const along = (points: [at: number, height: number][]) => (at: number) => {
  const next = points.findIndex(([place]) => place > at);
  if (next === 0) return points[0][1];
  if (next < 0) return points[points.length - 1][1];
  const [[a, from], [b, to]] = [points[next - 1], points[next]];
  return from + ((at - a) / (b - a)) * (to - from);
};

/** One even cone with a cap of snow that comes and goes with the year. */
export const mountFuji: Drawing = {
  tall: 2950,
  wide: 21000,
  room: 760,
  ground(at) {
    // Bare in August, whitest at the end of winter.
    const warm = Math.cos(((at.day - 225) / 365) * 2 * Math.PI);
    const line =
      1750 + 1450 * Math.max(0, warm) ** 0.7 + 250 * Math.min(0, warm);
    return massif(at, 2950, {
      front: 9000,
      back: 7000,
      height(x, z, fine) {
        const r = Math.hypot(x, z);
        const cone = 2950 * Math.exp(-Math.max(0, r - 380) / 3900);
        const rim = r < 560 ? 70 * (noise2(x / 190, z / 190, 3) - 0.6) : 0;
        const cut = ease(500, 2600, r) * (1 - 0.6 * ease(5000, 11000, r));
        return (
          cone +
          rim +
          190 * cut * (ribs(x, z, 46, 5) - 0.6) +
          rough(x, z, 1500, 9, fine) * 130 * cut
        );
      },
      color(x, z, h, _slope, into) {
        paint(into, [104, 100, 116]);
        paint(
          into,
          [82, 98, 78],
          ease(1300, 600, h + 500 * (noise2(x / 900, z / 900, 6) - 0.5)),
        );
        // The snow reaches down the gullies in long fingers.
        const finger =
          1500 * (ribs(x, z, 46, 5) - 0.5) + 500 * (ribs(x, z, 120, 8) - 0.5);
        if (line < 3100)
          paint(into, SNOW, ease(line - 60, line + 160, h - finger * 0.6));
      },
    });
  },
};

/** The same shape in the tropics: green below, grey ash above, no snow. */
export const mayon: Drawing = {
  tall: 2447,
  wide: 15000,
  room: 700,
  ground: (at) =>
    massif(at, 2447, {
      front: 6500,
      back: 5000,
      height(x, z, fine) {
        const r = Math.hypot(x, z);
        const cone = 2447 * Math.exp(-Math.max(0, r - 90) / 2700);
        const cut = ease(300, 1800, r) * (1 - 0.6 * ease(4000, 9000, r));
        return (
          cone +
          330 * cut * (ribs(x, z, 30, 15) - 0.6) +
          rough(x, z, 1200, 19, fine) * 140 * cut
        );
      },
      color(x, z, h, _slope, into) {
        paint(into, [126, 116, 110]);
        const wood =
          h -
          900 * (ribs(x, z, 34, 15) - 0.5) +
          400 * (noise2(x / 500, z / 500, 16) - 0.5);
        paint(into, [74, 106, 62], ease(1500, 1000, wood));
        paint(into, [98, 128, 70], ease(700, 250, h) * 0.7);
      },
    }),
};

/** One steep pyramid of rock with a bent tip, and a ridge toward us. */
export const matterhorn: Drawing = {
  tall: 1980,
  wide: 3600,
  room: 420,
  isPeak: true,
  draw(m) {
    /** From shares of its width and of its height above the glaciers. */
    const at = ([x, y]: [number, number]): [number, number] => [
      (x - 50) * 23,
      480 + y * 15,
    ];
    const left: Ring = [
      [-22, -32],
      [-8, -10],
      [4, 5],
      [13, 16],
      [22, 28],
      [30, 45],
      [37, 61],
      [40, 65],
      [43.6, 83],
      [47, 96.5],
      [49, 99.4],
      [52.4, 100],
    ];
    const ridge: Ring = [
      [52.4, 100],
      [51.6, 91],
      [50, 82],
      [48.4, 74],
      [47.6, 62],
      [45, 50],
      [43.4, 36],
      [40, 18],
      [37, 2],
      [30, -32],
    ];
    const right: Ring = [
      [52.4, 100],
      [55, 97],
      [56.6, 90],
      [58.6, 82],
      [62, 76.6],
      [65, 71],
      [67, 62],
      [71, 56],
      [78, 45],
      [87, 28],
      [98, 10],
      [112, -8],
      [128, -32],
    ];
    const rock: Rgb = [150, 134, 124];
    /** Snow on ledges that dip to one side, and in the gullies between them. */
    const face =
      (dip: number, share: number, seed: number) =>
      (x: number, y: number, into: Rgb) => {
        const bed = y + dip * x;
        const crack = noise2((x - dip * y * 0.4) / 46, y / 330, seed);
        dim(into, 0.74 + 0.46 * crack);
        const ledge =
          0.5 * noise2(x / 420, bed / 74, seed + 1) +
          0.3 * noise2(x / 120, bed / 34, seed + 2) +
          0.2 * crack;
        const lies = ease(share, share + 0.07, ledge);
        // Below the rock it is all snow and ice.
        const ice = ease(640, 420, y + 260 * (ledge - 0.5));
        paint(into, SNOW, Math.max(lies * 0.9, ice));
        return undefined;
      };
    const all = (points: Ring) => points.map(at);
    m.fill([[...all(left), ...all(ridge).slice(1)]], {
      color: rock,
      turn: -0.95,
      tilt: 0.34,
      open: 0.86,
      skin: face(-0.5, 0.56, 24),
    });
    m.fill([[...all(ridge), ...all(right).slice(1).reverse()]], {
      color: [132, 122, 122],
      turn: 0.85,
      tilt: 0.3,
      open: 0.74,
      skin: face(0.42, 0.49, 34),
    });
  },
};

/** A broad white-capped dome above the savanna, and a jagged peak beside it. */
export const kilimanjaro: Drawing = {
  tall: 4750,
  wide: 44000,
  room: 900,
  ground(at) {
    const kibo = along([
      [0, 4680],
      [900, 4740],
      [1500, 4660],
      [2300, 4380],
      [3600, 3850],
      [5600, 3240],
      [9000, 2350],
      [14000, 1300],
      [20000, 560],
      [28000, 160],
      [40000, 0],
    ]);
    return massif(at, 4750, {
      front: 15000,
      back: 9000,
      height(x, z, fine) {
        const r = Math.hypot(x, z * 1.1);
        const cut = ease(1200, 4200, r) * (1 - 0.7 * ease(9000, 20000, r));
        let h =
          kibo(r) +
          330 * cut * (ribs(x, z, 30, 35) - 0.55) +
          rough(x, z, 3000, 36, fine) * 260 * cut;
        // Mawenzi, eleven kilometres off and torn by the weather.
        const off = Math.hypot(x + 10600, z);
        h = Math.max(
          h - 420 * Math.exp(-(((x + 7400) / 2300) ** 2)),
          4180 -
            0.62 * off +
            900 * rough(x, z, 1300, 39, fine, 5) * ease(5200, 600, off),
        );
        return h;
      },
      color(x, z, h, _slope, into) {
        paint(into, [128, 116, 112]);
        paint(
          into,
          [86, 104, 70],
          ease(2700, 1500, h + 700 * (noise2(x / 1700, z / 1700, 37) - 0.5)),
        );
        paint(into, [142, 138, 88], ease(900, 300, h));
        // What is left of the ice: patches along the rim, and thin tongues.
        const r = Math.hypot(x, z);
        const ice =
          h +
          520 * (ribs(x, z, 40, 38) - 0.5) +
          320 * (noise2(x / 420, z / 420, 34) - 0.5);
        if (r < 5000) paint(into, SNOW, ease(3920, 4140, ice) * 0.96);
      },
    });
  },
};

/** The long flat top between a peak on the left and a round head on the right. */
export const tableMountain: Drawing = {
  tall: 1085,
  wide: 9400,
  room: 720,
  ground: (at) =>
    massif(at, 1085, {
      front: 2700,
      back: 1500,
      steps: 130,
      isShore: true,
      height(x, z, fine) {
        const crag = rough(x, z, 520, 43, fine, 5);
        // The cliff wanders in and out, and one gorge cuts into it.
        const gully =
          120 * (noise2(x / 330, z / 2000, 41) - 0.5) +
          44 * (noise2(x / 90, z / 900, 42) - 0.5);
        const gorge = 330 * Math.exp(-(((x + 250) / 130) ** 2));
        const dx = Math.max(-1750 - x, x - 1560, 0);
        const dz = Math.max(-z + gorge, 0);
        const off = Math.hypot(dx, dz) + gully;
        const foot = 590 * Math.exp(-Math.max(0, off - 150) / 1050);
        const table =
          off < 0
            ? 1066 + 12 * crag
            : off < 150
              ? 1066 - (off / 150) * 476
              : foot;
        const cone = (cx: number, cz: number, top: number, steep: number) => {
          const r = Math.hypot(x - cx, (z - cz) * 0.8);
          return top - steep * r + crag * 170 * ease(0, 300, r);
        };
        const devil = Math.max(
          cone(-2750, -250, 1010, 0.92),
          660 -
            0.9 * Math.abs(z + 100) -
            0.35 * Math.max(0, Math.abs(x + 2250) - 500),
        );
        const r = Math.hypot(x - 3150, (z + 300) * 0.9);
        const lion =
          r < 260 ? 669 - 0.0016 * r * r : 561 - 0.62 * (r - 260) + crag * 60;
        const signal =
          350 -
          0.00017 * (x - 4000) ** 2 -
          0.35 * Math.abs(z + 900) +
          crag * 40;
        const pass =
          300 -
          0.3 * Math.abs(z) -
          0.12 * Math.max(0, Math.abs(x - 2400) - 700);
        return Math.max(0, Math.max(table, devil, lion, signal, pass) - 58);
      },
      color(x, z, h, slope, into) {
        paint(into, [156, 146, 134]);
        // Its rock lies in level beds.
        paint(into, [118, 110, 106], 0.55 * noise2(x / 700, h / 34, 44));
        paint(
          into,
          [104, 118, 78],
          ease(1.5, 0.8, slope + 0.5 * (noise2(x / 160, z / 160, 45) - 0.5)),
        );
        paint(into, [92, 104, 70], ease(420, 200, h) * 0.6);
      },
    }),
};

/** A long red loaf of stone, furrowed from top to bottom. */
export const uluru: Drawing = {
  tall: 348,
  wide: 3700,
  room: 640,
  ground(at) {
    const top = along([
      [-1800, 0],
      [-1770, 170],
      [-1660, 262],
      [-1380, 312],
      [-720, 326],
      [-180, 312],
      [360, 346],
      [1000, 322],
      [1440, 284],
      [1690, 196],
      [1800, 0],
      [9999, 0],
    ]);
    return massif(at, 348, {
      front: 1300,
      back: 1100,
      steps: 120,
      height(x, z, fine) {
        const deep = 900 * Math.sqrt(Math.max(0, 1 - (x / 1840) ** 2)) + 40;
        const flute =
          110 * (noise2(x / 210, 1.5, 51) - 0.5) +
          22 * (noise2(x / 60, 4.5, 52) - 0.5);
        const share = Math.abs(z + flute * 1.6) / deep;
        if (share >= 1 || x < -1800) return 0;
        const round = (1 - share ** 5) ** 0.56;
        return top(x) * round + rough(x, z, 300, 53, fine, 3) * 26 * round;
      },
      color(x, _z, h, slope, into) {
        paint(into, [206, 104, 64]);
        paint(into, [150, 70, 52], 0.5 * noise2(x / 60, h / 260, 54));
        // Dark lines where the rain runs off.
        const run = ease(0.62, 0.86, noise2(x / 74, h / 900, 55));
        paint(into, [96, 58, 54], run * 0.42 * ease(0.4, 1.2, slope));
        if (h < 6) paint(into, [170, 122, 74]);
      },
    });
  },
};

/** The footprint of a butte, and its height. */
interface Butte {
  x: number;
  z: number;
  half: number;
  deep: number;
  top: number;
}

/** Metres from the sheer wall of a butte, less than 0 on top of it. */
const beside = ({ x: cx, z: cz, half, deep }: Butte, x: number, z: number) => {
  const [dx, dz] = [Math.abs(x - cx) - half, Math.abs(z - cz) - deep];
  return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz);
};

/** Two mittens and a block of red rock, each on its own wide skirt. */
export const mittenButtes: Drawing = {
  tall: 300,
  wide: 1800,
  room: 560,
  ground(at) {
    const buttes: Butte[] = [
      { x: -560, z: 0, half: 78, deep: 60, top: 268 },
      { x: 90, z: 180, half: 92, deep: 60, top: 286 },
      { x: 640, z: -60, half: 128, deep: 80, top: 262 },
    ];
    // The thumbs of the two mittens look at each other.
    const thumbs: Butte[] = [
      { x: -436, z: -6, half: 15, deep: 16, top: 226 },
      { x: -50, z: 170, half: 14, deep: 16, top: 240 },
    ];
    return massif(at, 300, {
      front: 700,
      back: 700,
      steps: 170,
      height(x, z, fine) {
        const flute =
          15 * (noise2(x / 26, z / 26, 61) - 0.5) +
          8 * (noise2(x / 9, z / 9, 62) - 0.5);
        let h = 6 * rough(x, z, 200, 63, fine);
        for (const one of [...buttes, ...thumbs]) {
          const off = beside(one, x, z) + flute;
          const isThumb = one.half < 20;
          // A sheer wall with one step in it, then loose rock.
          if (off < 0)
            h = Math.max(h, one.top + 8 * (noise2(x / 40, z / 40, 64) - 0.5));
          else if (off < 7)
            h = Math.max(h, one.top - ((one.top - 128) * off) / 7);
          else if (!isThumb)
            h = Math.max(h, 128 * (1 - (off - 7) / 330) ** 1.5 || 0);
        }
        return h;
      },
      color(x, z, h, slope, into) {
        paint(into, [198, 104, 70]);
        paint(
          into,
          [158, 78, 58],
          0.6 * noise2(x / 300, h / 15, 65) * ease(150, 120, h),
        );
        paint(
          into,
          [140, 68, 54],
          0.5 * noise2(x / 11, h / 160, 66) * ease(120, 140, h),
        );
        paint(into, [204, 126, 84], ease(0.5, 0.2, slope) * 0.7);
        paint(
          into,
          [132, 128, 86],
          ease(0.55, 0.75, noise2(x / 50, z / 50, 67)) * ease(60, 10, h) * 0.6,
        );
      },
    });
  },
};

/** One great block of rock with sheer sides, above the forest. */
export const sigiriya: Drawing = {
  tall: 200,
  wide: 620,
  room: 330,
  ground: (at) =>
    massif(at, 200, {
      front: 420,
      back: 300,
      steps: 130,
      height(x, z, fine) {
        const flute =
          16 * (noise2(x / 30, z / 30, 71) - 0.5) +
          7 * (noise2(x / 10, z / 10, 72) - 0.5);
        const off =
          beside({ x: 0, z: 0, half: 96, deep: 56, top: 200 }, x, z) +
          flute +
          14 * ease(60, 96, Math.abs(x)) * 0.8;
        // A broken summit, and one shoulder that stands lower.
        const step = ease(-38, -52, x + 0.3 * z);
        const top =
          182 +
          0.12 * x +
          20 * (noise2(x / 27, z / 40, 73) - 0.5) +
          7 * (noise2(x / 9, z / 12, 78) - 0.5) -
          52 * step;
        // Boulders and forest climb far up its foot.
        const skirt =
          74 * Math.exp(-Math.max(0, off - 6) / 125) +
          26 * rough(x, z, 70, 74, fine);
        return Math.max(
          skirt,
          off < 0 ? top : off < 12 ? top - (off / 12) * (top - 74) : 0,
        );
      },
      color(x, z, h, slope, into) {
        paint(into, [194, 132, 96]);
        paint(into, [222, 164, 112], 0.6 * noise2(x / 40, h / 60, 75));
        paint(
          into,
          [92, 74, 68],
          ease(0.56, 0.74, noise2(x / 9, h / 210, 76)) * 0.6,
        );
        paint(
          into,
          [70, 104, 56],
          Math.max(
            ease(98, 74, h + 34 * (noise2(x / 22, z / 22, 77) - 0.5)),
            ease(1.4, 0.7, slope) * ease(118, 132, h),
          ),
        );
      },
    }),
};

/** Tall green islands of limestone, one behind the other in still water. */
export const haLongBay: Drawing = {
  tall: 100,
  wide: 900,
  room: 700,
  isInWater: true,
  isBySea: true,
  ground(at) {
    const seed = 81;
    const isles: Butte[] = [
      { x: -176, z: -40, half: 40, deep: 32, top: 128 },
      { x: -118, z: -20, half: 25, deep: 24, top: 82 },
      { x: 26, z: -80, half: 17, deep: 16, top: 64 },
      { x: 232, z: 30, half: 46, deep: 34, top: 108 },
      { x: 296, z: 20, half: 27, deep: 26, top: 58 },
      { x: -352, z: 150, half: 50, deep: 36, top: 84 },
      { x: -42, z: 330, half: 60, deep: 36, top: 132 },
      { x: 62, z: 300, half: 44, deep: 36, top: 84 },
      { x: 148, z: 340, half: 30, deep: 30, top: 60 },
      { x: 420, z: 260, half: 62, deep: 40, top: 126 },
      { x: -250, z: 420, half: 70, deep: 40, top: 110 },
      { x: -500, z: 380, half: 74, deep: 40, top: 150 },
    ];
    const land = massif(at, 100, {
      front: 130,
      back: 520,
      steps: 170,
      isShore: true,
      height(x, z, fine) {
        let h = 0;
        const edge =
          13 * (noise2(x / 15, z / 15, seed) - 0.5) +
          6 * (noise2(x / 5, z / 5, seed + 1) - 0.5);
        for (const isle of isles) {
          const r =
            Math.hypot((x - isle.x) / isle.half, (z - isle.z) / isle.deep) +
            edge / isle.half;
          if (r < 1)
            h = Math.max(
              h,
              isle.top *
                (1 - r ** 3.2) ** 0.72 *
                (0.84 + 0.32 * noise2(x / 24, z / 24, seed + 2)),
            );
        }
        return h > 0 ? h + 3 * rough(x, z, 12, seed + 3, fine) : 0;
      },
      color(x, _z, h, slope, into) {
        paint(into, [170, 166, 154]);
        paint(into, [196, 164, 120], 0.5 * noise2(x / 9, h / 24, seed + 4));
        const green =
          ease(
            2.6,
            1.3,
            slope + 2.4 * (noise2(x / 13, h / 11, seed + 5) - 0.5),
          ) * ease(3, 9, h);
        paint(into, [76, 116, 64], green);
      },
    });
    const { haze } = at.look;
    // The far ones are pale, however clear the day is.
    return {
      ...land,
      haze: (z, h) => {
        const back = clamp((z - land.near) / (land.far - land.near), 0, 1);
        const base = land.haze(z, h);
        return base + (1 - base) * back * (0.5 + 0.3 * haze);
      },
    };
  },
};

/** The statue with open arms on its peak, and the round rock by the bay. */
export const redeemer: Drawing = {
  tall: 748,
  wide: 3100,
  room: 560,
  base: 710,
  isBySea: true,
  flood: { color: [240, 246, 255], power: 1 },
  ground: (at) =>
    massif(at, 748, {
      front: 1500,
      back: 900,
      steps: 130,
      height(x, z, fine) {
        const crag = rough(x, z, 420, 91, fine, 5);
        const r = Math.hypot(x + 700, z * 0.9);
        // Steep on the side of the bay, with a long shoulder behind.
        const steep = x > -700 ? 1.28 : 0.7;
        const peak =
          560 -
          steep * Math.max(0, r - 34) +
          60 * Math.sin(r / 105) * ease(60, 260, r) +
          crag * 240 * ease(40, 260, r);
        const ridge =
          330 - 0.2 * Math.abs(x + 1500) - 0.8 * Math.abs(z - 100) + crag * 210;
        const loaf = Math.hypot((x - 1050) / 235, z / 230);
        const sugar = loaf < 1 ? 396 * (1 - loaf ** 3) ** 0.62 + crag * 16 : 0;
        const urca =
          200 - 0.0011 * (x - 610) ** 2 - 0.4 * Math.abs(z) + crag * 60;
        const shore = 74 - 0.1 * Math.abs(z) - 0.03 * Math.abs(x) + crag * 90;
        return Math.max(peak, ridge, sugar, urca, x < 1350 ? shore : 0, 0);
      },
      isShore: true,
      color(x, z, h, slope, into) {
        paint(into, [150, 138, 128]);
        paint(into, [112, 104, 102], 0.6 * noise2(x / 26, h / 190, 92));
        const isRock =
          x > 820 && x < 1290 ? 1 : ease(-690, -560, x) * ease(150, 330, h);
        const wood = ease(
          1.9 - 0.9 * isRock,
          1 - 0.5 * isRock,
          slope + 0.6 * (noise2(x / 60, z / 60, 93) - 0.5),
        );
        paint(into, [66, 100, 58], wood);
      },
    }),
  draw(m) {
    // Larger than life next to its mountain, or nobody would see it.
    const by = 6.2;
    const at = (x: number, y: number): [number, number] => [
      -700 + x * by,
      556 + y * by,
    ];
    const stone: Paint = { color: [236, 234, 226] };
    m.fill([[at(-4.6, -1), at(4.6, -1), at(3.8, 8), at(-3.8, 8)]], {
      ...stone,
      color: [150, 146, 142],
    });
    const robe = smooth(
      [
        [-3.2, 8],
        [-3, 16],
        [-3.2, 24],
        [-3, 30],
        [-1.6, 32.6],
        [1.6, 32.6],
        [3, 30],
        [3.2, 24],
        [3, 16],
        [3.2, 8],
      ],
      3,
    );
    m.fill([robe.map(([x, y]) => at(x, y))], {
      ...stone,
      turn: FRONT,
      skin: (x, _y, into) => dim(into, 1 - 0.2 * m.stripe(x, 1.5 * by, 0, 0.4)),
    });
    // Wide sleeves hang from arms held level.
    for (const way of [-1, 1]) {
      m.fill(
        [
          [
            at(way * 1.4, 32.4),
            at(way * 11.6, 31.4),
            at(way * 14, 31),
            at(way * 14, 29.8),
            at(way * 11.4, 28.9),
            at(way * 3, 26.6),
          ],
        ],
        { ...stone, turn: way * 0.4 },
      );
    }
    m.turned(
      -700,
      [
        [556 + 32 * by, 1.1 * by],
        [556 + 34 * by, 1.8 * by],
        [556 + 36.4 * by, 1.7 * by],
        [556 + 38 * by, 0.5 * by],
      ],
      stone,
    );
  },
};

/** The wall over a green ridge, tower after tower into the distance. */
export const greatWall: Drawing = {
  tall: 100,
  wide: 330,
  room: 420,
  draw: drawWall,
};

const BRICK: Rgb = [204, 190, 164];

function drawWall(m: Mason) {
  const brick: Paint = { color: BRICK };
  const wood =
    (seed: number, light: Rgb, dark: Rgb) =>
    (x: number, y: number, into: Rgb) => {
      tint(into, dark, 0.9 * noise2(x / 5, y / 3.4, seed));
      tint(into, light, 0.6 * ease(0.5, 0.8, noise2(x / 13, y / 8, seed + 1)));
      const open = 0.6 + 0.4 * noise2(x / 4, y / 3, seed + 2);
      tint(into, SNOW, m.white * open);
      return undefined;
    };
  // It melts into the woods at its foot and on both sides.
  const fade = (x: number, y: number) =>
    ease(-12, 6, y) * ease(170, 140, Math.abs(x));
  /** One ridge of the hills, by the points of its crest. */
  const ridge = (crest: [number, number][], open: number, seed: number) => {
    const line = smooth(crest, 6);
    m.fill([[...line, [line[line.length - 1][0], -6], [line[0][0], -6]]], {
      color: [104, 122, 76],
      turn: -0.5,
      tilt: 0.4,
      open,
      skin: wood(seed, [116, 130, 78], [62, 82, 52]),
      mesh: fade,
    });
    return line;
  };
  /** The wall along a crest: its near side, the way on top, the battlements. */
  const wall = (
    line: [number, number][],
    from: number,
    to: number,
    open: number,
  ) => {
    const last = line.length - 1;
    for (let i = 0; i < last; i++) {
      const tall = from + ((to - from) * i) / last;
      const [[x0, y0], [x1, y1]] = [line[i], line[i + 1]];
      const slope = clamp((y1 - y0) / Math.max(0.1, Math.abs(x1 - x0)), -1, 1);
      m.fill(
        [
          [
            [x0, y0 - tall * 0.4],
            [x1, y1 - tall * 0.4],
            [x1, y1 + tall],
            [x0, y0 + tall],
          ],
        ],
        { ...brick, turn: FRONT + slope * 0.5, open, mesh: fade },
      );
      m.fill(
        [
          [
            [x0, y0 + tall * 0.86],
            [x1, y1 + tall * 0.86],
            [x1, y1 + tall],
            [x0, y0 + tall],
          ],
        ],
        { ...brick, tilt: 0.8, open, mesh: fade },
      );
    }
    // Teeth, as long as they can be told apart.
    let gone = 0;
    for (let i = 0; i < last; i++) {
      const tall = from + ((to - from) * i) / last;
      const [[x0, y0], [x1, y1]] = [line[i], line[i + 1]];
      const long = Math.hypot(x1 - x0, y1 - y0);
      const pitch = tall * 0.5;
      for (; gone < long; gone += pitch) {
        const t = gone / long;
        const [x, y] = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
        m.wall(x - pitch * 0.3, y + tall, x + pitch * 0.3, y + tall * 1.28, {
          ...brick,
          turn: FRONT,
          open,
          mesh: fade,
        });
      }
      gone -= long;
    }
  };
  const tower = (x: number, y: number, s: number, open: number) => {
    const paint: Paint = { ...brick, open };
    m.wall(x - 5 * s, y - 5 * s, x + 4 * s, y + 9.4 * s, {
      ...paint,
      turn: FRONT,
    });
    m.wall(x + 4 * s, y - 5 * s, x + 6.4 * s, y + 9.4 * s, {
      ...paint,
      turn: 1.1,
    });
    m.wall(x - 5.5 * s, y + 8.2 * s, x + 6.8 * s, y + 9 * s, {
      ...paint,
      tilt: 0.3,
    });
    for (const dx of spread(5, -5 * s, 5.8 * s))
      m.wall(x + dx - 0.75 * s, y + 9.2 * s, x + dx + 0.75 * s, y + 11 * s, {
        ...paint,
        turn: FRONT,
      });
    for (const dx of [-3, -0.5, 2])
      m.fill(
        [
          both(
            [
              [0.72 * s, y + 3 * s],
              [0.72 * s, y + 5.2 * s],
              [0.1 * s, y + 6.1 * s],
            ],
            x + dx * s,
          ),
        ],
        { ...paint, open: 0.24 },
      );
  };
  // Three ridges, each nearer, lower and darker than the last.
  const far = ridge(
    [
      [-170, 24],
      [-120, 44],
      [-84, 72],
      [-52, 62],
      [-20, 84],
      [16, 70],
      [60, 50],
      [170, 30],
    ],
    0.64,
    101,
  );
  wall(far.slice(12, 30), 1.6, 2, 0.74);
  for (const [x, y] of [
    [-84, 72],
    [-20, 84],
  ])
    tower(x, y, 0.42, 0.74);
  const middle = ridge(
    [
      [-170, 8],
      [-110, 22],
      [-70, 34],
      [-24, 40],
      [14, 58],
      [44, 66],
      [78, 50],
      [120, 34],
      [170, 20],
    ],
    0.76,
    103,
  );
  wall(middle.slice(8, 40), 3, 4, 0.8);
  for (const [x, y] of [
    [-24, 40],
    [44, 66],
  ])
    tower(x, y, 0.72, 0.8);
  const near = ridge(
    [
      [-168, -12],
      [-136, 2],
      [-104, 13],
      [-70, 12],
      [-36, 15],
      [0, 24],
      [40, 30],
      [80, 20],
      [116, 22],
      [142, 8],
      [168, -12],
    ],
    0.88,
    105,
  );
  wall(near, 6, 7, 0.86);
  tower(-96, 14, 1.36, 0.86);
  tower(40, 30, 1.36, 0.86);
}
