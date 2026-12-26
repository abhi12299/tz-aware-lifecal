import { n } from "./svg";

/** The dark plains you can pick out by eye, on a face of radius 1. */
const MARIA: [number, number, number, number][] = [
  [-0.28, -0.44, 0.3, 0.25],
  [0.2, -0.4, 0.17, 0.16],
  [0.38, -0.12, 0.2, 0.17],
  [0.72, -0.28, 0.1, 0.13],
  [0.62, 0.08, 0.12, 0.17],
  [0.42, 0.18, 0.1, 0.12],
  [-0.58, -0.04, 0.25, 0.42],
  [-0.24, 0.3, 0.18, 0.14],
  [-0.56, 0.42, 0.12, 0.11],
  [0.0, -0.8, 0.36, 0.05],
];

/** Outline of the lit part. The edge of the shadow is half an ellipse. */
export function litShape(phase: number, r: number): string {
  const bulge = Math.cos(phase * 2 * Math.PI) * r;
  const waxing = phase < 0.5;
  const limb = waxing ? 1 : 0;
  const shadow = bulge > 0 === waxing ? 0 : 1;
  return `M0 ${-r}A${r} ${r} 0 0 ${limb} 0 ${r}A${n(Math.abs(bulge))} ${r} 0 0 ${shadow} 0 ${-r}Z`;
}

export function maria(r: number): string {
  return MARIA.map(
    ([x, y, rx, ry]) =>
      `<ellipse cx="${n(x * r)}" cy="${n(y * r)}" rx="${n(rx * r)}" ry="${n(ry * r)}"/>`,
  ).join("");
}
