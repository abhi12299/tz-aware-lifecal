import type { Balcony } from "../land/balcony";
import { mix, n } from "../svg";
import { drawLantern, type LanternKind } from "./lantern";
import { type Evening, light } from "./lights";
import { paint } from "./paint";
import { isFree, type Point } from "./room";
import { pool, skyOf } from "./tabletop";

/** Our lanterns are smaller than others, and so are their caps and cords. */
const SMALL = 0.62;
/** Pleated paper over a round frame. Not red: that is for Lunar New Year. */
const PAPER = {
  wide: 0.27 / SMALL,
  tall: 0.25 / SMALL,
  full: 0.34,
  cord: 0.05 / SMALL,
  tassel: 0.09 / SMALL,
};
const AMBER: LanternKind = {
  ...PAPER,
  id: "amber",
  skin: "#f4ac2e",
  heart: "#fff0b0",
  glow: "#ffbe48",
  edge: "#e88a24",
  trim: "#2f8f80",
  thread: "#2f8f80",
};
const ROSE: LanternKind = {
  ...PAPER,
  id: "rose",
  skin: "#ee7f9a",
  heart: "#fff0cc",
  glow: "#ff9d9c",
  edge: "#dd5f82",
  trim: "#e8b23e",
  thread: "#e8b23e",
};
/** A carp of paper, as children in Vietnam carry them that evening. */
const CARP: LanternKind = {
  ...PAPER,
  id: "carp",
  skin: "#ee6f3a",
  heart: "#fff0b8",
  glow: "#ff9a4c",
  edge: "#e0552e",
  trim: "#f2b52e",
  thread: "#f2b52e",
};

/** The two lanterns that hang there. */
export const kindsAt = (timezone: string): LanternKind[] => [
  AMBER,
  /^Asia\/(Ho_Chi_Minh|Saigon)$/.test(timezone) ? CARP : ROSE,
];

/** Where they may hang on the rod, and how close to each other. */
const HANGS = Array.from({ length: 28 }, (_, i) => 872 + 3 * i);
const APART = 70;

/** Two lanterns on a rod of bamboo, which two canes on the wall hold up. */
export function drawRack(
  evening: Evening,
  { wall, metre, rod, canes }: Balcony,
  kinds: LanternKind[],
): string {
  if (rod === null) return "";
  const { k, strength } = evening;
  if (isBeforeDisc(evening, canes[0] - 12, rod - 7 * k)) return "";
  // At best they leave free every star, and the way of the Sun or Moon as well.
  const all = { ...evening.taken, discs: [] };
  const figures = { ...skyOf(evening), discs: [] };
  const there = wall.metre;
  const small = SMALL * there;
  const middle = rod + (PAPER.cord + 0.5 * PAPER.tall) * small;
  const half = (PAPER.wide / 2) * small;
  const hangs = placeTwo((x, isStrict) =>
    [-0.25, 0.25].every((t) =>
      isFree(
        isStrict ? all : figures,
        { x, y: middle + t * PAPER.tall * small },
        half,
      ),
    ),
  );
  if (hangs.length === 0) return "";

  const cane = mix(paint(evening, "#c9a65c", rod), "#a8763c", 0.75 * strength);
  const joint = mix(cane, "#4a2f14", 0.5);
  const wide = 0.028 * there;
  const foot = wall.coping + 0.13 * there;
  const line = (d: string, color: string, width: number) =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${n(width)}" stroke-linecap="round"/>`;
  const short = (x: number, y: number, long: number) =>
    `M${n(x - long / 2)} ${n(y)}h${n(long)}`;
  const upright = canes.map((x) => `M${x} ${n(rod - 5 * k)}V${n(foot)}`);
  const knots = canes.flatMap((x) =>
    [0.3, 0.62].map((t) => short(x, rod + (foot - rod) * t, wide)),
  );
  // Two iron rings in the wall hold each cane.
  const rings = canes.flatMap((x) =>
    [wall.coping + 0.03 * there, foot - 0.02 * there].map((y) =>
      short(x, y, 1.6 * wide),
    ),
  );
  const ties = canes.map((x) => `M${x - 3} ${n(rod - 3)}l6 6m0 -6l-6 6`);
  const lamps = hangs.map((x, i) => {
    const kind = kinds[i];
    const halo = light(
      evening,
      { x, y: middle },
      { wide: 0.1, glow: 52 * k, dim: 0.75 },
    );
    const at = { x, y: rod };
    return (
      halo +
      (kind === CARP
        ? drawCarp(evening, at, there)
        : drawLantern(evening, at, small, kind, 0.02))
    );
  });
  return (
    pool(evening, "bricks", [929, wall.top], [130, 0.26 * metre], 0.7) +
    line(upright.join(""), cane, wide) +
    line(knots.join(""), joint, 0.3 * wide) +
    line(rings.join(""), paint(evening, "#3a3a40", foot), 0.36 * wide) +
    lamps.join("") +
    line(`M${canes[0] - 9} ${n(rod)}H${canes[1] + 7}`, cane, wide) +
    line(ties.join(""), joint, 0.28 * wide)
  );
}

/**
 * Whether anything that reaches up to there, from one place to the edge of the
 * picture, would hide a name or a part of a disc that the land leaves free.
 */
function isBeforeDisc(
  { spots, taken }: Evening,
  from: number,
  top: number,
): boolean {
  const { boxes, discs, skyline } = taken;
  // The land knows nothing of mirrors.
  const { isFlipped } = spots.near ?? {};
  const columns = Array.from(
    { length: Math.ceil((1000 - from) / 4) },
    (_, i) => {
      const x = from + 4 * i;
      return { x, land: skyline(isFlipped ? 1000 - x : x) };
    },
  );
  return (
    boxes.some(([, , right, bottom]) => right > from && bottom > top - 4) ||
    discs.some((disc) =>
      columns.some(({ x, land }) => {
        // No number beside the disc, so nothing below is true there.
        const half = Math.sqrt((disc.radius + 5) ** 2 - (x - disc.x) ** 2);
        return top < land && disc.y + half > top && disc.y - half < land;
      }),
    )
  );
}

/** Two places for lanterns, or one if there is no more room. */
function placeTwo(isOpen: (x: number, isStrict: boolean) => boolean) {
  const [strict, plain] = [true, false].map((isStrict) => {
    const free = HANGS.filter((x) => isOpen(x, isStrict));
    const second = free.find((x) => x - free[0] >= APART);
    return second ? [free[0], second] : free.slice(0, 1);
  });
  return strict.length >= plain.length ? strict : plain;
}

const FISH =
  "M-48 1C-42 -15 -18 -24 6 -18C20 -14 28 -8 35 -4V5C27 10 18 16 4 18C-20 22 -42 15 -48 1Z";
const TAIL = "M33 -4C40 -14 48 -20 55 -19C49 -8 49 8 56 18C48 18 40 13 33 5Z";
const FINS = "M-14 -21C-6 -33 12 -32 18 -15ZM-16 19C-14 30 -4 32 2 27L4 18Z";
/** Its scales, the edge of its head, and the rays of its tail. */
const SCALES = [
  [-12, -8],
  [-12, 6],
  [0, -13],
  [0, -1],
  [0, 11],
  [12, -8],
  [12, 5],
  [23, -2],
]
  .map(([x, y]) => `M${x} ${y - 6}q8 6 0 12`)
  .join("");
const RAYS = "M-26 -18Q-16 0 -26 18M38 -4L50 -13M39 0H49M38 5L50 12";

/** A carp, 30 cm long, on two cords. It is lit from inside as the others. */
function drawCarp(evening: Evening, { x, y }: Point, metre: number): string {
  const { uid, strength } = evening;
  const size = (0.3 * metre) / 106;
  const { edge, skin, trim } = CARP;
  const wire = mix(mix(skin, "#3a0509", 0.5), edge, 0.55 * strength);
  const paper = (d: string) =>
    `<path d="${d}" fill="url(#${uid}carpside)"/>${strength > 0 ? `<path d="${d}" fill="url(#${uid}carplit)" fill-opacity="${n(strength)}"/>` : ""}`;
  const gold = mix(paint(evening, trim, y), trim, 0.9 * strength);
  const middle = 0.05 * metre + 0.5 * PAPER.tall * SMALL * metre;
  return (
    `<g transform="translate(${n(x)} ${n(y + middle)})scale(${size.toFixed(3)})">` +
    `<path d="M-16 -18V${n(-middle / size)}M18 -14V${n(-middle / size)}" stroke="${paint(evening, "#6b2a1c", y)}" stroke-width="1.8"/>` +
    `<path d="${FINS}${TAIL}" fill="${gold}" stroke="${wire}" stroke-width="1.6"/>` +
    paper(FISH) +
    `<path d="${FISH}" fill="none" stroke="${wire}" stroke-width="1.6"/>` +
    `<path d="${SCALES}${RAYS}" fill="none" stroke="${wire}" stroke-width="1.5" stroke-opacity=".7"/>` +
    `<circle cx="-35" cy="-4" r="2.6" fill="#3a1a1a"/></g>`
  );
}
