import { type Balcony, balcony } from "../land/balcony";
import { mix, n } from "../svg";
import { drawLantern, type LanternKind, lanternDefs } from "./lantern";
import { type Evening, glowOf, light } from "./lights";
import { paint } from "./paint";
import { drawRabbit, RABBIT, rabbitDefs } from "./rabbit";
import { isFree } from "./room";
import type { Festive } from "./scene";
import {
  above,
  edges,
  oval,
  placeOn,
  plate,
  pomelo,
  pool,
  put,
  round,
  skyOf,
  standing,
  type Tone,
  tableDefs,
  toneOf,
} from "./tabletop";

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

/**
 * Mid-Autumn: a rabbit of paper, moon cakes and tea on our table. The full Moon
 * that everybody looks at is the real one in the sky, so there is no other.
 */
export const midautumn: Festive = {
  place: () => balcony,
  // Neither paper nor cakes are left out in the rain.
  isShown: ({ isFalling }) => !isFalling,
  draw: (scene) => [
    {
      defs:
        glowOf(scene.evening, "#ffcf86") +
        tableDefs(scene.evening, "#ffbd6e") +
        rabbitDefs(scene.evening) +
        lanternDefs(scene.evening, AMBER) +
        lanternDefs(scene.evening, ROSE),
    },
    above(scene.onNear(balcony, drawTable)),
  ],
};

function drawTable(evening: Evening, place: Balcony): string {
  const { metre } = place;
  const tone = toneOf(evening, place);
  const rabbit = placeOn(place, -0.47, 0.1);
  const fruit = placeOn(place, 0.42, -0.45);
  const pot = placeOn(place, 0.74, 0.05);
  const cakes = placeOn(place, 0.23, 0.52);
  const cup = placeOn(place, 0.6, 0.6);
  const [x, y] = rabbit;
  const reach = RABBIT * metre;
  return (
    edges(evening, place) +
    pool(evening, "bricks", [x, y - 0.4 * reach], [2 * reach, 1.1 * reach]) +
    pool(evening, "bricks", [x, y - 0.3 * reach], [1.1 * reach, 0.8 * reach]) +
    pool(evening, "top", [x, y], [2.3 * reach, 0.16 * reach], 1.2) +
    pool(evening, "rim", [x, y], [1.7 * reach, 0.3 * reach], 0.9) +
    drawLanterns(evening, place) +
    standing(evening, place, rabbit, 19) +
    standing(evening, place, fruit, 7) +
    put(place, ...fruit, pomelo(evening, tone)) +
    standing(evening, place, pot, 5) +
    put(place, ...pot, teapot(evening, tone)) +
    drawRabbit(evening, place, rabbit) +
    standing(evening, place, cakes, 9) +
    put(place, ...cakes, plate(evening, tone, 29) + mooncakes(evening, tone)) +
    standing(evening, place, cup, 2.4) +
    put(place, ...cup, teacup(evening, tone))
  );
}

/** Where lanterns may hang on the rod, and how close to each other. */
const HANGS = Array.from({ length: 31 }, (_, i) => 872 + 3 * i);
const APART = 66;

/** Two lanterns on a rod of bamboo, which two canes on the wall hold up. */
function drawLanterns(evening: Evening, { wall, metre }: Balcony): string {
  const { horizon, k, strength } = evening;
  const taken = skyOf(evening);
  const there = wall.metre;
  const small = SMALL * there;
  const rod = horizon - 88 * k;
  const canes = [832, 993];
  const middle = rod + (PAPER.cord + 0.5 * PAPER.tall) * small;
  const isOpen = canes.every((x) =>
    [0, 0.25, 0.5, 0.75, 1].every((t) =>
      isFree(taken, { x, y: rod + (wall.top - rod) * t }, 5),
    ),
  );
  // The ways of the Sun and the Moon come down there. Each hangs beside them.
  const half = (PAPER.wide / 2) * small;
  const free = HANGS.filter((x) =>
    [-0.25, 0.25].every((t) =>
      isFree(taken, { x, y: middle + t * PAPER.tall * small }, half, half),
    ),
  );
  const second = free.find((x) => x - free[0] >= APART);
  const hangs = second ? [free[0], second] : free.slice(0, 1);
  if (!isOpen || hangs.length === 0) return "";
  const cane = mix(paint(evening, "#c9a65c", rod), "#a8763c", 0.75 * strength);
  const joint = mix(cane, "#4a2f14", 0.5);
  const wide = 0.028 * there;
  const foot = wall.coping + 0.13 * there;
  const line = (d: string, color: string, width: number) =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${n(width)}" stroke-linecap="round"/>`;
  const upright = canes.map((x) => `M${x} ${n(rod - 5 * k)}V${n(foot)}`);
  const across = `M${canes[0] - 9} ${n(rod)}H${canes[1] + 7}`;
  const knots = canes.flatMap((x) =>
    [0.3, 0.62].map(
      (t) => `M${n(x - wide / 2)} ${n(rod + (foot - rod) * t)}h${n(wide)}`,
    ),
  );
  // Two iron rings in the wall hold each cane.
  const rings = canes.map(
    (x) =>
      `M${n(x - 0.8 * wide)} ${n(wall.coping + 0.03 * there)}h${n(1.6 * wide)}M${n(x - 0.8 * wide)} ${n(foot - 0.02 * there)}h${n(1.6 * wide)}`,
  );
  const lamps = hangs.map((x, i) => {
    const halo = light(
      evening,
      { x, y: middle },
      { wide: 0.1, glow: 52 * k, dim: 0.75 },
    );
    const kind = i ? ROSE : AMBER;
    return halo + drawLantern(evening, { x, y: rod }, small, kind, 0.02);
  });
  return (
    pool(evening, "bricks", [929, wall.top], [130, 0.26 * metre], 0.7) +
    line(upright.join(""), cane, wide) +
    line(knots.join(""), joint, 0.3 * wide) +
    line(rings.join(""), paint(evening, "#3a3a40", foot), 0.36 * wide) +
    lamps.join("") +
    line(across, cane, wide) +
    line(
      canes.map((x) => `M${x - 3} ${n(rod - 3)}l6 6m0 -6l-6 6`).join(""),
      joint,
      0.28 * wide,
    )
  );
}

/** How far a moon cake reaches from its middle, and how high it is, in cm. */
const CAKE = { half: 5.3, tall: 4.1 };

/** Its edge has twelve bows from the wooden mould. */
const scallop = Array.from({ length: 72 }, (_, i) => {
  const angle = (i / 72) * 2 * Math.PI;
  const r = CAKE.half * (1 + 0.045 * Math.cos(12 * angle));
  return `${n(r * Math.cos(angle))} ${n(r * Math.sin(angle))}`;
}).join("L");

/** Five on a plate: three in a heap, one that shows its pattern, one cut open. */
function mooncakes(evening: Evening, tone: Tone): string {
  const { half, tall } = CAKE;
  const [crust, dark, pale] = [
    tone("#dd8f38", 0.12),
    tone("#94501f", 0.12),
    tone("#f6c274", 0.12),
  ];
  const lying = (x: number, y: number) => {
    const side = `M${n(x - half)} ${n(y - tall + 0.7)}V${n(y - 0.8)}Q${n(x)} ${n(y + 0.8)} ${n(x + half)} ${n(y - 0.8)}V${n(y - tall + 0.7)}Z`;
    const flutes = [-0.86, -0.6, -0.22, 0.22, 0.6, 0.86].map(
      (t) =>
        `M${n(x + t * half)} ${n(y - tall + 1.2)}V${n(y - 0.5 + 0.5 * (1 - t * t))}`,
    );
    return (
      round(evening, side, crust) +
      `<path d="${flutes.join("")}" stroke="${dark}" stroke-width=".42" stroke-opacity=".75"/>` +
      `<ellipse cx="${n(x)}" cy="${n(y - tall + 0.7)}" rx="${half}" ry="1" fill="${pale}"/>`
    );
  };
  // Pressed into the top of each: a flower in a ring.
  const petals = Array.from(
    { length: 6 },
    (_, i) =>
      `<ellipse cy="-1.75" rx=".85" ry="1.35" transform="rotate(${i * 60})"/>`,
  );
  const leaning =
    `<g transform="translate(-7.4 -6.2)rotate(-8)scale(.97 1)">` +
    `<path transform="translate(.9 -.5)" d="M${scallop}Z" fill="${dark}"/>` +
    round(evening, `M${scallop}Z`, crust) +
    `<circle r="3.75" fill="none" stroke="${pale}" stroke-width=".5"/>` +
    `<g fill="${pale}" stroke="${dark}" stroke-width=".3">${petals.join("")}</g><circle r=".8" fill="${dark}"/></g>`;
  // We look at the cut: a thin crust, dark paste, and the yolk of a salted egg.
  const cut =
    `<g transform="translate(6.6 -1.3)">` +
    `<ellipse cy="-4.3" rx="5.2" ry="1.3" fill="${pale}"/>` +
    `<path d="M-5.2 -4.3H5.2V-.9Q5.2 0 4.3 0H-4.3Q-5.2 0 -5.2 -.9Z" fill="${crust}"/>` +
    `<path d="M-4.5 -3.8H4.5V-1Q4.5 -.55 4 -.55H-4Q-4.5 -.55 -4.5 -1Z" fill="${tone("#6b3014", 0.1)}"/>` +
    `<circle cy="-2.2" r="1.6" fill="${tone("#ff9d1c", 0)}"/><circle cx="-.4" cy="-2.6" r=".7" fill="${tone("#ffd25e", 0)}"/></g>`;
  return (
    lying(-3.6, -2.2) + lying(5.8, -2.4) + lying(1.2, -5.8) + leaning + cut
  );
}

const POT =
  "M-6.4 -5.2C-6.4 -8.6 -3.6 -10 0 -10C3.6 -10 6.4 -8.6 6.4 -5.2C6.4 -2 4 0 2.8 0H-2.8C-4 0 -6.4 -2 -6.4 -5.2Z";

/** A pot of white china with blue flowers. */
function teapot(evening: Evening, tone: Tone): string {
  const [white, blue] = [tone("#f3f4ef"), tone("#3566ac")];
  const flower = (x: number, y: number, r: number) =>
    [0, 72, 144, 216, 288]
      .map((turn) => {
        const angle = (turn * Math.PI) / 180;
        return `<circle cx="${n(x + r * Math.sin(angle))}" cy="${n(y - r * Math.cos(angle))}" r="${n(0.62 * r)}"/>`;
      })
      .join("");
  return (
    `<path d="M5.2 -8.2C10.6 -10.4 11.4 -3 5.4 -2.6" fill="none" stroke="${white}" stroke-width="1.3"/>` +
    round(
      evening,
      "M-5.4 -3.4C-8.6 -4 -8.2 -8 -10.8 -9.4L-9.6 -10.5C-7 -9.8 -7 -7.4 -5 -7.4Z",
      white,
    ) +
    round(evening, POT, white) +
    `<g fill="${blue}">${flower(-1.6, -5.2, 1.15)}${flower(2.6, -3.8, 0.8)}</g><path d="M-5.6 -2.6Q0 .6 5.6 -2.6" fill="none" stroke="${blue}" stroke-width=".5"/>` +
    round(evening, "M-3.6 -9.5Q-3.2 -11.7 0 -11.7Q3.2 -11.7 3.6 -9.5Z", white) +
    `<path d="M-3.8 -9.5Q0 -8.7 3.8 -9.5" fill="none" stroke="${blue}" stroke-width=".55"/><circle cy="-12.4" r="1" fill="${blue}"/>`
  );
}

function teacup(evening: Evening, tone: Tone): string {
  return (
    round(
      evening,
      "M-3.4 -4.2C-3.4 -1.4 -2.2 0 -1.5 0H1.5C2.2 0 3.4 -1.4 3.4 -4.2Z",
      tone("#f3f4ef"),
    ) +
    `<path d="${oval(0, -4.2, 3.4, 0.8)}" fill="${tone("#b06a24")}" stroke="${tone("#3566ac")}" stroke-width=".4"/>`
  );
}
