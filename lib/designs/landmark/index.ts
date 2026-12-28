import type { Sight, Terrain } from "@/lib/terrain/terrain";
import { noise2 } from "../land/canvas";
import { drawRelief } from "../land/relief";
import { type View, veilFor } from "../land/view";
import { clamp } from "../svg";
import { DRAWINGS } from "./drawings";
import { Mason } from "./kit";
import type { Drawing } from "./types";

/** Units across that a landmark may take, unless its drawing asks for more. */
const ROOM = 216;
/** The hour when its lights go down for the night, and up again. */
const LATE = [1, 6];

/** Units that a mountain may reach, so that there is some sky left above it. */
const MOUNTAIN = 112;
/** One that has to rise out of a range may reach a little more. */
const PEAK = 136;

/** A landmark as it comes in one picture. */
export interface Landmark {
  drawing: Drawing;
  /** How tall it is and half its width, in units on a tall screen. */
  up: number;
  half: number;
  /** 0 where it stands, 1 where it goes out of view. */
  away: number;
  /** The day of the year. */
  day: number;
}

/** Where in a view it stands. */
export interface Stand {
  /** Its middle, in units across. */
  x: number;
  /** Units below the horizon where it meets the ground. */
  foot: number;
  /** How far off it looks, from 0 to 1. */
  away: number;
  /** Units of water before it that can hold its reflection, if it has one. */
  deep?: number;
  /** Units below the horizon where that water begins, if not at its foot. */
  shore?: number;
}

/** Whether it stands behind the rest of the land, and not on it. */
export const isMountain = ({ ground, isPeak }: Drawing) => !!(ground || isPeak);

/**
 * How tall something is drawn. A tower ten times as high as a gate cannot be
 * ten times as tall here, but it is still the taller one.
 */
function upFor({ height, away }: Sight, drawing: Drawing) {
  const { tall, wide, base = 0, room = ROOM } = drawing;
  const whole = height ? height + base : tall;
  const up = Math.min(
    clamp(32 * Math.log(whole) - 20, 60, 138),
    (room * tall) / wide,
  );
  // One sees a mountain from far away, and it gets smaller on the way.
  const most = drawing.isPeak ? PEAK : MOUNTAIN;
  return isMountain(drawing) ? Math.min(up, most) * (1 - 0.4 * away) : up;
}

/** The landmark in view on a day of the year, if there is one. */
export function landmarkIn(
  { landmarks = [], scene, isAtSea }: Terrain,
  day: number,
): Landmark | null {
  const sights = landmarks.filter(({ drawing }) => {
    const { isBySea, isInWater } = DRAWINGS[drawing];
    // Out on the water there is nothing for the others to stand on.
    return isAtSea ? isBySea && isInWater : !isBySea || scene === "coast";
  });
  if (sights.length === 0) return null;
  const sight = sights[day % sights.length];
  const drawing = DRAWINGS[sight.drawing];
  const up = upFor(sight, drawing);
  const half = ((drawing.wide / 2) * up) / drawing.tall;
  return { drawing, up, half, away: sight.away, day };
}

/** Draws it where it stands, and its reflection if that is in water. */
export function drawLandmark(
  view: View,
  landmark: Landmark,
  { x, foot, away, deep: water, shore = foot }: Stand,
  hour: number,
) {
  const { canvas, horizon, k, look } = view;
  const { drawing, up, half } = landmark;
  const { draw, ground, flood, tall, isInWater } = drawing;
  const layer = canvas.layer();
  if (ground)
    drawRelief({ ...view, canvas: layer }, ground({ ...landmark, look, x, k }));
  const isLate = hour >= LATE[0] && hour < LATE[1];
  draw?.(
    new Mason(view, layer, veilFor(view, away, foot + 8), {
      x,
      foot: horizon + foot * k,
      unit: (up * k) / tall,
      tall,
      flood: flood
        ? { ...flood, power: flood.power * (isLate ? 0.25 : 1) }
        : null,
    }),
  );
  canvas.over(layer);
  if (!isInWater && !water) return;
  // Upside down in the water, broken by the waves and soon lost.
  const { scale, width, rows, data } = canvas;
  const line = Math.round(canvas.row(horizon + foot * k));
  const start = Math.round(canvas.row(horizon + shore * k));
  const deep = Math.min((water ?? 46) * k * scale, rows - start);
  const from = Math.max(0, Math.floor((x - half * 1.15) * scale));
  const to = Math.min(width, Math.ceil((x + half * 1.15) * scale));
  for (let down = 0; down < deep; down++) {
    const share = down / deep;
    const source = line - 1 - Math.round(down * 1.7);
    if (source < 0) break;
    const row = (start + down) * width;
    for (let px = from; px < to; px++) {
      const wave =
        noise2(px / scale / (3 + 14 * share), down / scale / 1.7, 71) - 0.5;
      const at = clamp(
        Math.round(px + wave * scale * (2 + 11 * share)),
        0,
        width - 1,
      );
      const i = (source * width + at) * 4;
      const cover = layer.data[i + 3];
      if (cover < 0.02) continue;
      const on = 0.5 * (1 - share) ** 1.3 * clamp(0.75 + wave * 1.6, 0, 1);
      const into = (row + px) * 4;
      for (let c = 0; c < 3; c++)
        data[into + c] += (layer.data[i + c] - data[into + c] * cover) * on;
    }
  }
}

/** Still water around the foot of a landmark: a river, a moat or a pool. */
export function drawPool(
  view: View,
  {
    x,
    half,
    foot,
    deep,
  }: { x: number; half: number; foot: number; deep: number },
) {
  const { canvas, horizon, k, look } = view;
  const { scale, width, rows, air } = canvas;
  const seed = look.seed + 77;
  const veil = veilFor(view, 0.2, foot + deep);
  const from = Math.max(0, Math.floor((x - half) * scale));
  const to = Math.min(width, Math.ceil((x + half) * scale));
  const first = Math.max(0, Math.floor(canvas.row(horizon + (foot - 3) * k)));
  for (let px = from; px < to; px++) {
    const at = px / scale;
    // Its near bank is a flat curve, and both banks are a little uneven.
    const share = Math.max(0, 1 - ((at - x) / half) ** 6) ** 0.5;
    const bank = 1.6 * (noise2(at / 19, 1.5, seed) - 0.5);
    const end =
      (deep +
        9 * (noise2(at / 58, 2.5, seed + 2) - 0.5) +
        4 * (noise2(at / 15, 3.5, seed + 3) - 0.5)) *
      share;
    for (let y = first; y < rows; y++) {
      const down = (canvas.y(y) - horizon) / k - foot;
      if (down > end + 1) break;
      const near = (end - down) * scale * k;
      const cover =
        clamp((down + 2.4 * share + bank * share) * scale * k, 0, 1) *
        clamp(near, 0, 1);
      if (cover <= 0) continue;
      const wave =
        noise2(at / (6 + Math.abs(down)), down * 0.8, seed + 1) - 0.5;
      // The bank next to us throws a dark edge on the water.
      const dark =
        (0.84 - 0.1 * wave) * (0.62 + 0.38 * clamp(near / (4.6 * scale), 0, 1));
      const i = px * 3;
      canvas.dot(
        px,
        y,
        air[i] * dark * 0.9,
        air[i + 1] * dark * 0.97,
        air[i + 2] * dark * 1.06,
        cover,
        veil[y] * 0.3,
      );
    }
  }
}
