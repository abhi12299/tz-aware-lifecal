/** Red, green and blue, each from 0 to 255 for a colour of something. */
export type Rgb = [red: number, green: number, blue: number];

/** Repeatable random value from 0 to 1 for a pair of whole numbers. */
export function hash(x: number, y: number, seed: number): number {
  let h =
    Math.imul(x, 374761393) ^
    Math.imul(y, 668265263) ^
    Math.imul(seed, 1103515245);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const LOTS = 65536;
const table = Float32Array.from({ length: LOTS + 1 }, (_, i) =>
  hash(i % LOTS, 0, 9),
);

/**
 * Smooth random values from 0 to 1 over a plane, one bump per unit. Most of the
 * time a picture takes goes here, so the values come from a table.
 */
export function noise2(x: number, y: number, seed: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const a = x - i;
  const b = y - j;
  const u = a * a * (3 - 2 * a);
  const at = Math.imul(j, 40503) + Math.imul(seed, 9973) + i;
  const near = at & (LOTS - 1);
  const next = (at + 40503) & (LOTS - 1);
  const top = table[near] + (table[near + 1] - table[near]) * u;
  const low = table[next] + (table[next + 1] - table[next]) * u;
  return top + (low - top) * b * b * (3 - 2 * b);
}

/**
 * Room for one picture, kept from the last one: giving back several megabytes
 * each time costs more than filling them. Every use has a place of its own.
 */
const rooms: Float32Array[] = [];
export function room(use: 0 | 1 | 2, size: number): Float32Array {
  if (!rooms[use] || rooms[use].length < size)
    rooms[use] = new Float32Array(size);
  return rooms[use].subarray(0, size).fill(0);
}

/** Share of the air's colour in front of a thing, for each row of the strip. */
export type Veil = Float32Array;

/**
 * The strip of the screen that holds the land, as dots. Colours are kept
 * multiplied by how much of the dot they fill, so edges against the sky are
 * smooth.
 */
export class Canvas {
  /** Dots per unit of the drawing. */
  readonly scale: number;
  readonly width: number;
  readonly rows: number;
  /** The first row, in dots from the top of the screen. */
  readonly top: number;
  readonly data: Float32Array;
  /** The colour of the air at each column, three numbers for each. */
  readonly air: Float32Array;

  /** `top` and `rows` are in dots. Layers of one picture share their air. */
  constructor(
    scale: number,
    top: number,
    rows: number,
    air: Float32Array = new Float32Array(Math.round(1000 * scale) * 3),
    use: 0 | 1 = 0,
  ) {
    this.scale = scale;
    this.width = Math.round(1000 * scale);
    this.top = top;
    this.rows = rows;
    this.data = room(use, this.width * rows * 4);
    this.air = air;
  }

  /** An empty strip to be laid over this one, before the next is asked for. */
  layer(): Canvas {
    return new Canvas(this.scale, this.top, this.rows, this.air, 1);
  }

  /** The same, but it goes on below this one down to a row. */
  longLayer(rows: number): Canvas {
    return new Canvas(this.scale, this.top, rows, this.air, 1);
  }

  /** From units of the drawing to rows of the strip, and back. */
  row(y: number): number {
    return y * this.scale - this.top;
  }
  y(row: number): number {
    return (row + 0.5 + this.top) / this.scale;
  }

  /** Lays a colour over one dot, seen through the air. */
  dot(
    x: number,
    y: number,
    r: number,
    g: number,
    b: number,
    cover: number,
    veil: number,
  ) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.rows || cover <= 0)
      return;
    const { data, air } = this;
    const at = (y * this.width + x) * 4;
    const from = x * 3;
    const keep = 1 - cover;
    data[at] = data[at] * keep + (r + (air[from] - r) * veil) * cover;
    data[at + 1] =
      data[at + 1] * keep + (g + (air[from + 1] - g) * veil) * cover;
    data[at + 2] =
      data[at + 2] * keep + (b + (air[from + 2] - b) * veil) * cover;
    data[at + 3] = data[at + 3] * keep + cover;
  }

  /** Takes away a share of the light of one dot. */
  dim(x: number, y: number, share: number) {
    const at = (y * this.width + x) * 4;
    for (let i = 0; i < 3; i++) this.data[at + i] *= 1 - share;
  }

  /** A box in units of the drawing, with smooth edges. */
  box(
    left: number,
    top: number,
    right: number,
    bottom: number,
    [r, g, b]: Rgb,
    veil: Veil,
    opacity = 1,
  ) {
    const [x0, x1] = [left * this.scale, right * this.scale];
    const [y0, y1] = [this.row(top), this.row(bottom)];
    const lastX = Math.min(this.width, Math.ceil(x1));
    const lastY = Math.min(this.rows, Math.ceil(y1));
    for (let y = Math.max(0, Math.floor(y0)); y < lastY; y++) {
      const tall = (Math.min(y + 1, y1) - Math.max(y, y0)) * opacity;
      for (let x = Math.max(0, Math.floor(x0)); x < lastX; x++) {
        const wide = Math.min(x + 1, x1) - Math.max(x, x0);
        this.dot(x, y, r, g, b, tall * wide, veil[y]);
      }
    }
  }

  /** Swaps left and right. */
  flip() {
    const { data, width, rows } = this;
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < width >> 1; x++) {
        const a = (y * width + x) * 4;
        const b = (y * width + width - 1 - x) * 4;
        // Most of a layer is empty, on both sides.
        if (data[a + 3] === 0 && data[b + 3] === 0) continue;
        for (let i = 0; i < 4; i++) {
          const kept = data[a + i];
          data[a + i] = data[b + i];
          data[b + i] = kept;
        }
      }
  }

  /** Lays another strip that begins at the same row over this one. */
  over(front: Canvas) {
    const { data } = this;
    for (let i = 0; i < data.length; i += 4) {
      const cover = front.data[i + 3];
      if (cover === 0) continue;
      const keep = Math.max(0, 1 - cover);
      for (let k = 0; k < 4; k++)
        data[i + k] = data[i + k] * keep + front.data[i + k];
    }
  }

  /** Red, green, blue and opacity for each dot from one row on, 0 to 255. */
  pixels(first: number): Uint8ClampedArray {
    const { data } = this;
    const from = first * this.width * 4;
    const out = new Uint8ClampedArray(data.length - from);
    for (let i = 0; i < out.length; i += 4) {
      const cover = data[from + i + 3];
      if (cover < 0.004) continue;
      const by = cover > 0.998 ? 1 : 1 / cover;
      out[i] = data[from + i] * by;
      out[i + 1] = data[from + i + 1] * by;
      out[i + 2] = data[from + i + 2] * by;
      out[i + 3] = cover * 255;
    }
    return out;
  }

  /** The first row with something in it, for each column. */
  skyline(): Float32Array {
    const { data, width, rows } = this;
    const top = new Float32Array(width).fill(rows);
    for (let y = rows - 1; y >= 0; y--)
      for (let x = 0; x < width; x++)
        if (data[(y * width + x) * 4 + 3] > 0.25) top[x] = y;
    return top;
  }
}
