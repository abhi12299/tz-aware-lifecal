import { noise2, type Rgb } from "../land/canvas";
import { pngLink } from "../png";
import { channels, clamp, WIDTH } from "../svg";
import { onScreen, type Placed, toLinear } from "./coats";
import { smooth } from "./ease";

/** A colour as an amount of light. */
export const toLight = (hex: string, by = 1) =>
  channels(hex).map((v) => toLinear(v) * by) as Rgb;

/**
 * How much of the sky a cat hides from places near it, softened. Coarse, since
 * no shadow of it has a hard edge.
 */
export function shadowOf(
  { cover, wide, tall, left, top }: Placed,
  scale: number,
  {
    blur,
    shift: [dx, dy],
  }: {
    /** How soft it is, in units of the drawing. */
    blur: number;
    shift: [x: number, y: number];
  },
): (x: number, y: number) => number {
  const step = Math.max(1, Math.round(blur * scale * 0.5));
  const room = Math.ceil((blur * scale * 7) / step);
  const padX = room + Math.max(0, Math.ceil((-dx * scale) / step));
  const padY = room + Math.max(0, Math.ceil((-dy * scale) / step));
  const w =
    Math.ceil(wide / step) +
    padX +
    room +
    Math.ceil(Math.max(0, dx * scale) / step);
  const h =
    Math.ceil(tall / step) +
    padY +
    room +
    Math.ceil(Math.max(0, dy * scale) / step);
  let a = new Float32Array(w * h);
  for (let y = 0; y < tall; y += 2)
    for (let x = 0; x < wide; x += 2) {
      const at = y * wide + x;
      if (cover[at] < 40) continue;
      const cx = Math.floor((x + dx * scale) / step) + padX;
      const cy = Math.floor((y + dy * scale) / step) + padY;
      if (cx >= 0 && cy >= 0 && cx < w && cy < h) a[cy * w + cx] = 1;
    }
  // Three passes of a small box, across and then down, are smooth enough.
  let b = new Float32Array(w * h);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < h; y++)
      for (let x = 1; x < w - 1; x++) {
        const at = y * w + x;
        b[at] = (a[at - 1] + a[at] + a[at + 1]) / 3;
      }
    [a, b] = [b, a];
    for (let y = 1; y < h - 1; y++)
      for (let x = 0; x < w; x++) {
        const at = y * w + x;
        b[at] = (a[at - w] + a[at] + a[at + w]) / 3;
      }
    [a, b] = [b, a];
  }
  const soft = a;
  return (x, y) => {
    const u = (x * scale - left) / step + padX - 0.5;
    const v = (y * scale - top) / step + padY - 0.5;
    const i = Math.floor(u);
    const j = Math.floor(v);
    if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) return 0;
    const [p, q] = [u - i, v - j];
    const at = j * w + i;
    const upper = soft[at] + (soft[at + 1] - soft[at]) * p;
    const lower = soft[at + w] + (soft[at + w + 1] - soft[at + w]) * p;
    return upper + (lower - upper) * q;
  };
}

/** Paints a box of the drawing dot by dot. `paint` gives amounts of light. */
export function paintBox(
  scale: number,
  [left, top, right, bottom]: [number, number, number, number],
  paint: (x: number, y: number, into: Rgb) => void,
): string {
  const [x0, y0] = [Math.floor(left * scale), Math.floor(top * scale)];
  const wide = Math.ceil(right * scale) - x0;
  const tall = Math.ceil(bottom * scale) - y0;
  const pixels = new Uint8ClampedArray(wide * tall * 4);
  const into: Rgb = [0, 0, 0];
  for (let y = 0; y < tall; y++)
    for (let x = 0; x < wide; x++) {
      paint((x0 + x + 0.5) / scale, (y0 + y + 0.5) / scale, into);
      const at = (y * wide + x) * 4;
      pixels[at] = onScreen(into[0]);
      pixels[at + 1] = onScreen(into[1]);
      pixels[at + 2] = onScreen(into[2]);
      pixels[at + 3] = 255;
    }
  return `<image x="${x0 / scale}" y="${y0 / scale}" width="${wide / scale}" height="${tall / scale}" href="${pngLink(wide, tall, pixels)}"/>`;
}

/** Old paint, and the wood that shows where many hands and paws have been. */
const PAINT = toLight("#98a3a3");
const BARE = toLight("#9a8266");
const PLASTER = toLight("#6d6a72");

/**
 * The colour of painted wood. `along` runs with the grain, `worn` is how much
 * of the paint is gone.
 */
function wood(along: number, across: number, worn: number, into: Rgb): number {
  const grain =
    noise2(along * 0.006, across * 0.34, 51) * 0.6 +
    noise2(along * 0.03, across * 1.3, 52) * 0.4;
  const chips =
    noise2(along * 0.045, across * 0.12, 53) * 0.62 +
    noise2(along * 0.24, across * 0.5, 54) * 0.38;
  const bare = smooth(0.62, 0.5, chips + 0.5 * (1 - worn));
  const paint = 0.86 + 0.24 * grain;
  const timber = 0.6 + 0.62 * grain;
  for (let i = 0; i < 3; i++)
    into[i] = PAINT[i] * paint * (1 - bare) + BARE[i] * timber * bare;
  return bare;
}

export interface RoomLight {
  /** From the open sky, on what looks up or out. */
  outside: Rgb;
  /** Where it comes from: -1 is left. */
  side: number;
  /** From the room, on what looks at us. */
  room: Rgb;
  /** Of what comes from outside, the Sun or the Moon alone, by where from. */
  beams: [left: Rgb, above: Rgb, right: Rgb];
}

/** The sill with the cat's shadow on it, and the wall below. */
export function paintSill({
  scale,
  sill,
  edge,
  bottom,
  frame,
  light,
  stands,
  flames,
}: {
  scale: number;
  /** Where its top begins, where it drops off, and how far to paint. */
  sill: number;
  edge: number;
  bottom: number;
  frame: number;
  light: RoomLight;
  /** The cat, and whatever is out beside it. */
  stands: Placed[];
  /** Small flames, and where they burn. */
  flames: { x: number; y: number }[];
}): string {
  const { outside, side, room, beams } = light;
  const all = beams.reduce<Rgb>(
    (sum, b) => sum.map((v, i) => v + b[i]) as Rgb,
    [...outside],
  );
  // Only what hangs over the edge darkens the wall.
  const low = stands.filter((s) => (s.top + s.tall) / scale > edge + 40);
  const shadows = (blur: number, shift: [x: number, y: number]) => {
    const each = low.map((one) => shadowOf(one, scale, { blur, shift }));
    return (x: number, y: number) => {
      let most = 0;
      for (const at of each) most = Math.max(most, at(x, y));
      return most;
    };
  };
  const contact = shadows(7, [0, 5]);
  const cast = shadows(17, [-side * 26, 26]);
  // Old paint has a faint shine: each column of a cat stands on its mirror image.
  const FADE = 46 * scale;
  const mirrors = stands.map(({ pixels, wide, tall, left, top }) => {
    const foot = new Int32Array(wide).fill(-1);
    for (let x = 0; x < wide; x++)
      for (let y = tall - 1; y >= 0 && foot[x] < 0; y--)
        if (pixels[(y * wide + x) * 4 + 3] > 150) foot[x] = y;
    // Neighbouring columns share it, so that no edge shows where a paw ends.
    const APART = 3 * scale;
    return (px: number, py: number, into: Rgb) => {
      const middle = Math.round(px * scale - left);
      if (middle < -6 * APART || middle > wide + 6 * APART) return;
      const sum: Rgb = [0, 0, 0];
      let all = 0;
      for (let k = -5; k <= 5; k++) {
        const x = Math.round(middle + k * APART);
        if (x < 0 || x >= wide || foot[x] < 0) continue;
        const down = py * scale - top - foot[x];
        if (down < 0 || down > FADE) continue;
        const near = (1 - Math.abs(k) / 6) * smooth(FADE, 0, down);
        for (let dy = -2; dy <= 2; dy++) {
          const row = Math.round(
            foot[x] - down * 1.25 + dy * 1.6 * (1 + down * 0.12),
          );
          const at = (row * wide + x) * 4;
          if (at < 0 || !(pixels[at + 3] > 60)) continue;
          all += near;
          for (let i = 0; i < 3; i++) sum[i] += near * toLinear(pixels[at + i]);
        }
      }
      if (all === 0) return;
      // Eleven columns weigh six together, with five places in each.
      const by = 0.2 * Math.min(1, all / 30);
      for (let i = 0; i < 3; i++) into[i] += (sum[i] / all - into[i]) * by;
    };
  });
  const seen = new Float32Array(6);
  /** What the flames give a place on the wood, which they stand close to. */
  const fire = toLight("#ff9f45", 1.5);
  const warmth = (x: number, y: number) => {
    let sum = 0;
    for (const f of flames) {
      const [dx, dy] = [(x - f.x) / 62, (y - f.y - 30) / 34];
      sum += 1 / (1 + dx * dx + dy * dy) ** 1.4;
    }
    return sum;
  };
  const lip = 25;
  const own: Rgb = [0, 0, 0];
  return paintBox(scale, [0, sill, WIDTH, bottom], (x, y, into) => {
    if (y < edge) {
      // Its top looks at the sky. It is brightest by the glass.
      const deep = (y - sill) / (edge - sill);
      const rim = smooth(0.86, 1, deep);
      wood(x, y * 1.6, 0.2 + 0.66 * rim, own);
      const near = 1 - 0.5 * deep;
      const falls = 1 - 0.34 * Math.abs(x / WIDTH - 0.5 - side * 0.3);
      // The meeting of glass and wood is dark with dust and shade.
      const joint = smooth(0, 0.09, deep);
      const warm = flames.length ? warmth(x, y) : 0;
      const jamb = smooth(0, 60, Math.min(x, WIDTH - x) - frame + 14);
      seen.fill(1);
      for (const { dim } of stands) dim(x, y, seen);
      const [around, left, above, right, lamp, flame] = seen;
      // Darker where something touches the wood than a grid can tell.
      const open = around * Math.sqrt(around);
      const reach = near * falls * (0.4 + 0.6 * jamb);
      const into0 = 0.45 + 0.55 * joint;
      for (let i = 0; i < 3; i++)
        into[i] =
          own[i] *
          into0 *
          (outside[i] * (reach + 0.5 * rim) * open +
            (beams[0][i] * left + beams[1][i] * above + beams[2][i] * right) *
              (reach + 0.5 * rim) +
            room[i] * (0.5 + 0.5 * deep) * (0.5 * open + 0.5 * lamp) +
            fire[i] * warm * flame);
      for (const mirror of mirrors) mirror(x, y, into);
      return;
    }
    if (y < edge + lip) {
      // Its front looks at us, under a rounded edge that still sees the sky.
      const down = (y - edge) / lip;
      wood(x, y * 1.2 + 300, 0.3 + 0.6 * smooth(0.24, 0, down), own);
      const round = Math.exp(-down * 7);
      const dark = 1 - 0.6 * contact(x, y - 4);
      const warm = flames.length ? 0.34 * warmth(x, y) : 0;
      for (let i = 0; i < 3; i++)
        into[i] =
          own[i] *
          dark *
          (room[i] * (0.9 - 0.42 * down) +
            all[i] * 0.62 * round +
            fire[i] * warm);
      return;
    }
    // Plaster, darkest right under the sill.
    const below = y - edge - lip;
    const rough =
      0.94 +
      0.1 * noise2(x * 0.011, y * 0.013, 61) +
      0.05 * noise2(x * 0.09, y * 0.09, 62);
    const under = 1 - 0.72 * Math.exp(-below / 26);
    const dark = 1 - 0.55 * cast(x, y - 8);
    const far = 1 - 0.3 * clamp(below / 300, 0, 1);
    for (let i = 0; i < 3; i++)
      into[i] = PLASTER[i] * rough * under * dark * far * room[i] * 0.5;
  });
}

/** One side of the window: the board that looks at us and the one it stands on. */
export function paintJamb({
  scale,
  isLeft,
  frame,
  bottom,
  light,
}: {
  scale: number;
  isLeft: boolean;
  frame: number;
  bottom: number;
  light: RoomLight;
}): string {
  const { side, room, beams } = light;
  const outside = beams.reduce<Rgb>(
    (sum, b) => sum.map((v, i) => v + b[i]) as Rgb,
    [...light.outside],
  );
  const from = isLeft ? 0 : WIDTH - frame;
  const inner = 13;
  // The inside of the board on the right is lit from the left.
  const faces = clamp(0.55 + (isLeft ? side : -side) * 0.6, 0.12, 1.1);
  const own: Rgb = [0, 0, 0];
  return paintBox(scale, [from, 0, from + frame, bottom], (x, y, into) => {
    // How far it is from the glass.
    const d = isLeft ? from + frame - x : x - from;
    const down = y / bottom;
    if (d < inner) {
      wood(y, d * 2.2 + (isLeft ? 40 : 90), 0.12, own);
      const putty = smooth(0, 2.6, d);
      for (let i = 0; i < 3; i++)
        into[i] =
          own[i] *
          (0.4 + 0.6 * putty) *
          (outside[i] * faces * (0.62 + 0.3 * down) * (1 - 0.3 * (d / inner)) +
            room[i] * 0.3);
      return;
    }
    const e = d - inner;
    const bead = Math.exp(-e / 1.5);
    wood(y, d * 1.4 + (isLeft ? 140 : 190), 0.14 + 0.42 * bead, own);
    for (let i = 0; i < 3; i++)
      into[i] = own[i] * (room[i] * 0.62 + outside[i] * 0.55 * faces * bead);
  });
}
