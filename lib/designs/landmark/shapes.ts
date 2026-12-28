import type { Profile, Ring } from "./kit";

/** Points of a smooth line through the ones given. */
export function smooth(points: Ring, steps = 6): Ring {
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))];
  const out: Ring = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const mix = (j: 0 | 1) =>
        0.5 *
        (2 * b[j] +
          (c[j] - a[j]) * t +
          (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
          (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push([mix(0), mix(1)]);
    }
  }
  out.push(at(points.length - 1));
  return out;
}

/** An outline that is the same on both sides, from its right half going up. */
export const both = (half: Ring, x = 0): Ring => [
  ...half.map(([dx, y]): [number, number] => [x + dx, y]),
  ...half.map(([dx, y]): [number, number] => [x - dx, y]).reverse(),
];

/** An opening `wide` across, straight up to `spring` and closed at `crown`. */
export function arch(
  x: number,
  wide: number,
  foot: number,
  spring: number,
  crown: number,
  kind: "round" | "pointed" = "round",
): Ring {
  const half = wide / 2;
  const rise = crown - spring;
  const curve: Ring = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    if (kind === "round") {
      const angle = (t * Math.PI) / 2;
      return [half * Math.cos(angle), spring + rise * Math.sin(angle)];
    }
    // Two arcs that meet in a point, a little fuller than a straight gable.
    const angle = (t * Math.PI) / 3;
    return [
      half * (2 * Math.cos(angle) - 1),
      spring + (rise * Math.sin(angle)) / Math.sin(Math.PI / 3),
    ];
  });
  return both([[half, foot], ...curve], x);
}

/** A half round dome from its rim up. */
export const cap = (foot: number, half: number, top: number): Profile =>
  Array.from({ length: 11 }, (_, i) => {
    const angle = ((i / 10) * Math.PI) / 2;
    return [
      foot + (top - foot) * Math.sin(angle),
      half * Math.max(0, Math.cos(angle)),
    ];
  });

/**
 * A dome that swells above its neck and draws out to a point, as on a tomb or
 * a church. `neck` is half the width at the foot, `half` at the widest.
 */
export function onion(
  foot: number,
  neck: number,
  half: number,
  top: number,
): Profile {
  const tall = top - foot;
  const points: Ring = [
    [neck, 0],
    [half * 0.94, 0.12],
    [half, 0.27],
    [half * 0.93, 0.45],
    [half * 0.72, 0.63],
    [half * 0.42, 0.78],
    [half * 0.15, 0.89],
    [half * 0.03, 1],
  ];
  return smooth(points, 4).map(([r, t]) => [foot + t * tall, Math.max(0, r)]);
}

/** A ball. */
export const ball = (middle: number, half: number): Profile =>
  Array.from({ length: 13 }, (_, i) => {
    const angle = (i / 12 - 0.5) * Math.PI;
    return [middle + half * Math.sin(angle), half * Math.cos(angle)];
  });

/** A round wall with straight sides. */
export const drum = (foot: number, half: number, top: number): Profile => [
  [foot, half],
  [top, half],
];

/** A row of things over a width, each with its middle. */
export const spread = (count: number, from: number, to: number): number[] =>
  Array.from(
    { length: count },
    (_, i) => from + ((to - from) * (count === 1 ? 0.5 : i)) / (count - 1 || 1),
  );
