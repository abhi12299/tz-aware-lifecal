import sharp from "sharp";

/** A place on an outline. A third number makes it a corner. */
export type Spot = [u: number, v: number, corner?: 1];

const at = (v: number) => Math.round(v * 1000) / 1000;
/** A soft line through all places, which turns sharply only at corners. */
export function through(spots: Spot[], isClosed: boolean): string {
  const count = spots.length;
  const get = (i: number) =>
    isClosed
      ? spots[(i + count) % count]
      : spots[Math.min(count - 1, Math.max(0, i))];
  let path = `M${at(spots[0][0])} ${at(spots[0][1])}`;
  for (let i = 0; i < (isClosed ? count : count - 1); i++) {
    const [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    const far = Math.hypot(c[0] - b[0], c[1] - b[1]);
    /** How a line leaves a place: along its neighbours, but not too far. */
    const way = (p: Spot, q: Spot, by: number) => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      return [((q[0] - p[0]) / l) * by, ((q[1] - p[1]) / l) * by];
    };
    const [px, py] = b[2] ? way(b, c, far / 3) : way(a, c, far / 3);
    const [qx, qy] = c[2] ? way(b, c, far / 3) : way(b, d, far / 3);
    path += `C${at(b[0] + px)} ${at(b[1] + py)} ${at(c[0] - qx)} ${at(c[1] - qy)} ${at(c[0])} ${at(c[1])}`;
  }
  return isClosed ? `${path}Z` : path;
}

export interface Look {
  /** How soft its edge is, in centimetres. */
  soft?: number;
  by?: number;
  clip?: string;
}
const looks = ({ soft, by, clip }: Look) =>
  `${soft ? ` filter="url(#s${Math.round(soft * 100)})"` : ""}${by ? ` opacity="${by}"` : ""}${clip ? ` clip-path="url(#${clip})"` : ""}`;
export const shape = (fill: string, spots: Spot[], look: Look = {}) =>
  `<path d="${through(spots, true)}" fill="${fill}"${looks(look)}/>`;
/** A line that is broad at its start or in its middle, and ends in a point. */
export function stroke(
  fill: string,
  spots: Spot[],
  wide: number,
  { isEven = false, ...look }: Look & { isEven?: boolean } = {},
): string {
  const dense: [number, number][] = [];
  for (let i = 0; i < spots.length - 1; i++)
    for (let k = 0; k < 8; k++) {
      const t = k / 8;
      const [a, b, c, d] = [
        spots[Math.max(0, i - 1)],
        spots[i],
        spots[i + 1],
        spots[Math.min(spots.length - 1, i + 2)],
      ];
      const go = (j: 0 | 1) =>
        0.5 *
        (2 * b[j] +
          (c[j] - a[j]) * t +
          (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
          (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      dense.push([go(0), go(1)]);
    }
  const end = spots[spots.length - 1];
  dense.push([end[0], end[1]]);
  const sides = dense.map(([x, y], i) => {
    const [a, b] = [
      dense[Math.max(0, i - 1)],
      dense[Math.min(dense.length - 1, i + 1)],
    ];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const t = i / (dense.length - 1);
    const half =
      (wide / 2) *
      (isEven
        ? Math.sin(Math.PI * (0.05 + 0.9 * t)) ** 0.6
        : (1 - t) ** 0.6 * Math.min(1, 0.25 + t * 6));
    return [
      [x - ((b[1] - a[1]) / l) * half, y + ((b[0] - a[0]) / l) * half],
      [x + ((b[1] - a[1]) / l) * half, y - ((b[0] - a[0]) / l) * half],
    ];
  });
  const round = [
    ...sides.map(([p]) => p),
    ...sides.map(([, q]) => q).reverse(),
  ];
  return `<path d="M${round.map(([x, y]) => `${at(x)} ${at(y)}`).join("L")}Z" fill="${fill}"${looks(look)}/>`;
}

/** The same numbers each time, from 0 to 1. */
export function dice(seed: number) {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}
/** A tuft: broad where it grows, and pointed at its end. */
export function leaf(
  fill: string,
  [x, y]: readonly [number, number],
  way: number,
  long: number,
  wide: number,
  look: Look = {},
): string {
  const [c, s] = [Math.cos(way), Math.sin(way)];
  const to = (a: number, b: number, corner?: 1): Spot =>
    corner
      ? [x + c * a - s * b, y + s * a + c * b, corner]
      : [x + c * a - s * b, y + s * a + c * b];
  return shape(
    fill,
    [
      to(0, 0),
      to(long * 0.3, wide * 0.5),
      to(long * 0.68, wide * 0.36),
      to(long, wide * 0.1, 1),
      to(long * 0.62, -wide * 0.32),
      to(long * 0.25, -wide * 0.42),
    ],
    look,
  );
}
export interface Drawn {
  /** Red, green, blue and how much of it at a place in the view, 0 to 255. */
  at: (u: number, v: number, into: Float32Array) => void;
  /** Left, bottom, right and top. */
  box: Box;
}

type Box = readonly [left: number, bottom: number, right: number, top: number];

/** Makes a drawing ready to be looked up, with so many dots a centimetre. */
export async function drawn(
  svg: string,
  box: Box,
  fine: number,
): Promise<Drawn> {
  const { data, info } = await sharp(Buffer.from(svg))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return {
    box,
    at: (u, v, into) => {
      const x = Math.floor((u - box[0]) * fine);
      const y = Math.floor((box[3] - v) * fine);
      if (x < 0 || y < 0 || x >= info.width || y >= info.height) {
        into[3] = 0;
        return;
      }
      const i = (y * info.width + x) * 4;
      for (let k = 0; k < 4; k++) into[k] = data[i + k];
    },
  };
}

/** A drawing in centimetres, up being up, with the blurs that it asks for. */
export function page(inside: string, box: Box, fine: number): Promise<Drawn> {
  const [left, bottom, right, top] = box;
  const blurs = new Set(inside.match(/(?<=url\(#s)\d+(?=\))/g));
  const defs = [...blurs].map(
    (v) =>
      `<filter id="s${v}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${Number(v) / 100}"/></filter>`,
  );
  return drawn(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${(right - left) * fine}" height="${(top - bottom) * fine}"><defs>${defs.join("")}</defs><g transform="translate(${-left * fine} ${top * fine}) scale(${fine} ${-fine})">${inside}</g></svg>`,
    box,
    fine,
  );
}

/** A streak in the coat: right, up and half its width, from root to end. */
export type Band = {
  way: Vec3[];
  tone?: number;
  by?: number;
  /** Goes round a tail: its hairs point along the tail, across the band. */
  isRing?: boolean;
  /** No colour, only a little shade, on white fur too. */
  isShade?: boolean;
  /** How far its edge fades, in centimetres. */
  soft?: number;
};
type Vec3 = [u: number, v: number, half: number];

/** Streaks with feathered edges, whose tips point to where each one ends. */
export function streaks(bands: Band[], box: Box): Promise<Drawn> {
  const next = dice(977);
  const fine = 40;
  const made = bands.map(
    ({ way, tone = 0.655, by = 1, isRing, isShade, soft }) => {
      const dense: Vec3[] = [];
      for (let i = 0; i < way.length - 1; i++)
        for (let k = 0; k < 14; k++) {
          const t = k / 14;
          const [a, b, c, d] = [
            way[Math.max(0, i - 1)],
            way[i],
            way[i + 1],
            way[Math.min(way.length - 1, i + 2)],
          ];
          dense.push(
            [0, 1, 2].map((j) => {
              const v =
                0.5 *
                (2 * b[j] +
                  (c[j] - a[j]) * t +
                  (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
                  (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
              return j === 2 ? Math.max(0.02, v) : v;
            }) as Vec3,
          );
        }
      dense.push(way[way.length - 1]);
      /** A place beside the way, so far out and so far on. */
      const beside = (i: number, out: number, on: number): Spot => {
        const k = Math.min(dense.length - 1, Math.max(0, i));
        const [a, b] = [
          dense[Math.max(0, k - 1)],
          dense[Math.min(dense.length - 1, k + 1)],
        ];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const [x, y] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
        return [dense[k][0] - y * out + x * on, dense[k][1] + x * out + y * on];
      };
      const edge = (side: 1 | -1) => {
        const list: Spot[] = [];
        if (isRing) {
          // Short points of fur, no two alike.
          for (let i = 0; i < dense.length - 1; ) {
            const long = 3 + Math.floor(7 * next());
            const deep = 0.04 + 0.16 * next() ** 1.5;
            const on = Math.min(dense.length - 1, i + long);
            const put = (at: number, out: number, corner?: 1) => {
              const [a, b] = beside(at, side * out, 0);
              list.push(corner ? [a, b, 1] : [a, b]);
            };
            put(i, dense[i][2] - 0.02);
            put(i + ((long * 0.6) | 0), dense[on][2] + deep * 0.35);
            put(on, dense[on][2] + deep, 1);
            put(on, dense[on][2] - deep * 0.3, 1);
            i += long;
          }
          return list;
        }
        let i = 0;
        while (i < dense.length - 1) {
          const long = 5 + Math.floor(9 * next());
          const half = dense[Math.min(dense.length - 1, i + long)][2];
          const deep = Math.min(0.34, half * 0.5) * (0.35 + 0.75 * next());
          const start = dense[i][2];
          list.push(beside(i, side * start * 0.94, 0));
          list.push(
            beside((i + long * 0.55) | 0, side * (half + deep * 0.3), 0),
          );
          const tip = beside(i + long, side * (half + deep * 0.75), deep * 0.9);
          const back = beside(
            i + long,
            side * (half - deep * 0.35),
            -deep * 0.5,
          );
          list.push([tip[0], tip[1], 1], [back[0], back[1], 1]);
          i += long;
        }
        return list;
      };
      const end = dense[dense.length - 1];
      const grey = Math.round(tone * 255)
        .toString(16)
        .padStart(2, "0");
      return shape(
        isShade ? "#00ff00" : `#${grey}${grey}${grey}`,
        [...edge(1), [end[0], end[1], 1], ...edge(-1).reverse()],
        { by, soft },
      );
    },
  );
  return page(made.join(""), box, fine);
}
