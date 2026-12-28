import { onTop, type Parapet } from "../land/parapet";
import { mix, n } from "../svg";
import type { Evening } from "./lights";
import { paint } from "./paint";
import { shaded } from "./shade";

/** Coloured powder, from the outer ring to the middle, as shares of its size. */
const RINGS: [size: number, petals: number, deep: number, color: string][] = [
  [1, 14, 0.13, "#e0267a"],
  [0.84, 14, 0.05, "#fff4e2"],
  [0.77, 14, 0.12, "#ffc21f"],
  [0.6, 10, 0.1, "#12a59b"],
  [0.46, 10, 0.05, "#fff4e2"],
  [0.4, 8, 0.16, "#f2601c"],
];

/**
 * A pattern of coloured powder on the top of the wall, as a flower with rings of
 * petals. The wall is narrow, so it is longer than wide. We see it very flat.
 */
export function rangoli(
  evening: Evening,
  wall: Parapet,
  away: number,
  long: number,
): string {
  const { horizon, strength } = evening;
  const wide = 0.52;
  const ring = ([size, petals, deep, color]: (typeof RINGS)[number]) => {
    const count = petals * 6;
    const points = Array.from({ length: count }, (_, i) => {
      const turn = (i / count) * 2 * Math.PI;
      const out = size * (1 - deep * (0.5 - 0.5 * Math.cos(petals * turn)));
      const { x, y } = onTop(
        wall,
        away - long * out * Math.sin(turn),
        0.5 - wide * out * Math.cos(turn),
      );
      return `${n(x)} ${n(y)}`;
    });
    const powder = mix(
      paint(evening, color, horizon, { lit: 0.6, open: 1.35 }),
      mix(color, "#a5481a", 0.34),
      0.9 * strength,
    );
    const { y } = onTop(wall, away);
    return `<path d="M${points.join("L")}Z" fill="${shaded(evening, powder, y)}"/>`;
  };
  return RINGS.map(ring).join("");
}
