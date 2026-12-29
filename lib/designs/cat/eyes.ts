type Color = readonly [red: number, green: number, blue: number];

/** What its eyes do in this light. */
export interface Look {
  /** How far the pupils are open: 0 is a slit, 1 is round. */
  open: number;
  /** On which side the brightest light stands, seen by us: -1 is left. */
  side: number;
  /** The colour of that light in the eyes. */
  shine: Color;
}

/** Paints pupils and glints, which change with the light, into open eyes. */
export function paintEyes(
  pixels: Uint8ClampedArray,
  wide: number,
  tall: number,
  /** The last says how high above the middle the lid is, as a part of r. */
  eyes: readonly (readonly [x: number, y: number, r: number, lid?: number])[],
  { open, side, shine }: Look,
) {
  const MANY = 4;
  let top = 0;
  /** Fills what `inside` says, with soft edges. */
  const fill = (
    [x, y, rx, ry]: readonly [number, number, number, number],
    color: Color,
    inside: (a: number, b: number) => number,
  ) => {
    for (let j = Math.floor(y - ry); j <= y + ry; j++)
      for (let i = Math.floor(x - rx); i <= x + rx; i++) {
        if (i < 0 || j < 0 || i >= wide || j >= tall) continue;
        let part = 0;
        for (let k = 0; k < MANY * MANY; k++) {
          const a = (i + ((k % MANY) + 0.5) / MANY - x) / rx;
          const b = (j + (Math.floor(k / MANY) + 0.5) / MANY - y) / ry;
          if (j + (Math.floor(k / MANY) + 0.5) / MANY > top)
            part += inside(a, b);
        }
        part /= MANY * MANY;
        const at = (j * wide + i) * 4;
        for (let c = 0; c < 3; c++)
          pixels[at + c] += (color[c] - pixels[at + c]) * part;
      }
  };
  const round = (a: number, b: number) => (a * a + b * b < 1 ? 1 : 0);
  const blurred = (a: number, b: number) =>
    Math.max(0, 1 - a * a - b * b) ** 1.5;
  // Pointed above and below when it is narrow, and round when it is wide.
  const bend = Math.max(0.5, 1 - 0.75 * Math.max(0, open - 0.5));
  const pupil = (a: number, b: number) =>
    Math.abs(b) < 1 && Math.abs(a) < (1 - b * b) ** bend ? 1 : 0;
  for (const [x, y, r, lid = 1] of eyes) {
    top = y - r * lid;
    // The brightest light stands lower when the lid does.
    const high = Math.min(0.35, lid - 0.2);
    const size = [x, y, r * (0.03 + 0.36 * open), r * 0.61] as const;
    fill(size, [28, 28, 26], pupil);
    // The sky stands in the upper part of it.
    fill(size, [84, 92, 108], (a, b) =>
      b < 0 ? pupil(a, b) * 0.8 * Math.min(1, -b * 2.4) : 0,
    );
    // The far side of the room, very faint.
    fill(
      [x - side * r * 0.36, y + r * 0.34, r * 0.3, r * 0.2],
      shine,
      (a, b) => 0.2 * blurred(a, b),
    );
    fill([x + side * r * 0.2, y - r * high, r * 0.15, r * 0.15], shine, round);
  }
}
