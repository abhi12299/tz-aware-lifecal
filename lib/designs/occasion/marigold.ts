import { onSide, type Parapet, type Spot } from "../land/parapet";
import { mix, n } from "../svg";
import type { Evening } from "./lights";
import { lightOn, paint } from "./paint";

/** How big things are, in metres. */
const METRES = {
  /** The head of a flower. */
  flower: 0.05,
  /** How deep a bow of a garland hangs, and its nails below the top. */
  deep: 0.075,
  nail: 0.045,
};
/** Bows of a garland, and flowers in each. */
const BOWS = 7;
const EACH = 10;
/** How far off its last nail is, in metres, so that its end can be seen. */
const LAST = 1.64;

/** Two kinds of marigolds, each drawn once and 100 across. */
export function flowerShapes(evening: Evening): string {
  const { uid, horizon, strength } = evening;
  const lit = Math.max(0.45, lightOn(evening, -1));
  const flower = (id: string, colors: [string, string, string]) => {
    const [low, middle, high] = colors.map((color, i) =>
      mix(
        paint(evening, color, horizon, { lit, open: 1.28 }),
        mix(color, "#a8380c", 0.3 - 0.1 * i),
        0.92 * strength,
      ),
    );
    const ring = (count: number, out: number, size: number, turn: number) =>
      Array.from({ length: count }, (_, i) => {
        const a = ((i + turn) / count) * 2 * Math.PI;
        return `<circle cx="${n(out * Math.cos(a))}" cy="${n(out * Math.sin(a))}" r="${size}"/>`;
      }).join("");
    return `<g id="${uid}${id}"><g fill="${low}"><circle r="40"/>${ring(9, 38, 12, 0)}</g><g fill="${middle}"><circle r="27"/>${ring(8, 25, 9, 0.5)}</g><g fill="${high}">${ring(5, 9, 8, 0.2)}</g></g>`;
  };
  return (
    flower("gold", ["#e8860a", "#fba51a", "#ffc93f"]) +
    flower("orange", ["#cf4a0c", "#f0701a", "#ff9a3e"])
  );
}

/** One flower. On top of the wall we see it from the side, a little flatter. */
export function flower(
  { uid }: Evening,
  { x, y, metre }: Spot,
  isGold: boolean,
  tall = 1,
): string {
  const s = (METRES.flower * metre) / 100;
  return `<use href="#${uid}${isGold ? "gold" : "orange"}" transform="translate(${n(x)} ${n(y)}) scale(${n(s)}${tall === 1 ? "" : ` ${n(tall * s)}`})"/>`;
}

/**
 * Marigolds on a thread, in bows from nails below the edge of the wall. Beside a
 * long line of words the bows are flatter.
 */
export function garland(evening: Evening, wall: Parapet): string {
  const { deep, nail } = METRES;
  const { far, low, words } = wall;
  const wide = (far - LAST) / BOWS;
  const half = METRES.flower * 0.56;
  /** How far below a nail there is room, in metres. */
  const roomAt = (away: number) => {
    const { x, y, metre } = onSide(wall, away, nail);
    const isBeside = words && x < words.right + 26;
    return ((isBeside ? words.top - 12 : low) - y) / metre - half;
  };
  /** Two more flowers hang down from each nail. */
  const drop = (away: number, room: number) =>
    [0.08, 0.04, 0]
      .filter((down) => down <= room)
      .map((down) => flower(evening, onSide(wall, away, nail + down), true))
      .join("");
  return Array.from({ length: BOWS }, (_, bow) => {
    const start = far - bow * wide;
    const end = start - wide;
    // The whole bow has the room of its lowest flower. Without any it is left out.
    const room = Math.min(roomAt(start), roomAt(end));
    if (room < 0) return "";
    const flowers = Array.from({ length: EACH - 1 }, (_, i) => {
      const t = (i + 1) / EACH;
      const down = nail + Math.min(deep, room) * 4 * t * (1 - t);
      const isGold = (Math.floor((i + 1) / 3) + bow) % 2 === 1;
      return flower(evening, onSide(wall, start - t * wide, down), isGold);
    });
    return drop(start, room) + flowers.join("") + drop(end, room);
  }).join("");
}
