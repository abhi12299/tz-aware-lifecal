import { clamp } from "../svg";
import { type Canvas, type Rgb, room } from "./canvas";
import type { Lamp } from "./light";

/** A piece of country, as heights and colours over a plane. */
export interface Ground {
  /** Nearest and farthest that is drawn. */
  near: number;
  far: number;
  /** Height of the eye. */
  eye: number;
  /** Units up the screen for a rise of 1 seen from a distance of 1. */
  zoom: number;
  /** Units across the screen for a step of 1 at a distance of 1. */
  wide: number;
  /** How high the land is. Nothing smaller than `fine` can be seen there. */
  height: (x: number, z: number, fine: number) => number;
  /** Writes the colour of the ground itself into `into`. */
  color: (
    x: number,
    z: number,
    height: number,
    slope: number,
    into: Rgb,
  ) => void;
  /** Share of the air's colour at a distance and height. */
  haze: (z: number, height: number) => number;
  /** How many distances are looked at. */
  steps?: number;
  /** Trees that grow on the slopes, if there are any. */
  trees?: {
    kind: "broad" | "fir";
    /** How tall they are. */
    size: number;
    /** Whether there is a wood at a place, from 0 to 1. */
    grow: (x: number, z: number, height: number) => number;
    /** The farthest at which they can be told apart. */
    until: number;
    /** How much closer each row is than the one behind it, as a share. */
    gap: number;
  };
  /** Whether there is open water, not drawn here, wherever the land is not up. */
  isShore?: boolean;
}

/** Dots between one line of sight and the next. */
const STEP = 3;

/**
 * Draws land as the eye meets it: from the feet outward, each step farther
 * only where it stands above what is already there. Slopes take their light
 * from where the Sun or Moon really is, and throw shadows when it is low.
 * Returns how far away what each dot shows is, for things to stand on it.
 */
export function drawRelief(
  canvas: Canvas,
  ground: Ground,
  lamp: Lamp,
  horizon: number,
): Float32Array {
  const { width, rows, scale, data, air } = canvas;
  const { near, far, eye, zoom, wide, steps = 108 } = ground;
  const { isShore } = ground;
  const step = Math.max(2, Math.round(STEP * Math.min(1, scale)));
  const columns = Math.ceil(width / step) + 3;
  const depth = Float32Array.from(
    { length: steps + 1 },
    (_, k) => near * (far / near) ** (k / steps),
  );
  const across = (c: number) => ((c - 0.5) * step) / scale - 500;
  const gapAt = (z: number) => (step / scale / wide) * z;

  const heights = new Float32Array(columns * (steps + 1));
  for (let k = 0; k <= steps; k++) {
    const z = depth[k];
    const fine = gapAt(z);
    for (let c = 0; c < columns; c++)
      heights[k * columns + c] = ground.height((across(c) / wide) * z, z, fine);
  }

  // The colour of every point of that net, with its light and its air.
  const colors = new Float32Array(columns * (steps + 1) * 3);
  const bare: Rgb = [0, 0, 0];
  const isRight = lamp.right > 0;
  const drop = Math.max(0.04, lamp.up) / Math.max(0.1, Math.abs(lamp.right));
  const isLow = drop < 1.4;
  for (let k = 0; k <= steps; k++) {
    const z = depth[k];
    const before = Math.max(0, k - 1);
    const after = Math.min(steps, k + 1);
    const deep = depth[after] - depth[before];
    const gap = gapAt(z);
    let shadow = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < columns; i++) {
      // Toward the light first, so that shadows can be carried along.
      const c = isRight ? columns - 1 - i : i;
      const at = k * columns + c;
      const h = heights[at];
      const slopeX =
        (heights[c < columns - 1 ? at + 1 : at] -
          heights[c > 0 ? at - 1 : at]) /
        (2 * gap);
      const slopeZ =
        (heights[after * columns + c] - heights[before * columns + c]) / deep;
      const size = 1 / Math.sqrt(1 + slopeX * slopeX + slopeZ * slopeZ);
      let lit = Math.max(
        0,
        (lamp.up - slopeX * lamp.right - slopeZ * lamp.away) * size,
      );
      if (isLow) {
        shadow = Math.max(h, shadow - drop * gap);
        lit *= 1 - clamp((shadow - h) / (gap * 1.4), 0, 0.94);
      }
      // Ground that faces the sky gets more of its light than a wall does.
      const open = 0.56 + 0.44 * size;
      ground.color(
        (across(c) / wide) * z,
        z,
        h,
        Math.sqrt(slopeX * slopeX + slopeZ * slopeZ),
        bare,
      );
      const veil = ground.haze(z, h);
      const column = clamp(Math.round((c - 0.5) * step), 0, width - 1) * 3;
      for (let i3 = 0; i3 < 3; i3++) {
        const seen = bare[i3] * (lamp.sky[i3] * open + lamp.direct[i3] * lit);
        colors[at * 3 + i3] = seen + (air[column + i3] - seen) * veil;
      }
    }
  }

  const level = canvas.row(horizon);
  const seenAt = room(2, width * rows);
  for (let x = 0; x < width; x++) {
    const place = x / step + 0.5;
    const c = Math.floor(place);
    const t = place - c;
    let seen = rows;
    let lastY = rows + 1;
    let last = c;
    for (let k = 0; k <= steps && seen > 0; k++) {
      const at = k * columns + c;
      const h = heights[at] + (heights[at + 1] - heights[at]) * t;
      const y = level + ((eye - h) / depth[k]) * zoom * scale;
      if (y < seen && isShore && h <= 0) seen = Math.max(0, y);
      else if (y < seen) {
        const end = Math.max(0, y);
        const run = lastY - y || 1;
        const [a, b] = [last * 3, at * 3];
        for (let row = Math.ceil(seen) - 1; row >= Math.floor(end); row--) {
          const cover = Math.min(row + 1, seen) - Math.max(row, end);
          if (cover <= 0) continue;
          const on = clamp((lastY - row - 0.5) / run, 0, 1);
          const into = (row * width + x) * 4;
          for (let i = 0; i < 3; i++) {
            const from =
              colors[a + i] + (colors[a + 3 + i] - colors[a + i]) * t;
            const to = colors[b + i] + (colors[b + 3 + i] - colors[b + i]) * t;
            data[into + i] += (from + (to - from) * on) * cover;
          }
          data[into + 3] += cover;
          seenAt[row * width + x] = depth[k];
        }
        seen = end;
      }
      lastY = y;
      last = at;
    }
  }
  return seenAt;
}
