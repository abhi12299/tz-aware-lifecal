import { mix } from "../svg";
import type { Evening } from "./lights";
import { lightOn, paint } from "./paint";

/** A matt thing in the light of the hour, and after dark in that of a tree. */
export function tone(
  evening: Evening,
  color: string,
  y: number,
  { lit = lightOn(evening, 0), warm = 0.6 } = {},
): string {
  const plain = paint(evening, color, y, { lit, open: 1.12 });
  return mix(plain, mix(color, "#c06a2c", 0.22), warm * evening.strength);
}
