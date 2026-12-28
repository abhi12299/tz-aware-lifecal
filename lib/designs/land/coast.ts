import type { Landmark, Stand } from "../landmark";
import type { Light } from "../landscape";
import { ease } from "../noise";
import { channels, clamp, mix } from "../svg";
import { hash, noise2, type Rgb } from "./canvas";
import { curve, shore } from "./country";
import { blend, part, type Source, under } from "./light";
import { drawRelief } from "./relief";
import { drawBlocks, type Style } from "./town";
import { drawPalm, drawWood } from "./trees";
import { type View, veilFor } from "./view";

const SNOW: Rgb = [236, 242, 250];
const SAND: Rgb = [226, 200, 158];

/** What shines on the water: the Sun or Moon, and the lights of a town. */
export interface Glitter {
  source: Source | null;
  /** The part of the shore with lit windows, if there is one. */
  town: [from: number, to: number] | null;
}

/**
 * Open water. It gives back the sky above it, low sky far away and higher sky
 * near us, and its waves break the light of the Sun or Moon into a path.
 */
function drawSea(view: View, light: Light, { source, town }: Glitter) {
  const { canvas, look, horizon, k, darkness } = view;
  const { width, rows, scale } = canvas;
  const first = Math.floor(canvas.row(horizon));
  const low = channels(mix(light.low, light.middle, 0.35));
  const high = channels(
    mix(mix(light.middle, light.high, 0.62), "#0d3a4e", 0.22 * (1 - darkness)),
  );
  const shine = source ? channels(source.color) : [0, 0, 0];
  const strength = source?.strength ?? 0;
  const lamps = town
    ? Float32Array.from({ length: width }, (_, px) => {
        const x = px / scale;
        const inside =
          ease(town[0] - 4, town[0] + 14, x) *
          (1 - ease(town[1] - 14, town[1] + 4, x));
        return (
          inside *
          ease(0.6, 0.85, noise2(x / 5.5, 0.5, 91)) *
          view.awake *
          2.2 *
          darkness
        );
      })
    : null;
  for (let y = Math.max(0, first); y < rows; y++) {
    const down = Math.max(0.2, (canvas.y(y) - horizon) / k);
    const edge = clamp(y + 1 - canvas.row(horizon), 0, 1);
    const near = ease(0, 78, down);
    const size = 5 + down * 0.85;
    const line = 30 * Math.log(down + 5);
    const veil = Math.max(
      0.5 * Math.exp(-down / 5),
      look.haze * Math.exp(-down / (16 + 40 * look.haze)),
    );
    const spread = 9 + down * 0.8;
    // Waves are long and flat, so a look at every third dot is enough.
    const waveAt = (x: number) => {
      const u = (x / scale - 500) / size;
      return (
        noise2(u, line, 21) * 0.62 +
        noise2(u * 2.3 + 7, line * 1.9, 22) * 0.38 -
        0.5
      );
    };
    let [before, after] = [0, waveAt(0)];
    for (let x = 0; x < width; x++) {
      const at = x / scale;
      const third = x % 3;
      if (third === 0) {
        before = after;
        after = waveAt(x + 3);
      }
      const wave = before + ((after - before) * third) / 3;
      const depth = clamp(0.2 + near * 0.8 + wave * (0.24 + 0.5 * near), 0, 1);
      let r = low[0] + (high[0] - low[0]) * depth;
      let g = low[1] + (high[1] - low[1]) * depth;
      let b = low[2] + (high[2] - low[2]) * depth;
      if (strength > 0.02 && source) {
        const off = (at - source.x + wave * 18 * near) / spread;
        const path = Math.exp(-off * off * 0.7) * strength;
        if (path > 0.01) {
          const spark = ease(
            0.16 - 0.34 * path + 0.12 * near,
            0.3 - 0.3 * path + 0.12 * near,
            wave,
          );
          const on = clamp(
            path * 0.3 + spark * (0.35 + 0.65 * path) * Math.min(1, path * 3),
            0,
            1,
          );
          r += (shine[0] - r) * on;
          g += (shine[1] - g) * on;
          b += (shine[2] - b) * on;
        }
      }
      if (lamps && lamps[x] > 0.02) {
        const on = clamp(
          lamps[x] * Math.exp(-down / 34) * (0.5 + wave * 2.4),
          0,
          0.85,
        );
        r += (255 - r) * on;
        g += (190 - g) * on;
        b += (110 - b) * on;
      }
      canvas.dot(x, y, r, g, b, edge, veil);
    }
  }
}

/** Lays a piece of rocky shore over what is there. */
function drawShore(view: View, site: Parameters<typeof shore>[1]) {
  const layer = view.canvas.layer();
  drawRelief({ ...view, canvas: layer }, shore(view.look, site));
  view.canvas.over(layer);
}

/** Sand that hooks in from one side, wet where the last wave ran back. */
function drawBeach(view: View, light: Light, shore: (x: number) => number) {
  const { canvas, lamp, look, horizon, k, darkness } = view;
  const { scale, width, rows } = canvas;
  const wet = part(mix(light.low, light.middle, 0.4));
  const foam = part(mix(light.low, "#ffffff", 0.6 - 0.45 * darkness));
  const dry = under(
    blend(SAND, SNOW, look.white * 0.85),
    lamp,
    0.2 + 0.8 * lamp.up,
    0.94,
  );
  const damp = blend(wet, dry, 0.35);
  const first = Math.max(0, Math.floor(canvas.row(horizon + 12 * k)));
  for (let px = 0; px < width; px++) {
    const x = px / scale;
    const wash =
      (noise2(x / 34, 1.5, 61) - 0.5) * 5 +
      (noise2(x / 9, 4.5, 62) - 0.5) * 1.6;
    const edge = shore(x) + wash;
    // A second, broken line where the next wave is on its way.
    const next = 8 + 3 * noise2(x / 50, 7.5, 63);
    const isBroken = noise2(x / 15, 9.5, 64) > 0.42;
    const strong = 0.55 + 0.45 * noise2(x / 7, 2.5, 66);
    for (let y = first; y < rows; y++) {
      const past = canvas.y(y) - horizon - edge * k;
      if (past < -next - 2) continue;
      if (past < 0) {
        const on = isBroken
          ? clamp(1.2 - Math.abs(past + next), 0, 1) * 0.6
          : 0;
        canvas.dot(px, y, foam[0], foam[1], foam[2], on, 0);
        continue;
      }
      const soak = 1 - ease(3, 26, past);
      const grain = noise2(x / 30, past / 7, 65) - 0.5;
      const tone = 1 + grain * 0.14;
      const on = clamp(past * scale + 0.5, 0, 1);
      canvas.dot(
        px,
        y,
        (dry[0] + (damp[0] - dry[0]) * soak) * tone,
        (dry[1] + (damp[1] - dry[1]) * soak) * tone,
        (dry[2] + (damp[2] - dry[2]) * soak) * tone,
        on,
        0,
      );
      const lace = clamp(1.5 - Math.abs(past - 0.6), 0, 1) * strong;
      canvas.dot(px, y, foam[0], foam[1], foam[2], lace * 0.8, 0);
    }
  }
}

export function drawCoast(
  view: View,
  {
    light,
    source,
    style,
    isAtSea,
    landmark,
    place,
  }: {
    light: Light;
    source: Source | null;
    /** The town along the shore, if this is a big city. */
    style: Style | null;
    isAtSea: boolean;
    landmark: Landmark | null;
    /** Draws it, once all that is behind it is there. */
    place: (stand: Stand) => void;
  },
) {
  const { look, canvas } = view;
  const { seed, isMirrored } = look;
  // Nobody plants palms on an empty desert shore, but towns do.
  const hasPalms = look.isWarm && (look.cover !== "bare" || style !== null);
  const side = (x: number) => (isMirrored ? 1000 - x : x);
  const span = (a: number, b: number) =>
    isMirrored ? { from: 1000 - b, to: 1000 - a } : { from: a, to: b };
  const town = style && !isAtSea ? span(640, 1000) : null;
  drawSea(view, light, { source, town: town && [town.from, town.to] });
  if (isAtSea) return place({ x: 500, foot: 5, away: 0.3 });
  const { ground, isInWater, isBySea, isAcross } = landmark?.drawing ?? {};
  const half = landmark?.half ?? 0;
  // Mountains rise behind the shore, and some things stand out in the water.
  if (ground) place({ x: isMirrored ? 540 : 430, foot: 4, away: 0 });

  // The far headland drops to the sea in two uneven steps.
  const tall = 0.85 + 0.3 * hash(seed, 1, 80);
  const flat = style ? 0.45 : 1;
  const land = veilFor(view, 0.5, 8);
  const far = curve(
    [
      [600, -4],
      [700, 1],
      [724, 6],
      [770, 9],
      [800, 20],
      [858, 25],
      [888, 40],
      [960, 45],
      [1060, 52],
    ],
    isMirrored,
  );
  drawShore(view, {
    z: 7,
    deep: 2.4,
    top: (x) => far(x) * tall * flat,
    turf: 1,
  });
  const isAfloat = isInWater && isBySea && !ground;
  const isAshore = landmark && !ground && !isAfloat;
  if (town && style) {
    // A slim tower stands among the others, anything else at the end of them.
    const isSlim = isAshore && !isInWater && half < 44;
    const x = side(isSlim ? 716 : 644 - half);
    const quay = isAshore && !isSlim ? half * 2 + 10 : 0;
    drawBlocks(view, {
      style,
      ...town,
      size: 0.72,
      foot: 2.5,
      beyond: 0.12,
      open: isSlim && [x - half - 4, x + half + 4],
    });
    // A wall along the water, for all of it to stand on.
    const stone = under([176, 170, 160], view.lamp, 0.25, 0.75);
    const { horizon, k } = view;
    canvas.box(
      town.from - 4 - (isMirrored ? 0 : quay),
      horizon - 0.6 * k,
      town.to + 4 + (isMirrored ? quay : 0),
      horizon + 4 * k,
      stone,
      land,
    );
    if (isAshore && isInWater) place({ x, foot: 3.4, away: 0.34 });
    else if (isAshore)
      place({ x, foot: 0.6, away: 0.34, shore: 4, deep: isSlim ? 0 : 30 });
    drawWood(view, land, {
      foot: () => 0.5,
      size: 5,
      count: 40,
      seed: seed + 82,
      ...town,
    });
    // Houses and trees go on up to its side, so that it belongs to the town.
    if (quay)
      drawWood(view, land, {
        foot: () => 0.5,
        size: 6,
        count: 9,
        seed: seed + 86,
        ...span(618, 664),
      });
  } else if (isAshore) {
    // Low green land runs out from the headland for it to stand on.
    const x = side(610);
    const bank = curve(
      [
        [606 - half - 130, -8],
        [606 - half - 60, 2],
        [606 - half - 20, 5],
        [1000, 6],
      ],
      isMirrored,
    );
    drawShore(view, { z: 5, deep: 1.4, top: bank, turf: 1 });
    place({ x, foot: 2, away: 0.3 });
    if (look.cover !== "tundra" && !isBySea)
      drawWood(view, veilFor(view, 0.4, 10), {
        foot: () => 4,
        size: 6,
        count: 26,
        seed: seed + 83,
        ...span(610 - half - 40, 1000),
      });
  }
  if (isAfloat)
    place({ x: side(isAcross ? 690 - half : 500), foot: 6, away: 0.3 });

  const hook = curve(
    [
      [-40, 15],
      [0, 17],
      [110, 21],
      [215, 31],
      [300, 47],
      [355, 67],
      [410, 100],
      [470, 150],
      [560, 260],
    ],
    isMirrored,
  );
  drawBeach(view, light, hook);
  const close = veilFor(view, 0.1, 80);
  if (hasPalms) {
    drawPalm(view, close, side(26), 46, 128, isMirrored ? -44 : 44, seed + 84);
    drawPalm(view, close, side(-6), 40, 84, isMirrored ? -30 : 30, seed + 85);
  } else {
    const rocks = curve(
      [
        [-40, 50],
        [10, 58],
        [48, 60],
        [74, 42],
        [96, 30],
        [128, 4],
        [160, -20],
        [196, -46],
      ],
      isMirrored,
    );
    drawShore(view, { z: 1.1, deep: 0.5, top: rocks, turf: 0.6 });
  }
}
