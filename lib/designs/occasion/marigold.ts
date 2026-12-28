import { onSide, type Parapet, type Spot } from "../land/parapet";
import { clamp, mix, n } from "../svg";
import type { Evening } from "./lights";
import { lightOn, paint } from "./paint";
import { FAINT, LEFT, shaded } from "./shade";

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

/** The outline of a disc with round petals around it, as one line. */
function petals(
  count: number,
  [base, out, size]: [base: number, out: number, size: number],
  first = 0,
) {
  const half = Math.acos((base ** 2 + out ** 2 - size ** 2) / (2 * base * out));
  const at = (turn: number) =>
    `${n(base * Math.cos(turn))} ${n(base * Math.sin(turn))}`;
  const line = Array.from({ length: count }, (_, i) => {
    const turn = ((i + first) / count) * 2 * Math.PI;
    const start = at(turn - half);
    return `${i ? `A${base} ${base} 0 0 1 ${start}` : `M${start}`}A${size} ${size} 0 0 1 ${at(turn + half)}`;
  });
  return `${line.join("")}Z`;
}

/** The parts of a flower, from its outer petals to the middle, 100 across. */
const PARTS = [
  petals(9, [40, 38, 12]),
  petals(8, [27, 25, 9], 0.5),
  Array.from({ length: 5 }, (_, i) => {
    const turn = ((i + 0.2) / 5) * 2 * Math.PI;
    const [x, y] = [9 * Math.cos(turn), 9 * Math.sin(turn)];
    return `M${n(x + 8)} ${n(y)}A8 8 0 1 1 ${n(x - 8)} ${n(y)}A8 8 0 1 1 ${n(x + 8)} ${n(y)}Z`;
  }).join(""),
];
const COLORS = {
  gold: ["#e8860a", "#fba51a", "#ffc93f"],
  orange: ["#cf4a0c", "#f0701a", "#ff9a3e"],
};
/** Narrower than this, a flower is one shape: its inner petals are too thin. */
const SMALL = 17;
/** Flowers lower down have more of the shade on them, in so many steps. */
const STEPS = 3;

/** Heights where the garland begins and ends, as units below the horizon. */
const DEPTH: readonly [from: number, to: number] = [35, 180];

const stepOf = ({ horizon, k }: Evening, y: number) => {
  const [from, to] = DEPTH;
  const share = ((y - horizon) / k - from) / (to - from);
  return Math.floor(clamp(share, 0, 0.999) * STEPS);
};

/**
 * Where a flower is: in a garland or loose on the wall, both above the shade that
 * the words stand on, or else below that shade.
 */
type Place = "garland" | "loose" | "below";

/**
 * Two kinds of marigolds, 100 across, each drawn once. Those above the shade have
 * a part of it in their colours, so there is one for every step and for the loose
 * ones. The far ones are only an outline with rings of colour in it, because
 * there are many of them.
 */
export function flowerShapes(evening: Evening, isAbove = false): string {
  const { uid, horizon, strength, k } = evening;
  const lit = Math.max(0.45, lightOn(evening, -1));
  const [from, to] = DEPTH;
  const outline = isAbove ? `<path id="${uid}petals" d="${PARTS[0]}"/>` : "";
  const shapes = Object.entries(COLORS)
    .flatMap(([kind, colors]) => {
      const seen = colors.map((color, i) =>
        mix(
          paint(evening, color, horizon, { lit, open: 1.28 }),
          mix(color, "#a8380c", 0.3 - 0.1 * i),
          0.92 * strength,
        ),
      );
      const colorsAt = (y: number, left: number) =>
        seen.map((color) => shaded(evening, color, y, left));
      const shape = (name: string | number, parts: string[]) =>
        `<g id="${uid}${kind}${name}">${PARTS.map((d, i) => `<path d="${d}" fill="${parts[i]}"/>`).join("")}</g>`;
      const rings = (step: number, [low, middle, high]: string[]) =>
        `<radialGradient id="${uid}${kind}far${step}"><stop offset=".26" stop-color="${high}"/><stop offset=".34" stop-color="${middle}"/><stop offset=".58" stop-color="${middle}"/><stop offset=".65" stop-color="${low}"/></radialGradient>`;
      if (!isAbove) return [shape("below", seen)];
      const steps = Array.from({ length: STEPS }, (_, step) => {
        const share = (step + 0.5) / STEPS;
        const parts = colorsAt(
          horizon + (from + share * (to - from)) * k,
          FAINT,
        );
        return shape(step, parts) + rings(step, parts);
      });
      return [shape("loose", colorsAt(horizon + 45 * k, LEFT)), ...steps];
    })
    .join("");
  return outline + shapes;
}

/** One flower. On top of the wall we see it from the side, a little flatter. */
export function flower(
  evening: Evening,
  { x, y, metre }: Spot,
  isGold: boolean,
  place: Place = "below",
): string {
  const s = (METRES.flower * metre) / 100;
  const kind = isGold ? "gold" : "orange";
  const { uid } = evening;
  const isLoose = place === "loose";
  const name = place === "garland" ? stepOf(evening, y) : place;
  const look =
    place === "garland" && 100 * s < SMALL
      ? `href="#${uid}petals" fill="url(#${uid}${kind}far${name})"`
      : `href="#${uid}${kind}${name}"`;
  return `<use ${look} transform="translate(${n(x)} ${n(y)}) scale(${n(s)}${isLoose ? ` ${n(0.72 * s)}` : ""})"/>`;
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
      .map((down) =>
        flower(evening, onSide(wall, away, nail + down), true, "garland"),
      )
      .join("");
  // Each bow has the room of its lowest flower. Without any it is left out.
  const rooms = Array.from({ length: BOWS }, (_, bow) =>
    Math.min(roomAt(far - bow * wide), roomAt(far - (bow + 1) * wide)),
  );
  return rooms
    .map((room, bow) => {
      if (room < 0) return "";
      const start = far - bow * wide;
      const flowers = Array.from({ length: EACH - 1 }, (_, i) => {
        const t = (i + 1) / EACH;
        const down = nail + Math.min(deep, room) * 4 * t * (1 - t);
        const isGold = (Math.floor((i + 1) / 3) + bow) % 2 === 1;
        const at = onSide(wall, start - t * wide, down);
        return flower(evening, at, isGold, "garland");
      });
      // The next bow begins at the nail where this one ends.
      const isLast = !(rooms[bow + 1] >= 0);
      const end = isLast ? drop(start - wide, room) : "";
      // At a nail the bow with more room decides how far the flowers hang down.
      const first = drop(start, Math.max(room, rooms[bow - 1] ?? 0));
      return first + flowers.join("") + end;
    })
    .join("");
}
