import { type Balcony, balconyFor } from "../land/balcony";
import { hash } from "../land/canvas";
import { mix, n } from "../svg";
import { type Evening, glowOf, light } from "./lights";
import { isFree } from "./room";
import type { Festive } from "./scene";
import {
  above,
  drawTop,
  edges,
  oval,
  placeOn,
  plate,
  pool,
  put,
  round,
  skyOf,
  standing,
  type Tone,
  tableDefs,
  toneOf,
} from "./tabletop";

/** What the coals give to all around them. */
const EMBER = "#ff8a3c";

/** The stove with the food on it, and the fruit. */
const balcony = balconyFor([
  {
    things: [
      [-0.4, 0.02, 0.33],
      [0.22, 0.43, 0.24],
    ],
  },
]);

/**
 * Mid-Autumn in Taiwan: families grill outdoors under the full Moon. A stove of
 * clay with coals in it stands on our table, and there is a lot on its grate.
 */
export const barbecue: Festive = {
  place: () => balcony,
  // Rain is what everybody fears that day: then nobody grills.
  isShown: ({ isFalling }) => !isFalling,
  draw: (scene) => [
    {
      defs:
        glowOf(scene.evening, EMBER) +
        tableDefs(scene.evening, "#ff9a4e") +
        coalDefs(scene.evening),
    },
    above(scene.onNear(balcony, drawTable)),
  ],
};

/** The stove in centimetres: its rim, its foot, and how high the grate is. */
const STOVE = { rim: 19, foot: 12, tall: 21, grate: 22.6 };

function drawTable(evening: Evening, place: Balcony): string {
  const { metre } = place;
  const tone = toneOf(evening, place);
  const stove = placeOn(place, -0.42, 0.16);
  const fruit = placeOn(place, 0.72, -0.3);
  const dish = placeOn(place, 0.44, 0.5);
  const [x, y] = stove;
  const top = y - (STOVE.grate / 100) * metre;
  const cm = metre / 100;
  return (
    edges(evening, place) +
    drawTop(evening, place) +
    pool(evening, "bricks", [x, top], [82 * cm, 40 * cm]) +
    pool(evening, "bricks", [x, top], [46 * cm, 26 * cm]) +
    pool(evening, "top", [x, y], [90 * cm, 7 * cm], 1.1) +
    pool(evening, "rim", [x, y], [62 * cm, 12 * cm], 0.9) +
    smoke(evening, [x, top - 6 * cm], cm) +
    standing(evening, place, fruit, 7) +
    put(place, ...fruit, hatted(evening, tone)) +
    standing(evening, place, stove, 17) +
    light(
      evening,
      { x, y: top },
      { color: EMBER, wide: 0.1, glow: 40 * cm, dim: 0.95 },
    ) +
    put(place, ...stove, bricks(evening, tone) + drawStove(evening, tone)) +
    standing(evening, place, dish, 9) +
    put(place, ...dish, plate(evening, tone, 30) + raw(evening, tone))
  );
}

/** Coals glow by day as well, only less. */
function coalDefs({ uid, strength }: Evening): string {
  const stop = (at: number, color: string, share = 1) =>
    `<stop offset="${at}" stop-color="${color}" stop-opacity="${n(share)}"/>`;
  const hot = 0.55 + 0.45 * strength;
  return (
    `<radialGradient id="${uid}coal">${stop(0, "#ffd36a", hot)}${stop(0.45, "#ff7a26", hot)}${stop(1, "#c22a10", hot)}</radialGradient>` +
    `<linearGradient id="${uid}under" x2="0" y2="1">${stop(0.35, "#ff7a26", 0)}${stop(1, "#ff8a30", 0.75 * strength)}</linearGradient>`
  );
}

/** Two bricks keep the heat from the table. */
function bricks(evening: Evening, tone: Tone): string {
  return [-8.2, 8.2]
    .map((x) =>
      round(
        evening,
        `M${x - 7.6} -3H${x + 7.6}V.6H${x - 7.6}Z`,
        tone("#a8543c"),
      ),
    )
    .join("");
}

/** The stove, the coals in it, and on its grate what is for dinner. */
function drawStove(evening: Evening, tone: Tone): string {
  const { uid, seed, strength } = evening;
  const { rim, foot, tall, grate } = STOVE;
  const clay = tone("#c4683e");
  const dark = tone("#7a3820");
  const bowl = `M${-rim} ${-tall}C${-rim} -11 ${-foot - 2} -9 ${-foot} -3H${foot}C${foot + 2} -9 ${rim} -11 ${rim} ${-tall}Z`;
  const door = "M-7.6 -5V-8.6Q-7.6 -10 -6.2 -10H6.2Q7.6 -10 7.6 -8.6V-5Z";
  const coals = Array.from({ length: 13 }, (_, i) => {
    const [a, b] = [1, 2].map((j) => hash(i, j, seed + 910));
    const x = (((i + 0.5) / 13) * 2 - 1) * (rim - 3);
    const size = 1.6 + 0.8 * a;
    return `<ellipse cx="${n(x)}" cy="${n(-tall - 0.1 - 0.9 * b)}" rx="${n(size)}" ry="${n(0.7 * size)}" fill="${b > 0.35 ? `url(#${uid}coal)` : mix("#3a2320", "#c2401a", 0.6 * strength)}"/>`;
  });
  const wires = Array.from({ length: 17 }, (_, i) => {
    const x = ((i / 16) * 2 - 1) * (rim - 0.6);
    return `M${n(x)} ${n(-grate - 0.9)}L${n(x * 1.06)} ${n(-grate + 1)}`;
  });
  const iron = mix(tone("#6c6a6e"), "#4a2a22", 0.5 * strength);
  return (
    round(evening, bowl, clay) +
    // Through the door in its side we see more coals, behind three bars.
    `<path d="${door}" fill="${tone("#2c1410")}" stroke="${dark}" stroke-width="1.1"/>` +
    [-5.4, -2.6, 0.4, 3.2, 5.6]
      .map(
        (cx, i) =>
          `<ellipse cx="${cx}" cy="${-6.5 - (i % 2) * 0.7}" rx="1.9" ry="1.5" fill="url(#${uid}coal)"/>`,
      )
      .join("") +
    `<path d="M-3.8 -10V-5M0 -10V-5M3.8 -10V-5" stroke="${tone("#3a2a28")}" stroke-width=".8"/>` +
    `<path d="M${-rim + 1.4} -14.6Q0 -12.6 ${rim - 1.4} -14.6" fill="none" stroke="${tone("#4c4648")}" stroke-width=".9"/>` +
    `<ellipse cy="${-tall}" rx="${rim}" ry="2.2" fill="${tone("#2a1614")}" stroke="${dark}" stroke-width=".8"/>` +
    coals.join("") +
    `<path d="${wires.join("")}M${-rim - 2.4} ${-grate}H${rim + 2.4}" fill="none" stroke="${iron}" stroke-width=".5"/>` +
    dinner(evening, tone) +
    `<path d="M${-rim - 2.4} ${-grate + 0.9}H${rim + 2.4}M${-rim - 0.4} ${-grate + 0.9}V${-tall}M${rim + 0.4} ${-grate + 0.9}V${-tall}" fill="none" stroke="${iron}" stroke-width=".9" stroke-linecap="round"/>`
  );
}

/** Food is lit from below, where the coals are. */
function dinner(evening: Evening, tone: Tone): string {
  const { grate } = STOVE;
  const lay = (x: number, y: number, turn: number, drawing: string) =>
    `<g transform="translate(${x} ${n(-grate - y)})rotate(${turn})">${drawing}</g>`;
  return (
    lay(-8.4, 6.6, -7, corn(evening, tone)) +
    lay(9.2, 6.2, 8, pepper(evening, tone)) +
    lay(9.6, 2.2, -3, sausage(evening, tone)) +
    lay(-7.4, 2, 5, sausage(evening, tone)) +
    lay(-3.4, 3.6, -13, skewer(evening, tone, 0)) +
    lay(4.6, 0.9, -9, skewer(evening, tone, 1))
  );
}

const lit = ({ uid }: Evening, d: string) =>
  `<path d="${d}" fill="url(#${uid}under)"/>`;

/** A cob, 18 cm long, with rows of grains and dark marks of the grate. */
function corn(evening: Evening, tone: Tone): string {
  const cob =
    "M-9 0C-9 -2.3 -7 -2.7 -4 -2.7H4.6C7.4 -2.7 9.4 -1.6 9.4 0C9.4 1.6 7.4 2.7 4.6 2.7H-4C-7 2.7 -9 2.3 -9 0Z";
  const rows = [-1.8, -0.6, 0.6, 1.8].map((y) => `M-8 ${y}H8.2`).join("");
  return (
    `<path d="M-15 0H-8.6" stroke="${tone("#d8b27a")}" stroke-width=".9" stroke-linecap="round"/>` +
    round(evening, cob, tone("#d9951a", 0.08)) +
    `<path d="${rows}" stroke="${tone("#ffd84a", 0.04)}" stroke-width="1" stroke-dasharray=".95 .3"/>` +
    `<path d="M-5 -2.4L-4 2.4M-.4 -2.5L.6 2.5M4.4 -2.5L5.4 2.4" stroke="#5a2a10" stroke-width=".9" stroke-opacity=".5"/>` +
    lit(evening, cob)
  );
}

function sausage(evening: Evening, tone: Tone): string {
  const skin =
    "M-6 -1.7H6C8.6 -1.7 8.6 1.7 6 1.7H-6C-8.6 1.7 -8.6 -1.7 -6 -1.7Z";
  return (
    round(evening, skin, tone("#b8432a", 0.1)) +
    `<path d="M-4.6 -1.3L-3 1M-1 -1.3L.6 1M2.6 -1.3L4.2 1" stroke="${tone("#f0a078", 0.1)}" stroke-width=".7" stroke-linecap="round"/><path d="M-5.6 -1H4" stroke="#fff" stroke-opacity=".35" stroke-width=".5" stroke-linecap="round"/>` +
    lit(evening, skin)
  );
}

function pepper(evening: Evening, tone: Tone): string {
  const skin =
    "M-6 0C-6.4 -3.2 -2.6 -3.4 -1 -2.6C2 -3.4 5 -2 8.6 .8C5 2.4 2 2.8 -1 2.4C-3 3 -5.6 2.6 -6 0Z";
  return (
    `<path d="M-6 -.2Q-8 -.4 -8.8 -2" fill="none" stroke="${tone("#3a6a2c")}" stroke-width="1.1" stroke-linecap="round"/>` +
    round(evening, skin, tone("#4fa23c", 0.12)) +
    `<path d="M-3.6 -1.7Q1 -2.4 4 -.6" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width=".6" stroke-linecap="round"/>` +
    lit(evening, skin)
  );
}

/** Meat, peppers and onion on a stick of bamboo that reaches over the rim. */
const PIECES = [
  ["#9c4a26", "#4fa23c", "#9c4a26", "#e23c2c", "#9c4a26"],
  ["#e23c2c", "#a65228", "#f2e2b4", "#a65228", "#4fa23c"],
];

function skewer(evening: Evening, tone: Tone, which: number): string {
  const pieces = PIECES[which].map((color, i) => {
    const x = i * 3.7 - 7.4;
    const isMeat = color === "#9c4a26" || color === "#a65228";
    const [w, h] = isMeat ? [1.85, 2] : [1.35, 2.2];
    const cube = `M${n(x - w + 0.6)} ${-h}H${n(x + w - 0.6)}Q${n(x + w)} ${-h} ${n(x + w)} ${-h + 0.6}V${h - 0.6}Q${n(x + w)} ${h} ${n(x + w - 0.6)} ${h}H${n(x - w + 0.6)}Q${n(x - w)} ${h} ${n(x - w)} ${h - 0.6}V${-h + 0.6}Q${n(x - w)} ${-h} ${n(x - w + 0.6)} ${-h}Z`;
    const marks = isMeat
      ? `<path d="M${n(x - 0.9)} ${-h + 0.5}L${n(x - 0.3)} ${h - 0.7}M${n(x + 0.6)} ${-h + 0.5}L${n(x + 1.1)} ${h - 0.9}" stroke="#4a1c0c" stroke-width=".5" stroke-opacity=".6"/>`
      : "";
    return round(evening, cube, tone(color, 0.08)) + marks + lit(evening, cube);
  });
  return (
    `<path d="M-19 0H11" stroke="${tone("#e0bd84")}" stroke-width=".75" stroke-linecap="round"/>` +
    pieces.join("")
  );
}

/** What waits for its turn: peppers, a skewer and slices of bread, and tongs. */
function raw(evening: Evening, tone: Tone): string {
  const bread = (x: number, turn: number) =>
    `<g transform="translate(${x} -2.4)rotate(${turn})">${round(evening, "M-4.4 0V-6.4C-6 -9.6 6 -9.6 4.4 -6.4V0Z", tone("#b8742e"))}<path d="M-3.6 -.6V-6.2C-4.8 -8.6 4.8 -8.6 3.6 -6.2V-.6Z" fill="${tone("#f3d9a2")}"/></g>`;
  const steel = tone("#c9ced4");
  return (
    bread(-5.6, -9) +
    bread(-2, 4) +
    `<g transform="translate(6 -4.6)rotate(-6)">${pepper(evening, tone)}</g>` +
    `<g transform="translate(3 -2.8)scale(.8)">${skewer(evening, tone, 1)}</g>` +
    `<path d="M-17 .2L6 -4.4M-16.6 1.6L7 -3" fill="none" stroke="${steel}" stroke-width="1" stroke-linecap="round"/><path d="M-17 .2Q-19 1 -16.6 1.6" fill="none" stroke="${steel}" stroke-width="1.1"/>`
  );
}

/** A peeled pomelo that wears its own peel, as children do that evening. */
function hatted(evening: Evening, tone: Tone): string {
  const fruit = oval(0, -7.4, 8, 7.5);
  const parts = "M0 -14.8V0M-3 -14Q-6.4 -7 -3.2 -.6M3 -14Q6.4 -7 3.2 -.6";
  const peel =
    "M0 -19C5 -19 9.6 -15.6 10.4 -8.4Q7.4 -6.6 6.4 -10Q4.4 -5.4 2 -10Q0 -5 -2 -10Q-4.4 -5.4 -6.4 -10Q-7.4 -6.6 -10.4 -8.4C-9.6 -15.6 -5 -19 0 -19Z";
  return (
    round(evening, fruit, tone("#f8e3b8")) +
    `<path d="${parts}" fill="none" stroke="${tone("#dcb27c")}" stroke-width=".5"/>` +
    `<path d="${peel}" transform="translate(0 .9)" fill="${tone("#fbf6de")}"/>` +
    round(evening, peel, tone("#cdd23f")) +
    `<path d="M.4 -18.6Q5 -23.6 10.6 -20.4Q6.6 -16.6 .4 -18.6Z" fill="${tone("#4c9040")}"/><path d="M0 -18.6V-20.6" stroke="${tone("#2f5c2a")}" stroke-width=".9" stroke-linecap="round"/>`
  );
}

/** Two thin lines of smoke. They end below whatever is in the sky there. */
function smoke(
  evening: Evening,
  [x, y]: readonly [x: number, y: number],
  cm: number,
): string {
  const { strength, uid } = evening;
  const taken = skyOf(evening);
  const color = mix("#ffffff", "#e0b8a0", 0.6 * strength);
  const lines = [-4, 5].map((aside, which) => {
    const points = Array.from({ length: 9 }, (_, i) => ({
      x:
        x +
        (aside + (0.6 + 0.3 * i) * Math.sin(0.9 * i + 2 * which) + 0.7 * i) *
          cm,
      y: y - i * 3.4 * cm,
    }));
    const end = points.findIndex((p) => !isFree(taken, p, 2 * cm));
    const seen = end < 0 ? points : points.slice(0, end);
    if (seen.length < 4) return "";
    const d = seen
      .slice(1)
      .map((p, i) => {
        const next = seen[i + 2] ?? p;
        return `Q${n(p.x)} ${n(p.y)} ${n((p.x + next.x) / 2)} ${n((p.y + next.y) / 2)}`;
      })
      .join("");
    const fade = `${uid}smoke${which}`;
    const last = seen[seen.length - 1].y;
    // Lines over each other leave no hard edge.
    const wisps = [3.6, 2.8, 2, 1.2, 0.6].map(
      (wide) =>
        `<path d="M${n(seen[0].x)} ${n(seen[0].y)}${d}" stroke-width="${n(wide * cm)}"/>`,
    );
    return `<linearGradient id="${fade}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${n(y)}" y2="${n(last)}"><stop offset="0" stop-color="${color}" stop-opacity=".2"/><stop offset=".6" stop-color="${color}" stop-opacity=".1"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient><g fill="none" stroke="url(#${fade})" stroke-linecap="round">${wisps.join("")}</g>`;
  });
  return lines.join("");
}
