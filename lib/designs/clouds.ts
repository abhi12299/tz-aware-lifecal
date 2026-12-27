import { ease, noise } from "./noise";
import { pngLink } from "./png";
import { channels, clamp, WIDTH } from "./svg";

/**
 * Units of the drawing for each dot. Clouds are soft, so few dots will do, and
 * fewer still for a picture the size of a stamp.
 */
const DOT = 8;
const STAMP_DOT = 20;
/** Room past each side of the screen, for clouds to drift in from. */
export const CLOUD_MARGIN = 120;

const HOUR = 3_600_000;

function billow(x: number, y: number, z: number, octaves: number): number {
  let [sum, total, size] = [0, 0, 1];
  let [a, b, c] = [x, y, z];
  for (let i = 0; i < octaves; i++) {
    sum += size * noise(a, b, c);
    total += size;
    size *= 0.52;
    a = a * 2.03 + 11.3;
    b = b * 2.03 + 5.7;
    c = c * 1.6 + 3.1;
  }
  return sum / total;
}

/**
 * Clouds as a picture, seen from below like a ceiling: big overhead, small and
 * flat toward the horizon. They are lit from where the Sun or Moon is, and
 * drift and change shape as the hours go by.
 */
export function cloudPicture({
  horizon,
  cover,
  now,
  lit,
  shade,
  glow,
  source,
  density,
  scale,
}: {
  /** Where the clouds end, in units from the top. */
  horizon: number;
  /** Share of the sky they fill, from 0 to 1. */
  cover: number;
  now: Date;
  lit: string;
  shade: string;
  /** Colour of the light where it comes through, and where it comes from. */
  glow: string;
  source: { x: number; y: number };
  /** How solid the thickest cloud is, from 0 to 1. */
  density: number;
  /** Pixels per unit of the drawing. */
  scale: number;
}): { width: number; height: number; link: string } {
  const dot = scale < 0.3 ? STAMP_DOT : DOT;
  const columns = Math.ceil((WIDTH + 2 * CLOUD_MARGIN) / dot);
  const rows = Math.ceil(horizon / dot);
  const pixels = new Uint8ClampedArray(columns * rows * 4);
  const [bright, dark, warm] = [lit, shade, glow].map(channels);
  const hours = (now.getTime() / HOUR) % 5000;
  const edge = 0.68 - 0.4 * cover;

  for (let row = 0; row < rows; row++) {
    const y = (row + 0.5) * dot;
    // How far away this height is, if the clouds are a flat ceiling.
    const away = 1 / (1.12 - y / horizon);
    const deep = 3 * Math.log(away) + 0.3 * away;
    // The clock sits at the top, in white, so it is kept a little darker.
    const dim = 0.6 + 0.4 * ease(0.28, 0.72, y / horizon);
    for (let column = 0; column < columns; column++) {
      const x = (column + 0.5) * dot - CLOUD_MARGIN;
      const wide = ((x - WIDTH / 2) / WIDTH) * away * 2.3 + hours * 0.45;
      const thick = billow(wide, deep, hours * 0.12, 5);
      const puff = ease(edge, edge + 0.2, thick);
      // A full sky closes up into one sheet.
      const sheet = 0.8 * ease(0.7, 1, cover);
      const solid = puff + (1 - puff) * sheet;
      if (solid < 0.004) continue;

      // Less cloud a step toward the light means that this side is lit.
      const dx = source.x - x;
      const dy = source.y - y;
      const far = Math.hypot(dx, dy) || 1;
      const toward = billow(
        wide + (dx / far) * 0.16,
        deep + (dy / far) * 0.16,
        hours * 0.12,
        3,
      );
      const facing = clamp(0.5 + (thick - toward) * 3.2, 0, 1);
      const depth = ease(edge, edge + 0.34, thick);
      const light = clamp(0.25 + 0.75 * facing - 0.45 * depth + 0.2, 0, 1);
      const through = Math.exp(-far / 170) * (1 - 0.45 * depth);

      const at = (row * columns + column) * 4;
      for (let i = 0; i < 3; i++) {
        const grey = (dark[i] + (bright[i] - dark[i]) * light) * dim;
        pixels[at + i] = grey + (warm[i] - grey) * through * 0.75;
      }
      pixels[at + 3] = 255 * solid * density * (1 - 0.35 * through);
    }
  }
  return {
    width: columns * dot,
    height: rows * dot,
    link: pngLink(columns, rows, pixels),
  };
}
