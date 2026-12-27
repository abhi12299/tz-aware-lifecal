import { n } from "./svg";

/** Outline of the lit part. The edge of the shadow is half an ellipse. */
export function litShape(phase: number, r: number): string {
  const bulge = Math.cos(phase * 2 * Math.PI) * r;
  const waxing = phase < 0.5;
  const limb = waxing ? 1 : 0;
  const shadow = bulge > 0 === waxing ? 0 : 1;
  return `M0 ${-r}A${r} ${r} 0 0 ${limb} 0 ${r}A${n(Math.abs(bulge))} ${r} 0 0 ${shadow} 0 ${-r}Z`;
}
