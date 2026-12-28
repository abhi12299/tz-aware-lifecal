import { type Canvas, hash, type Rgb, type Veil } from "../land/canvas";
import type { Lamp } from "../land/light";
import type { View } from "../land/view";
import { clamp } from "../svg";

const SNOW: Rgb = [238, 243, 250];
const WARM: Rgb = [255, 196, 112];

/** Corners of an outline, in metres from the middle of the foot. */
export type Ring = [x: number, y: number][];
/** Half the width of something round at each height, from the foot up. */
export type Profile = [y: number, half: number][];

/** The lights that shine on a landmark after dark. */
export interface Flood {
  color: Rgb;
  /** How bright they make it: 0 dark, 1 as bright as its colour. */
  power: number;
}

/** What a part is made of and which way it looks. */
export interface Paint {
  color: Rgb;
  /** How far it is turned to the right of us, in radians. */
  turn?: number;
  /** How much it looks up at the sky: 0 for a wall, 1 for level ground. */
  tilt?: number;
  /** How much of the sky it sees. Less in a corner or under an arch. */
  open?: number;
  /** Share of the sky that it mirrors, for glass and water. */
  shine?: number;
  /** How much of the lights at night reach it, next to the rest. */
  flood?: number;
  /**
   * Changes the colour at a place, in metres. For something round `x` is the
   * way round it, in radians. Gives back how brightly a lamp shines there.
   */
  skin?: (x: number, y: number, into: Rgb) => number | undefined;
  /** The colour of those lamps. */
  glow?: Rgb;
  /** How much of it is solid at a place, for ironwork that one looks through. */
  mesh?: (x: number, y: number) => number;
}

interface Mask {
  x: number;
  y: number;
  wide: number;
  tall: number;
  cover: Float32Array;
}

/** Looks at each row this many times, so that slopes come out smooth. */
const LOOKS = 4;

/**
 * Draws one building part by part, back to front, in metres. Its light, its
 * air, its snow and its lamps come from the view it stands in, so a drawing
 * says only what the building looks like.
 */
export class Mason {
  readonly canvas: Canvas;
  readonly lamp: Lamp;
  /** Dots for one metre. */
  readonly size: number;
  /** Metres for one dot. */
  readonly dot: number;
  /** 0 by day, 1 at night. */
  readonly darkness: number;
  /** Share of windows with a light on. */
  readonly awake: number;
  /** How much snow lies on it. */
  readonly white: number;
  private readonly veil: Veil;
  private readonly left: number;
  private readonly foot: number;
  private readonly flood: Rgb;
  private readonly tall: number;

  /** `x` and `foot` in units of the drawing, `unit` is units for a metre. */
  constructor(
    view: View,
    canvas: Canvas,
    veil: Veil,
    at: {
      x: number;
      foot: number;
      unit: number;
      tall: number;
      flood: Flood | null;
    },
  ) {
    this.canvas = canvas;
    this.lamp = view.lamp;
    this.veil = veil;
    this.size = at.unit * canvas.scale;
    this.dot = 1 / this.size;
    this.left = at.x * canvas.scale;
    this.foot = canvas.row(at.foot);
    this.darkness = view.darkness;
    this.awake = view.awake;
    this.white = view.look.white;
    this.tall = at.tall * this.size;
    const power = (at.flood?.power ?? 0) * Math.min(1, view.darkness * 1.3);
    this.flood = (at.flood?.color ?? WARM).map((v) => (v / 255) * power) as Rgb;
  }

  /** How much of one dot at `v` lies in a stripe that comes back each `pitch`. */
  stripe(v: number, pitch: number, from: number, to: number): number {
    const [a, b] = [v - this.dot / 2, v + this.dot / 2];
    // Too fine to see one by one, stripes melt into a tone.
    if (pitch < this.dot * 1.2) return to - from;
    let sum = 0;
    for (let i = Math.floor(a / pitch) - 1; i * pitch < b; i++)
      sum += Math.max(
        0,
        Math.min(b, (i + to) * pitch) - Math.max(a, (i + from) * pitch),
      );
    return sum * this.size;
  }

  /** Whether a window has a light on, and how bright it is. */
  room(column: number, floor: number, seed: number): number {
    if (this.darkness < 0.03 || hash(column, floor, seed) > this.awake)
      return 0;
    return (
      Math.min(1, this.darkness * 1.6) *
      (0.35 + 0.6 * hash(column, floor, seed + 2))
    );
  }

  /** The light on a surface that looks right, up and toward us. */
  private light(right: number, up: number, front: number): number {
    const { lamp } = this;
    return (
      Math.max(0, right * lamp.right + up * lamp.up - front * lamp.away) *
        0.92 +
      lamp.up * 0.08
    );
  }

  /** Puts one dot there, with all that shines on it. */
  private put(
    px: number,
    py: number,
    cover: number,
    [r, g, b]: Rgb,
    lit: number,
    open: number,
    up: number,
    { shine = 0, flood = 1, glow = WARM }: Paint,
    lamps: number,
  ) {
    const { lamp, canvas, white } = this;
    const lies = white * clamp(up * 1.6 - 0.35, 0, 0.94);
    // Lamps stand on the ground, so they reach the foot best, and corners least.
    const high = clamp((this.foot - py) / this.tall, 0, 1);
    const share = flood * (1.22 - 0.5 * high) * (0.12 + open) * (1 - 0.3 * up);
    const at = px * 3;
    const color = [r, g, b];
    for (let i = 0; i < 3; i++) {
      const bare = color[i] + (SNOW[i] - color[i]) * lies;
      let seen =
        bare * (lamp.sky[i] * open + lamp.direct[i] * lit) +
        bare * this.flood[i] * share;
      seen += (canvas.air[at + i] - seen) * shine;
      color[i] = seen + (glow[i] - seen) * lamps;
    }
    canvas.dot(px, py, color[0], color[1], color[2], cover, this.veil[py]);
  }

  /** How much of each dot some outlines fill. One inside another is a hole. */
  private mask(rings: Ring[]): Mask | null {
    let [x0, y0, x1, y1] = [1e9, 1e9, -1e9, -1e9];
    const edges: number[] = [];
    for (const ring of rings)
      for (let i = 0; i < ring.length; i++) {
        const next = ring[(i + 1) % ring.length];
        const ax = this.left + ring[i][0] * this.size;
        const ay = this.foot - ring[i][1] * this.size;
        const bx = this.left + next[0] * this.size;
        const by = this.foot - next[1] * this.size;
        x0 = Math.min(x0, ax);
        x1 = Math.max(x1, ax);
        y0 = Math.min(y0, ay);
        y1 = Math.max(y1, ay);
        if (ay !== by) edges.push(ax, ay, bx, by);
      }
    const x = Math.max(0, Math.floor(x0));
    const y = Math.max(0, Math.floor(y0));
    const wide = Math.min(this.canvas.width, Math.ceil(x1)) - x;
    const tall = Math.min(this.canvas.rows, Math.ceil(y1)) - y;
    if (wide <= 0 || tall <= 0) return null;
    const cover = new Float32Array(wide * tall);
    const cuts: number[] = [];
    for (let row = 0; row < tall; row++)
      for (let look = 0; look < LOOKS; look++) {
        const at = y + row + (look + 0.5) / LOOKS;
        cuts.length = 0;
        for (let i = 0; i < edges.length; i += 4) {
          const [ay, by] = [edges[i + 1], edges[i + 3]];
          if (ay <= at === by <= at) continue;
          cuts.push(
            edges[i] + ((at - ay) / (by - ay)) * (edges[i + 2] - edges[i]) - x,
          );
        }
        cuts.sort((a, b) => a - b);
        for (let i = 0; i + 1 < cuts.length; i += 2) {
          const from = Math.max(0, cuts[i]);
          const to = Math.min(wide, cuts[i + 1]);
          for (let px = Math.floor(from); px < to; px++)
            cover[row * wide + px] +=
              (Math.min(px + 1, to) - Math.max(px, from)) / LOOKS;
        }
      }
    return { x, y, wide, tall, cover };
  }

  /** A flat part, given by its outlines. */
  fill(rings: Ring[], paint: Paint) {
    const mask = this.mask(rings);
    if (!mask) return;
    const { turn = 0, tilt = 0, skin } = paint;
    const flat = Math.sqrt(1 - tilt * tilt);
    const lit = this.light(Math.sin(turn) * flat, tilt, Math.cos(turn) * flat);
    const open = paint.open ?? 0.84 + 0.14 * tilt;
    const color: Rgb = [0, 0, 0];
    for (let row = 0; row < mask.tall; row++)
      for (let i = 0; i < mask.wide; i++) {
        let cover = mask.cover[row * mask.wide + i];
        if (cover < 0.004) continue;
        const [px, py] = [mask.x + i, mask.y + row];
        const x = (px + 0.5 - this.left) * this.dot;
        const y = (this.foot - py - 0.5) * this.dot;
        if (paint.mesh) cover *= paint.mesh(x, y);
        color[0] = paint.color[0];
        color[1] = paint.color[1];
        color[2] = paint.color[2];
        const lamps = skin?.(x, y, color) ?? 0;
        this.put(
          px,
          py,
          Math.min(1, cover),
          color,
          lit,
          open,
          tilt,
          paint,
          lamps,
        );
      }
  }

  /** Takes away what is there, to look through a building at the sky. */
  cut(rings: Ring[]) {
    const mask = this.mask(rings);
    if (!mask) return;
    const { data, width } = this.canvas;
    for (let row = 0; row < mask.tall; row++)
      for (let i = 0; i < mask.wide; i++) {
        const keep = 1 - Math.min(1, mask.cover[row * mask.wide + i]);
        if (keep === 1) continue;
        const at = ((mask.y + row) * width + mask.x + i) * 4;
        for (let k = 0; k < 4; k++) data[at + k] *= keep;
      }
  }

  /** An upright wall from corner to corner. */
  wall(x0: number, y0: number, x1: number, y1: number, paint: Paint) {
    this.fill([box(x0, y0, x1, y1)], paint);
  }

  /**
   * Something round that stands upright: a column, a dome, a spire. It may lean
   * by some metres for each metre up.
   */
  turned(x: number, profile: Profile, paint: Paint, lean = 0) {
    const last = profile.length - 1;
    const { canvas, size } = this;
    const top = this.foot - profile[last][0] * size;
    const end = this.foot - profile[0][0] * size;
    const color: Rgb = [0, 0, 0];
    const base = paint.open ?? 0.84;
    let i = last;
    for (
      let py = Math.max(0, Math.floor(top));
      py < Math.min(canvas.rows, end);
      py++
    ) {
      const y = clamp(
        (this.foot - py - 0.5) * this.dot,
        profile[0][0],
        profile[last][0],
      );
      while (i > 1 && profile[i - 1][0] > y) i--;
      const [y0, r0] = profile[i - 1];
      const [y1, r1] = profile[i];
      const run = Math.max(1e-6, y1 - y0);
      const half = (r0 + ((r1 - r0) * (y - y0)) / run) * size;
      if (half <= 0) continue;
      const cx = this.left + (x + lean * y) * size;
      // Where it draws in toward the top, it looks up.
      const slope = Math.atan((r0 - r1) / run);
      const [flat, tilt] = [Math.cos(slope), Math.sin(slope)];
      const rows = Math.min(py + 1, end) - Math.max(py, top);
      for (
        let px = Math.max(0, Math.floor(cx - half));
        px < Math.min(canvas.width, cx + half);
        px++
      ) {
        const wide = Math.min(px + 1, cx + half) - Math.max(px, cx - half);
        const u = clamp((px + 0.5 - cx) / Math.max(0.6, half), -1, 1);
        const front = Math.sqrt(1 - u * u);
        color[0] = paint.color[0];
        color[1] = paint.color[1];
        color[2] = paint.color[2];
        const angle = Math.asin(u);
        const solid = paint.mesh ? paint.mesh(angle, y) : 1;
        if (solid <= 0) continue;
        const lamps = paint.skin?.(angle, y, color) ?? 0;
        this.put(
          px,
          py,
          clamp(wide * rows, 0, 1) * solid,
          color,
          this.light(u * flat, tilt, front * flat),
          // The edges see a little less of the sky in front of them.
          base * (0.9 + 0.1 * front) + 0.14 * Math.max(0, tilt),
          Math.max(0, tilt),
          paint,
          lamps,
        );
      }
    }
  }

  /** A line of one width or two, for struts, cables and rails. */
  line(points: Ring, wide: number | [number, number], paint: Paint) {
    const [from, to] = typeof wide === "number" ? [wide, wide] : wide;
    const { canvas, size } = this;
    const { turn = 0 } = paint;
    const lit = this.light(Math.sin(turn), 0, Math.cos(turn));
    const open = paint.open ?? 0.84;
    const parts = points.length - 1;
    for (let i = 0; i < parts; i++) {
      const [ax, ay] = this.spot(points[i]);
      const [bx, by] = this.spot(points[i + 1]);
      const half0 = ((from + ((to - from) * i) / parts) * size) / 2;
      const half1 = ((from + ((to - from) * (i + 1)) / parts) * size) / 2;
      const room = Math.max(half0, half1) + 1;
      const [dx, dy] = [bx - ax, by - ay];
      const long = dx * dx + dy * dy || 1;
      const [firstY, lastY] = [
        Math.min(ay, by) - room,
        Math.max(ay, by) + room,
      ];
      for (
        let py = Math.max(0, Math.floor(firstY));
        py < Math.min(canvas.rows, lastY);
        py++
      ) {
        // Only the part of this row that is near the line.
        const reach = Math.abs(dy) > 0.01 ? room * Math.hypot(dx, dy) : 0;
        const middle = dy ? ax + ((py + 0.5 - ay) / dy) * dx : 0;
        const spread = reach ? reach / Math.abs(dy) : 1e9;
        const x0 = Math.max(Math.min(ax, bx) - room, middle - spread);
        const x1 = Math.min(Math.max(ax, bx) + room, middle + spread);
        for (
          let px = Math.max(0, Math.floor(x0));
          px < Math.min(canvas.width, x1);
          px++
        ) {
          const t = clamp(
            ((px + 0.5 - ax) * dx + (py + 0.5 - ay) * dy) / long,
            0,
            1,
          );
          const off = Math.hypot(
            px + 0.5 - ax - dx * t,
            py + 0.5 - ay - dy * t,
          );
          const half = half0 + (half1 - half0) * t;
          // Thinner than a dot, it only takes its share of one.
          const cover =
            half > 0.5
              ? clamp(half - off + 0.5, 0, 1)
              : clamp(1 - off, 0, 1) * half * 2;
          if (cover > 0.004)
            this.put(px, py, cover, paint.color, lit, open, 0, paint, 0);
        }
      }
    }
  }

  /** A lamp: a small bright heart with a little light around it. */
  spark(x: number, y: number, reach: number, color: Rgb, strength = 1) {
    const on = strength * Math.min(1, this.darkness * 1.6);
    if (on < 0.02) return;
    const { canvas } = this;
    const [cx, cy] = this.spot([x, y]);
    const far = reach * canvas.scale;
    for (
      let py = Math.max(0, Math.floor(cy - far));
      py < Math.min(canvas.rows, cy + far);
      py++
    )
      for (
        let px = Math.max(0, Math.floor(cx - far));
        px < Math.min(canvas.width, cx + far);
        px++
      ) {
        const off = Math.hypot(px + 0.5 - cx, py + 0.5 - cy);
        const soft = Math.max(0, 1 - off / far) ** 2;
        const heart = clamp(0.32 * far - off + 0.5, 0, 1);
        const [r, g, b] = color;
        canvas.dot(px, py, r, g, b, on * Math.max(heart, 0.4 * soft), 0);
      }
  }

  private spot([x, y]: [number, number]): [number, number] {
    return [this.left + x * this.size, this.foot - y * this.size];
  }
}

export const box = (x0: number, y0: number, x1: number, y1: number): Ring => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];
