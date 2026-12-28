import { type Ledge, ledge } from "../land/ledge";
import { LENS, shadeAt } from "../land/near";
import { ease } from "../noise";
import { mix, n } from "../svg";
import { drawDragonBoat, LONG } from "./dragon";
import type { Evening } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import { drawRace } from "./race";
import type { Point } from "./room";
import type { Festive, Scene } from "./scene";
import { above } from "./tabletop";

/**
 * Dragon Boat Festival: a small dragon boat on the terrace wall, dumplings in
 * bamboo leaves, and herbs tied to the post. Real boats race if there is a sea.
 */
export const dragonboat: Festive = {
  place: () => ledge,
  draw: (scene) => [
    scene.onNear(ledge, drawWall),
    // The shade behind the words would take these, for they are low.
    above(scene.onNear(ledge, drawHerbs)),
    { over: isRacing(scene) ? drawRace(scene.evening) : "" },
  ],
};

/** The races are on the day itself. Rain stops none of them, but thunder does. */
const isRacing = ({ altitude, isDay, isDry, evening }: Scene) =>
  isDay && altitude > 4 && (isDry || (evening.isRaining && !evening.isStormy));

/** How thick the slab on the wall is, as in `ledge.ts`. */
const SLAB = 0.07;
/** The steamer, in millimetres. */
const STEAMER = { wide: 236, tall: 84 };

const LEAF = "#8d9a4c";
const THREADS = [
  "#c8372c",
  "#f0ead8",
  "#d9a22c",
  "#c8372c",
  "#4d86a8",
  "#c8372c",
];

/** All that is on the wall, from behind to the front. */
function drawWall(evening: Evening, wall: Ledge): string {
  const { metre, foot, deep, post } = wall;
  const boat = { x: post.to + 13, y: foot - 0.5 * deep };
  const steamer = { x: 957, y: foot - 0.55 * deep };
  const peeled = { x: 910, y: foot - 0.25 * deep };
  // In rain or snow the steamer has its lid on, and nothing else to eat is out.
  const isDry = !evening.isRaining && wall.white === 0;
  const half = (STEAMER.wide / 2000) * metre;
  const middle = boat.x + (0.52 * LONG * metre) / 1000;
  return (
    outlines(evening, wall) +
    shine(evening, wall, middle) +
    shadow(evening, { x: middle, y: boat.y }, 0.4 * LONG * 0.001 * metre) +
    shadow(evening, steamer, 1.04 * half) +
    drawSteamer(evening, steamer, metre, isDry) +
    (isDry ? shadow(evening, peeled, 0.05 * metre) : "") +
    drawDragonBoat(evening, boat, metre) +
    (isDry ? drawPeeled(evening, peeled, metre) : "")
  );
}

/** The top of the wall and its front, to keep light and shadow on them. */
function outlines({ uid }: Evening, wall: Ledge): string {
  const { to, foot, deep, post, metre } = wall;
  const box = (from: number, y0: number, y1: number) =>
    `M${n(from)} ${n(y0)}H${n(to)}V${n(y1)}H${n(from)}Z`;
  return (
    `<clipPath id="${uid}top"><path d="${box(post.to, foot - deep, foot)}"/></clipPath>` +
    `<clipPath id="${uid}post"><path d="M${n(post.from - 20)} ${n(post.top - deep)}H${n(post.to + 7)}V${n(post.top + SLAB * metre)}H${n(post.to)}V${n(post.top + 0.4 * metre)}H${n(post.from)}V${n(post.top + SLAB * metre)}H${n(post.from - 7)}Z"/></clipPath>` +
    `<clipPath id="${uid}front"><path d="${box(post.to, foot, foot + 0.6 * metre)}"/></clipPath>` +
    `<radialGradient id="${uid}spill"><stop offset="0" stop-color="#ffc06a" stop-opacity=".95"/><stop offset=".5" stop-color="#ff9f48" stop-opacity=".46"/><stop offset="1" stop-color="#ff8f3c" stop-opacity="0"/></radialGradient>`
  );
}

/** The light that comes through the paper, on the wall that the boat is on. */
function shine(
  { uid, strength }: Evening,
  { foot, metre, post }: Ledge,
  middle: number,
): string {
  const pool = (
    clip: string,
    [rx, ry]: [number, number],
    share: number,
    [x, y] = [middle, foot],
  ) =>
    `<ellipse clip-path="url(#${uid}${clip})" cx="${n(x)}" cy="${n(y)}" rx="${n(rx * metre)}" ry="${n(ry * metre)}" fill="url(#${uid}spill)" fill-opacity="${n(share * strength)}"/>`;
  return (
    pool("top", [0.85, 0.12], 1) +
    pool("front", [0.72, 0.2], 0.9) +
    // The head shines on the post.
    pool("post", [0.46, 0.3], 0.8, [post.to + 0.12 * metre, post.top])
  );
}

/** Where a thing stands, and its shadow in the light of the day. */
function shadow(evening: Evening, { x, y }: Point, half: number): string {
  const { uid, strength } = evening;
  const spot = (cx: number, rx: number, ry: number, share: number) =>
    `<ellipse clip-path="url(#${uid}top)" cx="${n(cx)}" cy="${n(y)}" rx="${n(rx)}" ry="${ry}" fill="#1d1a2c" fill-opacity="${n(share)}"/>`;
  return (
    spot(x + 16 * castOf(evening), 1.1 * half, 3, 0.36 * (1 - 0.7 * strength)) +
    spot(x, half, 1.8, 0.42)
  );
}

/** A colour in the light of the hour, and in some of that of the boat. */
const toneOf =
  (evening: Evening, warm: number) =>
  (color: string, y: number, lit = 1) =>
    mix(
      paint(evening, color, y, { lit: lit * lightOn(evening, 0) }),
      mix(color, "#8a4a20", 0.42),
      warm * evening.strength,
    );

const shape = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
const line = (d: string, stroke: string, wide: number) =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${wide}" stroke-linecap="round"/>`;
/** Draws in millimetres around a point. */
const inPlace = ({ x, y }: Point, metre: number, body: string, turn = 0) =>
  `<g transform="translate(${n(x)} ${n(y)})scale(${(metre / 1000).toFixed(4)})${turn ? `rotate(${turn})` : ""}">${body}</g>`;

type Tone = ReturnType<typeof toneOf>;

/** Sticky rice in bamboo leaves, tied with a coloured thread. */
function dumpling(
  tone: Tone,
  y: number,
  [x, up, turn]: readonly [number, number, number],
  thread: string,
): string {
  const string = tone(thread, y, 1.2);
  return (
    `<g transform="translate(${x} ${-up})rotate(${turn})">` +
    shape(
      "M-46 -10Q-46 0 -36 0H36Q46 0 44 -10L9 -70Q0 -82 -9 -70Z",
      tone(LEAF, y, 1.5),
    ) +
    shape(
      "M2 -77L16 0H36Q46 0 44 -10L9 -70Q5 -76 2 -77Z",
      tone("#5f7038", y, 0.7),
    ) +
    line("M-34 -8L-4 -62M-18 -4L0 -56", tone("#6d7a3c", y), 2.5) +
    line("M-31 -34L14 -26L30 -36M-38 -20L12 -14L38 -22", string, 5) +
    line("M-4 -30q-16 -16 -20 -2q6 8 20 2q14 -18 20 -4q-6 8 -20 4", string, 4) +
    "</g>"
  );
}

const HEAP = [
  [-66, 66, -8],
  [66, 66, 9],
  [0, 70, 2],
  [2, 104, 0],
  [-34, 118, -6],
  [36, 116, 8],
] as const;

/** The lid of the steamer, woven of bamboo, with a ring to lift it by. */
function lid(tone: Tone, y: number, half: number, tall: number): string {
  const pale = tone("#dcb574", y, 1.3);
  const dark = tone("#a47a44", y, 0.8);
  const weave = [-0.72, -0.4, 0, 0.4, 0.72]
    .map(
      (t) =>
        `M${n(t * half)} ${-tall - 22}Q${n(t * half * 0.8)} ${-tall - 54} ${n(t * half * 0.3)} ${-tall - 62}`,
    )
    .join("");
  return (
    line(`M-16 ${-tall - 62}Q0 ${-tall - 96} 16 ${-tall - 62}`, dark, 8) +
    shape(
      `M${-half - 8} ${-tall - 20}Q${-half * 0.7} ${-tall - 64} 0 ${-tall - 66}Q${half * 0.7} ${-tall - 64} ${half + 8} ${-tall - 20}Q0 ${-tall - 4} ${-half - 8} ${-tall - 20}Z`,
      pale,
    ) +
    line(weave, dark, 3)
  );
}

/** A bamboo steamer, with the dumplings heaped up in it. */
function drawSteamer(
  evening: Evening,
  at: Point,
  metre: number,
  isOpen: boolean,
): string {
  const tone = toneOf(evening, 0.5);
  const { wide, tall } = STEAMER;
  const half = wide / 2;
  const y = at.y - 0.05 * metre;
  const dark = tone("#8f6a3a", y, 0.6);
  const band = (top: number, high: number) =>
    shape(
      `M${-half - 4} ${-top}Q0 ${-top + 12} ${half + 4} ${-top}V${-top + high}Q0 ${-top + high + 12} ${-half - 4} ${-top + high}Z`,
      tone("#e3bd7c", y, 1.4),
    );
  const slats = Array.from({ length: 13 }, (_, i) => {
    const x = half * Math.sin(((i - 6) / 6.6) * (Math.PI / 2));
    return `M${n(x)} ${-tall + 8}V-6`;
  }).join("");
  return inPlace(
    at,
    metre,
    `<ellipse cx="0" cy="${-tall}" rx="${half}" ry="11" fill="${dark}"/>` +
      (isOpen
        ? HEAP.map((place, i) => dumpling(tone, y, place, THREADS[i])).join("")
        : "") +
      shape(
        `M${-half} ${-tall}Q0 ${-tall + 12} ${half} ${-tall}V-2Q0 8 ${-half} -2Z`,
        tone("#cfa261", y),
      ) +
      line(slats, dark, 2.5) +
      (isOpen
        ? band(tall, 22)
        : band(tall + 20, 42) + lid(tone, y, half, tall)) +
      band(22, 20),
  );
}

/** One that somebody has opened, so that the rice shows. */
function drawPeeled(evening: Evening, at: Point, metre: number): string {
  const tone = toneOf(evening, 0.6);
  const { y } = at;
  const inside = tone("#a9b36a", y, 1.5);
  const outside = tone("#6c7c3a", y);
  const grains =
    "M-14 -42l6 -5M2 -62l5 4M-22 -22l7 -3M-4 -30l7 3M6 -46l4 5M-10 -14l7 2";
  return inPlace(
    at,
    metre,
    // The leaves lie open to both sides, with their points up.
    shape("M-14 -2C-50 0 -78 -14 -96 -44C-70 -34 -44 -34 -18 -24Z", inside) +
      shape("M12 -2C50 0 80 -12 100 -38C74 -32 46 -34 18 -24Z", inside) +
      shape(
        "M-14 -2C-50 0 -78 -14 -96 -44C-74 -22 -44 -14 -14 -12ZM12 -2C50 0 80 -12 100 -38C76 -18 44 -12 12 -12Z",
        outside,
      ) +
      shape(
        "M-40 -4C-36 -34 -20 -72 -8 -84Q0 -92 8 -84C22 -70 38 -34 42 -4Q0 8 -40 -4Z",
        tone("#f8f0dc", y, 1.6),
      ) +
      shape(
        "M8 -84C22 -70 38 -34 42 -4Q30 1 18 2C22 -30 14 -64 4 -88Z",
        tone("#cdbfa6", y, 0.8),
      ) +
      line(grains, tone("#d8c8a4", y), 3) +
      shape("M-46 -2Q-30 -26 -8 -14Q14 -30 48 -4Q0 12 -46 -2Z", outside),
  );
}

/** Leaves like swords: how far their tips lean, and how tall they are. */
const BLADES = [
  [-92, 262],
  [-48, 330],
  [-6, 366],
  [44, 338],
  [86, 276],
];
/** Stems of mugwort, whose leaves are pale. */
const STEMS = [
  [-120, 190],
  [-70, 250],
  [-24, 282],
  [26, 270],
  [70, 236],
  [118, 180],
];
/** Its leaf: long, with points on both sides. */
const SPRIG =
  "M0 0C6 -14 6 -22 2 -36C14 -34 20 -30 24 -22C24 -36 30 -50 44 -62C48 -48 46 -36 40 -26C52 -34 64 -36 78 -32C68 -18 56 -10 42 -10C50 -4 54 2 54 10C34 10 14 8 0 0Z";

/**
 * Colours on the post. They take the shade behind the words only in part, but
 * beside long words they go into it with the wall. The lamp in the boat is on
 * the right of them.
 */
function postTone(evening: Evening, { metre, post, words }: Ledge) {
  const { horizon, k, near, strength } = evening;
  return (color: string, { x, y }: Point, lit = 1) => {
    const plain = paint(evening, color, horizon, {
      lit: lit * lightOn(evening, 0),
    });
    const close = ease(post.from - 0.1 * metre, post.to, x);
    const warm = (0.5 + 0.34 * close) * strength;
    const seen = mix(plain, mix(color, "#b8682e", 0.3), warm);
    const low = ease(10 * k, 105 * k, y - horizon) * (0.5 - 0.26 * strength);
    return mix(
      mix(seen, near, low),
      near,
      words ? 0.9 * shadeAt(words, x, y) : 0,
    );
  };
}

/** Herbs against bad luck: tied to the post, with two small pouches beside. */
function drawHerbs(evening: Evening, wall: Ledge): string {
  const { metre, post } = wall;
  const tone = postTone(evening, wall);
  const tie = {
    x: post.from + 0.42 * (post.to - post.from),
    y: post.top + 0.13 * metre,
  };
  /** A place in the bunch, so many millimetres from where it is tied. */
  const at = (right: number, up: number): Point => ({
    x: tie.x + (right * metre) / 1000,
    y: tie.y - (up * metre) / 1000,
  });
  const blades = BLADES.map(([lean, tall], i) => {
    const bend = 0.3 * lean;
    return shape(
      `M-9 0Q${n(bend - 16)} ${-tall / 2} ${lean} ${-tall}Q${n(bend + 16)} ${-tall / 2} 9 0Z`,
      tone(i % 2 ? "#7fae58" : "#5f9550", at(lean, 0.6 * tall), 1.3),
    );
  }).join("");
  const stems = STEMS.map(([lean, tall], i) => {
    const steps = 5;
    const leaves = Array.from({ length: steps }, (_, j) => {
      const t = 0.34 + (0.66 * j) / (steps - 1);
      const side = (i + j) % 2 ? 1 : -1;
      const size = 1.25 - 0.6 * t;
      return `<path transform="translate(${n(lean * t * t)} ${n(-tall * t)})scale(${n(side * size)} ${n(size)})" d="${SPRIG}"/>`;
    }).join("");
    return (
      line(
        `M0 0Q${n(0.1 * lean)} ${-tall / 2} ${lean} ${-tall}`,
        tone("#8a9670", at(lean, 0.5 * tall)),
        5,
      ) +
      `<g fill="${tone(i % 2 ? "#b4c39a" : "#94a87c", at(1.4 * lean, 0.6 * tall), 1.3)}">${leaves}</g>`
    );
  }).join("");
  const cut = line(
    "M-14 74L0 0L-4 82M10 70L0 0L22 60",
    tone("#6f8a4e", tie),
    8,
  );
  const red = tone("#d9493a", tie, 1.3);
  const bow =
    shape(
      "M0 0C-22 -34 -62 -34 -58 -4C-56 18 -22 14 0 0C22 -34 62 -34 58 -4C56 18 22 14 0 0Z",
      red,
    ) +
    shape(
      "M-4 2L-34 76L-18 72L-10 84L4 4ZM4 2L30 70L16 70L10 80L-2 4Z",
      tone("#a82a22", tie),
    ) +
    shape("M-10 -12H10V10H-10Z", tone("#a82a22", tie));
  const high2 = 0.022 * metre;
  // It goes around the post, so its side toward the middle has it too.
  const share = 1 / (1 + (0.32 * metre) / evening.k / LENS);
  const back = (y: number) =>
    `${n(500 + (post.from - 500) * share)} ${n(evening.horizon + (y - evening.horizon) * share)}`;
  const [above, below] = [tie.y - high2, tie.y + high2];
  // Its colour runs from the shade beside the words to the light of the lamp.
  const stops = [0, 0.25, 0.5, 0.75, 1].map((share) => {
    const x = post.from + share * (post.to - post.from);
    return `<stop offset="${share}" stop-color="${tone("#a82f28", { x, y: tie.y })}"/>`;
  });
  const ribbon =
    `<linearGradient id="${evening.uid}ribbon" gradientUnits="userSpaceOnUse" x1="${n(post.from)}" y1="0" x2="${n(post.to)}" y2="0">${stops.join("")}</linearGradient>` +
    shape(
      `M${back(above)}L${n(post.from)} ${n(above)}V${n(below)}L${back(below)}Z`,
      tone("#8c2620", { x: 500 + (post.from - 500) * share, y: tie.y }, 0.6),
    ) +
    shape(
      `M${n(post.from)} ${n(above)}H${n(post.to)}V${n(below)}H${n(post.from)}Z`,
      `url(#${evening.uid}ribbon)`,
    );
  return (
    inPlace(tie, metre, blades + stems + cut) +
    ribbon +
    inPlace(tie, metre, bow) +
    drawPouches(evening, wall, {
      x: post.to - 0.055 * metre,
      y: post.top + 0.2 * SLAB * metre,
    })
  );
}

/** The colours of the pouches. */
const SILK = ["#e8ad45", "#3f6fa3"];

/** Two pouches with herbs in them, on cords from one nail. */
function drawPouches(evening: Evening, wall: Ledge, nail: Point): string {
  // Silk would be spoiled in the rain.
  if (evening.isRaining || wall.white > 0) return "";
  const { metre } = wall;
  const tone = postTone(evening, wall);
  const low = { x: nail.x, y: nail.y + 0.12 * metre };
  const pouch = (long: number, color: string, turn: number) => {
    const gold = tone(color === SILK[0] ? "#c23a30" : "#e2b04a", low, 1.3);
    return (
      `<g transform="rotate(${turn})">` +
      line(`M0 0V${long}`, gold, 5) +
      `<g transform="translate(0 ${long})">` +
      line("M-9 74V122M-3 74V130M3 74V130M9 74V122", gold, 5) +
      shape(
        "M-14 4C-50 20 -46 64 0 76C46 64 50 20 14 4L22 -10H-22Z",
        tone(color, low, 1.2),
      ) +
      line("M-15 4H15M-26 44Q-13 28 0 44Q13 60 26 44", gold, 5) +
      "</g></g>"
    );
  };
  return inPlace(
    nail,
    metre,
    pouch(96, SILK[1], 10) +
      pouch(56, SILK[0], -6) +
      `<circle r="8" fill="${tone("#4a4038", nail)}"/>`,
  );
}
