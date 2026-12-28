import { NEAR_SHADE } from "../land/near";
import { ease } from "../noise";
import { mix } from "../svg";
import type { Evening } from "./lights";
import { lightOn, paint } from "./paint";

/** What the light of the silk lanterns looks like on something pale. */
export const WARM = "#ffb873";

/** How much of that light is left low down, where the words have their shade. */
export function litAt({ horizon, strength }: Evening, y: number): number {
  const [from, to] = NEAR_SHADE;
  const height = horizon / 0.665;
  return strength * (1 - ease(from * height, to * height, y));
}

/** A matt thing here. After dark the lanterns, which are to its left, light it. */
export function toneOf(evening: Evening) {
  return (color: string, y: number, way = 0, by = 1) => {
    const day = paint(evening, color, y, { lit: lightOn(evening, way) * by });
    const glow = way < 0 ? 0.74 : way > 0 ? 0.3 : 0.52;
    return mix(day, mix(color, WARM, 0.3), litAt(evening, y) * glow * by);
  };
}
