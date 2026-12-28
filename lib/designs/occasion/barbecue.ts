import { type Balcony, balconyFor } from "../land/balcony";
import { hash } from "../land/canvas";
import { mix, n } from "../svg";
import { drawAwning } from "./awning";
import { coveredCakes, mooncakes } from "./cakes";
import { type Evening, glowOf, light } from "./lights";
import { coverOf, drawParasol, PARASOLS } from "./parasol";
import { isFree } from "./room";
import type { Festive, When } from "./scene";
import {
  above,
  drawTop,
  edges,
  inGloom,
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
import { teacup, teapot } from "./tea";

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

/** In the rain a parasol is over it, or else a low awning at our wall. */
const wet = balconyFor([
  ...PARASOLS.map((parasol) => ({ things: coverOf(parasol) })),
  { things: [] },
]);

/** The coals: laid and not lit yet, hot, or burnt to ash. */
type Fire = "laid" | "hot" | "ash";

/** Families light it in the afternoon, and it is out by midnight. */
const LIT_FROM = 15 * 60;
function fireAt({ isDay, minute }: Pick<When, "isDay" | "minute">): Fire {
  if (!isDay) return "ash";
  return minute < LIT_FROM ? "laid" : "hot";
}

/**
 * Mid-Autumn in Taiwan: families grill outdoors under the full Moon. A stove of
 * clay stands on our table. Until the afternoon all is ready and the food is
 * under a net, then there is a lot on its grate, and in the morning after only
 * ash is left. Rain is what everybody fears that day, so then it has a roof.
 */
export const barbecue: Festive = {
  place: (_now, _minute, { isFalling }) => (isFalling ? wet : balcony),
  // Nobody leaves a stove out in the rain when it is all over.
  isShown: ({ isDay, isFalling }) => isDay || !isFalling,
  draw(scene) {
    const fire = fireAt(scene);
    const isHot = fire === "hot";
    // Without coals nothing gives light there but the sky.
    const inLight = (one: Evening): Evening => {
      if (!isHot) return { ...one, strength: 0 };
      return scene.isFalling ? inGloom(one, scene.altitude) : one;
    };
    const evening = inLight(scene.evening);
    const place = scene.isFalling ? wet : balcony;
    return [
      {
        defs:
          (isHot ? glowOf(evening, EMBER) : "") +
          tableDefs(inLight(scene.nearby), "#ff9a4e") +
          (isHot ? coalDefs(evening) : ""),
      },
      above(
        scene.onNear(place, (own, near) =>
          drawTable(inLight(own), near, fire, scene.isFalling),
        ),
      ),
    ];
  },
};

/** The stove in centimetres: its rim, its foot, and how high the grate is. */
const STOVE = { rim: 19, foot: 12, tall: 21, grate: 22.6 };
/** A lower one goes under the awning. How high it is as a share of that. */
const LOW = 0.45;

function drawTable(
  evening: Evening,
  place: Balcony,
  fire: Fire,
  isWet: boolean,
): string {
  const cm = place.metre / 100;
  const tone = toneOf(evening, place);
  const stove = placeOn(place, -0.42, 0.16);
  const [x, y] = stove;
  const parasol = isWet ? PARASOLS[place.setup] : undefined;
  const isLow = isWet && !parasol;
  const awning = isLow ? drawAwning(evening, place, x) : null;
  const sunk = isLow ? (1 - LOW) * STOVE.tall : 0;
  const top = y - (STOVE.grate - sunk) * cm;
  const isHot = fire === "hot";
  /** Something on the table, with the shadow of its foot. */
  const stand: Stand = ([across, front], half, drawing) => {
    const at = placeOn(place, across, front);
    return standing(evening, place, at, half) + put(place, ...at, drawing);
  };
  const things = { laid: laidOut, hot: feast, ash: leftOver }[fire];
  const { behind, before } = things(evening, tone, stand);
  // In the rain there are moon cakes in place of what waits for the grate. The
  // small parasol does not reach as far, so they are under glass there.
  const cakes = isWet
    ? parasol && place.setup > 0
      ? coveredCakes(evening, place, placeOn(place, 0.32, 0.5))
      : stand(
          [0.32, 0.5],
          9,
          plate(evening, tone, 29) + mooncakes(evening, tone),
        )
    : "";
  return (
    edges(evening, place) +
    drawTop(evening, place) +
    (isHot
      ? pool(evening, "bricks", [x, top], [82 * cm, 40 * cm]) +
        pool(evening, "bricks", [x, top], [46 * cm, 26 * cm]) +
        pool(evening, "top", [x, y], [90 * cm, 7 * cm], 1.1) +
        pool(evening, "rim", [x, y], [62 * cm, 12 * cm], 0.9) +
        smoke(evening, [x, top - 6 * cm], cm)
      : "") +
    (parasol ? drawParasol(evening, place, parasol) : "") +
    (awning?.posts ?? "") +
    behind +
    standing(evening, place, stove, 17) +
    (isHot
      ? light(
          evening,
          { x, y: top },
          { color: EMBER, wide: 0.1, glow: 40 * cm, dim: 0.95 },
        )
      : "") +
    put(place, ...stove, drawStove(evening, tone, fire, isLow)) +
    (isWet ? cakes : before) +
    (awning?.cloth ?? "")
  );
}

type Stand = (
  at: readonly [across: number, front: number],
  half: number,
  drawing: string,
) => string;

/** What is on the table behind the stove, and before it. */
type Things = (
  evening: Evening,
  tone: Tone,
  stand: Stand,
) => { behind: string; before: string };

/** In the evening: what waits for its turn on the grate, and the fruit. */
const feast: Things = (evening, tone, stand) => ({
  behind: stand([0.72, -0.3], 7, hatted(evening, tone)),
  before: stand(
    [0.44, 0.5],
    9,
    plate(evening, tone, 30) + raw(evening, tone) + tongs(tone),
  ),
});

/** Before that: the food under a net against flies, a whole pomelo, and tea. */
const laidOut: Things = (evening, tone, stand) => ({
  behind:
    stand([0.55, -0.5], 7, pomelo(evening, tone)) +
    stand([0.77, 0.1], 5, teapot(evening, tone)),
  before:
    stand(
      [0.27, 0.4],
      11,
      `<g transform="scale(.88)">${plate(evening, tone, 27)}${raw(evening, tone)}${net(tone)}</g>`,
    ) + stand([0.68, 0.66], 2.4, teacup(evening, tone)),
});

/** After it: bare sticks on a plate, and the peel of the pomelo. */
const leftOver: Things = (evening, tone, stand) => ({
  behind: stand(
    [0.74, -0.3],
    8,
    `<g transform="translate(0 6)">${peelOf(evening, tone)}</g>`,
  ),
  before: stand(
    [0.42, 0.5],
    9,
    `${plate(evening, tone, 30)}<path d="M-7 -3L16.4 -4.6M-6 -1.4L17 -2.2M-3 -4L14 -1" stroke="${tone("#a9793c")}" stroke-width=".8" stroke-linecap="round"/>${tongs(tone)}`,
  ),
});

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
function drawStove(
  evening: Evening,
  tone: Tone,
  fire: Fire,
  isLow: boolean,
): string {
  const { uid, seed, strength } = evening;
  const { rim, foot, tall, grate } = STOVE;
  const clay = tone("#c4683e");
  const dark = tone("#7a3820");
  const bowl = `M${-rim} ${-tall}C${-rim} -11 ${-foot - 2} -9 ${-foot} -3H${foot}C${foot + 2} -9 ${rim} -11 ${rim} ${-tall}Z`;
  const door = "M-7.6 -5V-8.6Q-7.6 -10 -6.2 -10H6.2Q7.6 -10 7.6 -8.6V-5Z";
  const isHot = fire === "hot";
  // A few of them are dark: not hot yet, or not burnt.
  const [bright, dull] = {
    laid: [tone("#3a363c"), tone("#29262b")],
    hot: [`url(#${uid}coal)`, mix("#3a2320", "#c2401a", 0.6 * strength)],
    ash: [tone("#8f8883"), tone("#6a6461")],
  }[fire];
  const coals = Array.from({ length: 13 }, (_, i) => {
    const [a, b] = [1, 2].map((j) => hash(i, j, seed + 910));
    const x = (((i + 0.5) / 13) * 2 - 1) * (rim - 3);
    const size = 1.6 + 0.8 * a;
    return `<ellipse cx="${n(x)}" cy="${n(-tall - 0.1 - 0.9 * b)}" rx="${n(size)}" ry="${n(0.7 * size)}" fill="${b > 0.35 ? bright : dull}"/>`;
  });
  const wires = Array.from({ length: 17 }, (_, i) => {
    const x = ((i / 16) * 2 - 1) * (rim - 0.6);
    return `M${n(x)} ${n(-grate - 0.9)}L${n(x * 1.06)} ${n(-grate + 1)}`;
  });
  const iron = mix(tone("#6c6a6e"), "#4a2a22", 0.5 * strength);
  const body =
    bricks(evening, tone) +
    round(evening, bowl, clay) +
    // Through the door in its side we see more coals, behind three bars.
    `<path d="${door}" fill="${tone("#2c1410")}" stroke="${dark}" stroke-width="1.1"/>` +
    (fire === "ash"
      ? `<path d="M-6.8 -5.4Q-4 -7.6 -1 -7Q2.6 -8 6.8 -5.4Z" fill="${bright}"/>`
      : [-5.4, -2.6, 0.4, 3.2, 5.6]
          .map(
            (cx, i) =>
              `<ellipse cx="${cx}" cy="${-6.5 - (i % 2) * 0.7}" rx="1.9" ry="1.5" fill="${bright}"/>`,
          )
          .join("")) +
    `<path d="M-3.8 -10V-5M0 -10V-5M3.8 -10V-5" stroke="${tone("#3a2a28")}" stroke-width=".8"/>` +
    `<path d="M${-rim + 1.4} -14.6Q0 -12.6 ${rim - 1.4} -14.6" fill="none" stroke="${tone("#4c4648")}" stroke-width=".9"/>`;
  const top =
    `<ellipse cy="${-tall}" rx="${rim}" ry="2.2" fill="${tone("#2a1614")}" stroke="${dark}" stroke-width=".8"/>` +
    coals.join("") +
    (fire === "laid"
      ? charcoal(tone)
      : `<path d="${wires.join("")}M${-rim - 2.4} ${-grate}H${rim + 2.4}" fill="none" stroke="${iron}" stroke-width=".5"/>` +
        (isHot ? dinner(evening, tone) : "") +
        `<path d="M${-rim - 2.4} ${-grate + 0.9}H${rim + 2.4}M${-rim - 0.4} ${-grate + 0.9}V${-tall}M${rim + 0.4} ${-grate + 0.9}V${-tall}" fill="none" stroke="${iron}" stroke-width=".9" stroke-linecap="round"/>`);
  if (!isLow) return body + top;
  return `<g transform="scale(1 ${LOW})">${body}</g><g transform="translate(0 ${n((1 - LOW) * tall)})">${top}</g>`;
}

/** Sticks of fresh charcoal in a heap, as the grate is not on it yet. */
function charcoal(tone: Tone): string {
  const [side, end, edge] = [tone("#37333a"), tone("#5b565e"), tone("#77717a")];
  return [
    [-12, 0.2, 4],
    [-4.4, 0.6, -7],
    [4.2, 0.2, 5],
    [12, 0.4, -5],
    [-8.4, 3.2, -9],
    [0.2, 3.6, 8],
    [8.4, 3, -4],
    [-3.6, 6.2, 5],
    [4.6, 6, -10],
  ]
    .map(
      ([x, up, turn]) =>
        `<g transform="translate(${x} ${n(-STOVE.tall - 1 - up)})rotate(${turn})"><path d="M-4.4 -1.6H4V1.6H-4.4Z" fill="${side}"/><path d="M-4.2 -1.3H3.6" stroke="${edge}" stroke-width=".5"/><ellipse cx="-4.4" rx="1" ry="1.6" fill="${end}"/><path d="M-4.9 -.6L-4 .7" stroke="${side}" stroke-width=".4"/></g>`,
    )
    .join("");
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

/** What waits for its turn: peppers, a skewer and slices of bread. */
function raw(evening: Evening, tone: Tone): string {
  const bread = (x: number, turn: number) =>
    `<g transform="translate(${x} -2.4)rotate(${turn})">${round(evening, "M-4.4 0V-6.4C-6 -9.6 6 -9.6 4.4 -6.4V0Z", tone("#b8742e"))}<path d="M-3.6 -.6V-6.2C-4.8 -8.6 4.8 -8.6 3.6 -6.2V-.6Z" fill="${tone("#f3d9a2")}"/></g>`;
  const _steel = tone("#c9ced4");
  return (
    bread(-5.6, -9) +
    bread(-2, 4) +
    `<g transform="translate(6 -4.6)rotate(-6)">${pepper(evening, tone)}</g>` +
    `<g transform="translate(3 -2.8)scale(.8)">${skewer(evening, tone, 1)}</g>`
  );
}

/** They lie across the plate. */
function tongs(tone: Tone): string {
  const steel = tone("#c9ced4");
  return `<path d="M-17 .2L6 -4.4M-16.6 1.6L7 -3" fill="none" stroke="${steel}" stroke-width="1" stroke-linecap="round"/><path d="M-17 .2Q-19 1 -16.6 1.6" fill="none" stroke="${steel}" stroke-width="1.1"/>`;
}

/** A net on a frame of wire that keeps the flies away, 32 cm across. */
function net(tone: Tone): string {
  const [half, tall] = [16, 14.5];
  const arc = (share: number) =>
    `M0 ${-tall}C${n(-0.62 * half * share)} ${-tall} ${n(-half * share)} ${n(-0.72 * tall)} ${n(-half * share)} 0M0 ${-tall}C${n(0.62 * half * share)} ${-tall} ${n(half * share)} ${n(-0.72 * tall)} ${n(half * share)} 0`;
  const rings = [0.2, 0.4, 0.6, 0.8].map((up) => {
    const wide = half * Math.sqrt(1 - up ** 2.3);
    return `M${n(-wide)} ${n(-up * tall)}Q0 ${n(-up * tall + 1.4)} ${n(wide)} ${n(-up * tall)}`;
  });
  const white = tone("#fbf7ee");
  return (
    `<path d="M${-half} 0C${-half} ${n(-0.72 * tall)} ${n(-0.62 * half)} ${-tall} 0 ${-tall}S${half} ${n(-0.72 * tall)} ${half} 0Q0 2.4 ${-half} 0Z" fill="${white}" fill-opacity=".2"/>` +
    `<path d="${[0.22, 0.45, 0.68, 0.87].map(arc).join("")}M0 ${-tall}V1${rings.join("")}" fill="none" stroke="${white}" stroke-width=".3" stroke-opacity=".6"/>` +
    `<path d="${arc(1)}" fill="none" stroke="${white}" stroke-width=".6"/>` +
    `<path d="M${-half} 0Q0 2.4 ${half} 0" fill="none" stroke="${tone("#dd7a90")}" stroke-width="1.3" stroke-linecap="round"/><circle cy="${-tall - 0.8}" r="1" fill="${tone("#dd7a90")}"/>`
  );
}

const PEEL =
  "M0 -19C5 -19 9.6 -15.6 10.4 -8.4Q7.4 -6.6 6.4 -10Q4.4 -5.4 2 -10Q0 -5 -2 -10Q-4.4 -5.4 -6.4 -10Q-7.4 -6.6 -10.4 -8.4C-9.6 -15.6 -5 -19 0 -19Z";

/** The peel of a pomelo in one piece, white inside, with its leaf. */
const peelOf = (evening: Evening, tone: Tone): string =>
  `<path d="${PEEL}" transform="translate(0 .9)" fill="${tone("#fbf6de")}"/>` +
  round(evening, PEEL, tone("#cdd23f")) +
  `<path d="M.4 -18.6Q5 -23.6 10.6 -20.4Q6.6 -16.6 .4 -18.6Z" fill="${tone("#4c9040")}"/><path d="M0 -18.6V-20.6" stroke="${tone("#2f5c2a")}" stroke-width=".9" stroke-linecap="round"/>`;

/** A peeled pomelo that wears its own peel, as children do that evening. */
function hatted(evening: Evening, tone: Tone): string {
  const fruit = oval(0, -7.4, 8, 7.5);
  const parts = "M0 -14.8V0M-3 -14Q-6.4 -7 -3.2 -.6M3 -14Q6.4 -7 3.2 -.6";
  return (
    round(evening, fruit, tone("#f8e3b8")) +
    `<path d="${parts}" fill="none" stroke="${tone("#dcb27c")}" stroke-width=".5"/>` +
    peelOf(evening, tone)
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
