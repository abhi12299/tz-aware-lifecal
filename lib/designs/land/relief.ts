import { clamp } from "../svg";
import { type Rgb, room } from "./canvas";
import type { View } from "./view";

/** A piece of country, as heights and colours over a plane. */
export interface Ground {
  /** Nearest and farthest that is drawn. */
  near: number;
  far: number;
  /** Height of the eye. */
  eye: number;
  /** The same as in `Relief`, on a tall screen and if there is room. */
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

/** What a piece of land came to on the screen, for things to stand on it. */
export interface Relief {
  /** How far away what each dot shows is. */
  seenAt: Float32Array;
  /** Units up the screen for a rise of 1 seen from a distance of 1. */
  zoom: number;
}

/**
 * The same land, but whatever stands above the eye reaches only a share as
 * high, which may differ from one side of the screen to the other. It bends
 * softly, or a line would show at the level of the horizon.
 */
export function lowered(
  ground: Ground,
  shareAt: (across: number) => number,
): Ground {
  const { eye, wide, height, color, trees } = ground;
  const soft = eye * 0.3;
  const across = (x: number, z: number) => 500 + (x / z) * wide;
  const bend = (h: number, x: number, z: number) => {
    const up = h - eye;
    if (up <= 0) return h;
    const share = shareAt(across(x, z));
    return eye + share * up + (1 - share) * soft * (1 - Math.exp(-up / soft));
  };
  // Snow and woods stay where they would be on the whole of it.
  const whole = (h: number, x: number, z: number) => {
    if (h <= eye) return h;
    const share = shareAt(across(x, z));
    const more = (1 - share) * soft;
    let up = (h - eye) / share;
    for (let i = 0; i < 4; i++) {
      const gone = Math.exp(-up / soft);
      up -=
        (share * up + more * (1 - gone) - (h - eye)) /
        (share + (more / soft) * gone);
    }
    return eye + Math.max(0, up);
  };
  return {
    ...ground,
    height: (x, z, fine) => bend(height(x, z, fine), x, z),
    color: (x, z, h, slope, into) => color(x, z, whole(h, x, z), slope, into),
    trees: trees && {
      ...trees,
      grow: (x, z, h) => trees.grow(x, z, whole(h, x, z)),
    },
  };
}

/** Room kept above the highest peak, for the trees on it. */
const HEADROOM = 24;
/** Units by which a slope counts as seen though others stand before it. */
const MARGIN = 20;
/** Dots between one line of sight and the next. */
const STEP = 3;

/**
 * Draws land as the eye meets it: from the feet outward, each step farther
 * only where it stands above what is already there. Slopes take their light
 * from where the Sun or Moon really is, and throw shadows when it is low.
 * Whatever would reach out of the strip is drawn lower, all in one measure.
 */
export function drawRelief(
  { canvas, lamp, horizon, k }: View,
  ground: Ground,
): Relief {
  const { width, rows, scale, data, air } = canvas;
  const { near, far, eye, wide, isShore, steps = 108 } = ground;
  const step = Math.max(2, Math.round(STEP * Math.min(1, scale)));
  const columns = Math.ceil(width / step) + 3;
  const depth = Float32Array.from(
    { length: steps + 1 },
    (_, j) => near * (far / near) ** (j / steps),
  );
  const across = (c: number) => ((c - 0.5) * step) / scale - 500;
  const gapAt = (z: number) => (step / scale / wide) * z;

  const heights = new Float32Array(columns * (steps + 1));
  for (let j = 0; j <= steps; j++) {
    const z = depth[j];
    const fine = gapAt(z);
    for (let c = 0; c < columns; c++)
      heights[j * columns + c] = ground.height((across(c) / wide) * z, z, fine);
  }

  let highest = 0;
  for (let j = 0; j <= steps; j++)
    for (let c = 0; c < columns; c++)
      highest = Math.max(highest, (heights[j * columns + c] - eye) / depth[j]);
  const level = canvas.row(horizon);
  const space = level / scale - HEADROOM * k;
  const zoom = Math.min(ground.zoom * k, space / Math.max(1e-6, highest));

  // What stands behind something nearer, or below the strip, needs no colour.
  const isSeen = new Uint8Array(heights.length);
  for (let c = 0; c < columns; c++) {
    let top = rows + 1;
    for (let j = 0; j <= steps; j++) {
      const at = j * columns + c;
      const y = level + ((eye - heights[at]) / depth[j]) * zoom * scale;
      // A little may still peek out between two columns.
      if (y >= top + MARGIN * scale) continue;
      top = Math.min(top, y);
      for (let row = Math.max(0, j - 2); row <= Math.min(steps, j + 2); row++)
        for (let i = Math.max(0, c - 1); i <= Math.min(columns - 1, c + 1); i++)
          isSeen[row * columns + i] = 1;
    }
  }

  // The colour of every point of that net, with its light and its air.
  const colors = new Float32Array(columns * (steps + 1) * 3);
  const bare: Rgb = [0, 0, 0];
  const isRight = lamp.right > 0;
  const drop = Math.max(0.04, lamp.up) / Math.max(0.1, Math.abs(lamp.right));
  const isLow = drop < 1.4;
  for (let j = 0; j <= steps; j++) {
    const z = depth[j];
    const before = Math.max(0, j - 1);
    const after = Math.min(steps, j + 1);
    const deep = depth[after] - depth[before];
    const gap = gapAt(z);
    let shadow = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < columns; i++) {
      // Toward the light first, so that shadows can be carried along.
      const c = isRight ? columns - 1 - i : i;
      const at = j * columns + c;
      const h = heights[at];
      if (isLow) shadow = Math.max(h, shadow - drop * gap);
      if (!isSeen[at]) continue;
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
      if (isLow) lit *= 1 - clamp((shadow - h) / (gap * 1.4), 0, 0.94);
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

  const seenAt = room(2, width * rows);
  for (let x = 0; x < width; x++) {
    const place = x / step + 0.5;
    const c = Math.floor(place);
    const t = place - c;
    let seen = rows;
    let lastY = rows + 1;
    let last = c;
    for (let j = 0; j <= steps && seen > 0; j++) {
      const at = j * columns + c;
      const h = heights[at] + (heights[at + 1] - heights[at]) * t;
      const y = level + ((eye - h) / depth[j]) * zoom * scale;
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
          seenAt[row * width + x] = depth[j];
        }
        seen = end;
      }
      lastY = y;
      last = at;
    }
  }
  return { seenAt, zoom };
}
