import { hash } from "../land/canvas";
import { type Cove, cove } from "../land/cove";
import { type Meadow, meadow } from "../land/meadow";
import { ease } from "../noise";
import { clamp, mix, n } from "../svg";
import { person, ring } from "./dancers";
import { burningAt, drawLakeFire, fireOf } from "./lakefire";
import { BULB, type Evening, FLAME, glowOf, light } from "./lights";
import { drawMaypole } from "./maypole";
import { castOf, paint } from "./paint";
import type { Point } from "./room";
import type { Festive } from "./scene";

/** Where the pole stands. */
const POLE = 826;
/** The table: where it begins, how far down the meadow, and sizes in metres. */
const TABLE = { from: 886, down: 27, metre: 11.6, long: 7.6, tall: 0.78 };

/** Midsummer in Sweden: a pole with leaves and flowers, and a dance around it. */
export const flowers: Festive = {
  place: () => meadow,
  draw(scene) {
    const { isDry, altitude } = scene;
    // The night hardly gets dark, so the lamps are lit while the Sun is low.
    const strength = Math.max(
      scene.evening.strength,
      0.8 * ease(7, 0, altitude),
    );
    const evening = { ...scene.evening, strength };
    const { hour } = evening;
    // In a night as light as this one nobody goes home early.
    const isOut = isDry && (hour >= 12 || hour < 1);
    return [
      { defs: glowOf(evening, "#ffb765") + warmOf(evening) },
      {
        over: scene.onNear(meadow, (own, near) =>
          fest({ ...own, strength }, near, isOut),
        ).land,
      },
    ];
  },
};

/** What the lamps on the grass do to the ground around them. */
const warmOf = ({ uid }: Evening) =>
  `<radialGradient id="${uid}warm"><stop offset="0" stop-color="#ffb563" stop-opacity=".5"/><stop offset=".5" stop-color="#ff9d4c" stop-opacity=".2"/><stop offset="1" stop-color="#ff9d4c" stop-opacity="0"/></radialGradient>`;

function fest(evening: Evening, near: Meadow, isOut: boolean): string {
  const { horizon, k, strength, uid } = evening;
  const { metre, crest } = near;
  const foot = { x: POLE, y: horizon + (crest(POLE) + 11) * k };
  const dance = isOut
    ? ring(evening, foot, {
        metre,
        radius: 4.7,
        deep: 6 * k,
        count: 15,
        seed: 5,
      })
    : { behind: "", front: "" };
  const warm = (x: number, y: number, wide: number, tall: number) =>
    strength < 0.03
      ? ""
      : `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(wide)}" ry="${n(tall * k)}" fill="url(#${uid}warm)" fill-opacity="${n(strength)}"/>`;
  return (
    sunlit(evening, near) +
    warm(foot.x, foot.y + 6 * k, 92, 17) +
    warm(940, foot.y + 16 * k, 90, 20) +
    windows(evening, near) +
    shadow(evening, foot, metre) +
    dance.behind +
    drawMaypole(evening, near, foot) +
    torches(evening, near, foot) +
    dance.front +
    table(evening, near, isOut)
  );
}

/** The top of the meadow once more, for the shade of the words dims it. */
function sunlit(evening: Evening, { crest }: Meadow): string {
  const { horizon, k, strength, uid } = evening;
  const line = Array.from({ length: 12 }, (_, i) => 780 + 20 * i).map(
    (x) => `${x} ${n(horizon + (crest(x) + 4) * k)}`,
  );
  const grass = paint(evening, "#b4cc62", horizon, { lit: 0.75 });
  return `<radialGradient id="${uid}grass" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(905 ${n(horizon + 52 * k)}) scale(150 ${n(66 * k)})"><stop offset="0" stop-color="${grass}" stop-opacity=".62"/><stop offset=".45" stop-color="${grass}" stop-opacity=".34"/><stop offset="1" stop-color="${grass}" stop-opacity="0"/></radialGradient><path d="M${line.join("L")}V${n(horizon + 130 * k)}H780Z" fill="url(#${uid}grass)" fill-opacity="${n(1 - 0.75 * strength)}"/>`;
}

/** What the pole throws on the grass. */
function shadow(evening: Evening, { x, y }: Point, metre: number) {
  const lean = castOf(evening) * 5 * metre;
  return `<path d="M${n(x)} ${n(y)}l${n(lean)} ${n(0.35 * metre)}" stroke="#16210f" stroke-opacity=".3" stroke-width="${n(0.35 * metre)}" stroke-linecap="round"/><ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(0.8 * metre)}" ry="${n(0.2 * metre)}" fill="#16210f" fill-opacity=".4"/>`;
}

/** The windows of the house, once somebody has put on the light. */
function windows({ strength }: Evening, { house, panes }: Meadow): string {
  if (strength < 0.03) return "";
  const { foot, metre: m } = house;
  const d = panes.flatMap(({ x, wide, from, to }) => {
    // One on each side of the post in the middle.
    const half = 0.47 * wide * m;
    return [x, x + wide * m - half].map(
      (left) =>
        `M${n(left)} ${n(foot - to * m)}h${n(half)}V${n(foot - from * m)}h${n(-half)}Z`,
    );
  });
  return `<path d="${d.join("")}" fill="#ffd08a" fill-opacity="${n(0.9 * strength)}"/>`;
}

/** Candles in tins, as they stand in the grass on a summer night. */
function torches(evening: Evening, { metre }: Meadow, { x, y }: Point) {
  return [-6.4, 6.2]
    .map((across, i) => {
      const at = { x: x + across * metre, y: y + (2 + 2 * i) * evening.k };
      const tin = `<path d="M${n(at.x - 1.6)} ${n(at.y - 2.4)}h3.2v2.6h-3.2Z" fill="${paint(evening, "#7a7670", y)}"/>`;
      const flame = light(
        evening,
        { x: at.x, y: at.y - 5 },
        { color: FLAME, wide: 1.9, tall: 3, glow: 22 },
      );
      return tin + flame;
    })
    .join("");
}

/** A long table with a white cloth and flowers, under a string of bulbs. */
function table(evening: Evening, near: Meadow, isOut: boolean): string {
  const { horizon, k, strength } = evening;
  const { house, crest } = near;
  const { from, long, down, tall } = TABLE;
  const m = TABLE.metre * k;
  const to = from + long * TABLE.metre;
  const y = horizon + (crest(930) + down) * k;
  const top = y - tall * m;
  const deep = 0.26 * m;
  const lamplit = (color: string, lit: number, open = 1) =>
    mix(
      paint(evening, color, y - 60 * k, { lit, open }),
      mix(color, "#ffb45e", 0.4),
      0.55 * strength,
    );
  const legs = [0.35, 2.5, 5.1, 7.25]
    .map((at) => `M${n(from + at * TABLE.metre)} ${n(top)}V${n(y)}`)
    .join("");
  const post = { x: from - 14, top: y - 3 * m };
  const end = {
    x: house.from + 0.1 * house.metre,
    y: house.foot - (house.eaves - 0.35) * house.metre,
  };
  const low = { x: (post.x + end.x) / 2, y: (post.top + end.y) / 2 + 1.5 * m };
  const on = (t: number): Point => ({
    x: post.x * (1 - t) ** 2 + low.x * 2 * t * (1 - t) + end.x * t ** 2,
    y: post.top * (1 - t) ** 2 + low.y * 2 * t * (1 - t) + end.y * t ** 2,
  });
  const bulbs = Array.from({ length: 7 }, (_, i) => {
    const p = on((i + 0.5) / 7);
    const glass = `<circle cx="${n(p.x)}" cy="${n(p.y + 1.4)}" r="1.5" fill="${paint(evening, "#f3ead6", y - 60, { lit: 0.6 })}"/>`;
    return (
      glass +
      light(
        evening,
        { x: p.x, y: p.y + 1.4 },
        { color: BULB, wide: 2.1, glow: 13 },
      )
    );
  }).join("");
  const guests = isOut
    ? [0.9, 2.1, 3.5, 4.6, 6.2]
        .map((at, i) =>
          person(
            evening,
            { x: from + at * TABLE.metre, y: y - 0.2 * m },
            {
              metre: m,
              tall: 1.62 + 0.16 * hash(i, 1, 9),
              seed: 40 + i * 3,
              step: 0,
            },
          ),
        )
        .join("")
    : "";
  const jugs = [0.7, 2.8, 4.1, 5.5, 7]
    .map((at, i) => {
      const x = from + at * TABLE.metre;
      const color = ["#ffd63f", "#f2719f", "#ffffff", "#6f86ee", "#ffd63f"][i];
      return `<path d="M${n(x)} ${n(top - 0.5 * deep)}v${n(-0.3 * m)}" stroke="${lamplit(i % 2 ? "#8fb4c8" : "#d8dde0", 0.5)}" stroke-width="${n(0.2 * m)}"/><path d="M${n(x - 0.14 * m)} ${n(top - 0.5 * deep - 0.42 * m)}h${n(0.28 * m)}" stroke="${lamplit("#5f8f3a", 0.4)}" stroke-width="${n(0.26 * m)}" stroke-linecap="round"/><path d="M${n(x - 0.12 * m)} ${n(top - 0.5 * deep - 0.5 * m)}h0m${n(0.24 * m)} 0h0" stroke="${lamplit(color, 0.7)}" stroke-width="${n(0.2 * m)}" stroke-linecap="round"/>`;
    })
    .join("");
  const wide = `H${n(to)}`;
  return (
    `<path d="M${n(from - 2)} ${n(y + 0.5)}H${n(to + 2)}" stroke="#16210f" stroke-opacity=".34" stroke-width="${n(0.3 * m)}" stroke-linecap="round"/>` +
    `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${guests}</g>` +
    `<path d="${legs}" stroke="${lamplit("#7a5c40", 0.3)}" stroke-width="${n(0.13 * m)}"/>` +
    `<path d="M${n(from)} ${n(top)}L${n(from + 0.2 * m)} ${n(top - deep)}H${n(to - 0.1 * m)}L${n(to)} ${n(top)}Z" fill="${lamplit("#ffffff", 0.8)}"/><path d="M${n(from)} ${n(top)}${wide}v${n(0.36 * m)}H${n(from)}Z" fill="${lamplit("#f3efe6", 0.25, 0.8)}"/>${jugs}` +
    `<path d="M${n(post.x)} ${n(y - 0.2 * m)}V${n(post.top)}" stroke="${lamplit("#8a6a4a", 0.4)}" stroke-width="${n(0.12 * m)}"/>` +
    `<path d="M${n(post.x)} ${n(post.top)}Q${n(low.x)} ${n(low.y)} ${n(end.x)} ${n(end.y)}" fill="none" stroke="${paint(evening, "#3c3a38", y - 60)}" stroke-width=".8"/>${bulbs}`
  );
}

/**
 * Midsummer in Finland and the Baltic countries: a great fire by the water, in
 * a night that does not get dark, and young birches beside the door.
 */
export const fire: Festive = {
  place: () => cove,
  draw(scene) {
    const { evening, isEve, isDry } = scene;
    const { hour } = evening;
    const isOut = isDry && isEve && (hour >= 15 || hour < 2);
    const state = { isBurnt: !isEve, isDry };
    return [
      { defs: glowOf(evening, "#ff9a4a") + fireOf(evening) },
      {
        over: scene.onNear(
          cove,
          (own, near) =>
            near.front +
            doorBirches(own, near) +
            drawLakeFire(own, near, state) +
            boat(own, near) +
            (isOut ? guests(own, near) : ""),
        ).land,
      },
    ];
  },
};

/** How far the fire lights up what is on our side of the water. */
const firelit = (evening: Evening, color: string, y: number, lit = 0.4) =>
  mix(
    paint(evening, color, y, { lit, open: 0.98 }),
    mix(color, "#ff9a45", 0.5),
    0.4 * burningAt(evening.hour).flames,
  );

/** Two young birches, cut and put on either side of the door. */
function doorBirches(evening: Evening, { door }: Cove): string {
  const { left, right, foot, metre: m } = door;
  const y = foot - 60;
  return [left, right]
    .map((x, side) => {
      const dots = Array.from({ length: 26 }, (_, i) => {
        const up = 0.7 + 1.9 * hash(i, 1, 61 + side);
        const half = 0.42 * Math.sin(Math.PI * clamp((up - 0.4) / 2.4, 0, 1));
        const at = x + (hash(i, 2, 61 + side) - 0.5) * 2 * half * m;
        return [`M${n(at)} ${n(foot - up * m)}h0`, i % 2] as const;
      });
      const leaves = ["#6f9c3a", "#a3c558"].map(
        (color, i) =>
          `<path d="${dots
            .filter(([, kind]) => kind === i)
            .map(([d]) => d)
            .join(
              "",
            )}" stroke="${firelit(evening, color, y, 0.2 + 0.3 * i)}" stroke-width="${n(0.3 * m)}"/>`,
      );
      return `<g fill="none" stroke-linecap="round"><path d="M${n(x)} ${n(foot)}V${n(foot - 1.7 * m)}" stroke="${firelit(evening, "#eeeae0", y)}" stroke-width="${n(0.1 * m)}"/>${leaves.join("")}</g>`;
    })
    .join("");
}

/** A rowing boat that is tied to the end of the pier. */
function boat(evening: Evening, { pier }: Cove): string {
  const { x, y, metre: m } = pier;
  const [left, right] = [x - 4.7 * m, x - 0.5 * m];
  const top = y - 0.12 * m;
  const long = right - left;
  const at = y - 60;
  const hull = `M${n(left)} ${n(top - 0.2 * m)}Q${n(left + 0.5 * long)} ${n(top + 0.22 * m)} ${n(right)} ${n(top - 0.08 * m)}L${n(right - 0.06 * long)} ${n(top + 0.52 * m)}H${n(left + 0.16 * long)}Q${n(left + 0.05 * long)} ${n(top + 0.36 * m)} ${n(left)} ${n(top - 0.2 * m)}Z`;
  const inside = `M${n(left)} ${n(top - 0.2 * m)}Q${n(left + 0.5 * long)} ${n(top - 0.3 * m)} ${n(right)} ${n(top - 0.08 * m)}Q${n(left + 0.5 * long)} ${n(top + 0.22 * m)} ${n(left)} ${n(top - 0.2 * m)}Z`;
  return `<path d="M${n(left + 0.1 * long)} ${n(top + 0.66 * m)}H${n(right - 0.04 * long)}" stroke="#0c1420" stroke-opacity=".4" stroke-width="${n(0.3 * m)}" stroke-linecap="round"/><path d="${hull}" fill="${firelit(evening, "#f2ede2", at, 0.45)}"/><path d="${inside}" fill="${firelit(evening, "#7d5638", at, 0.1)}"/><path d="M${n(left + 0.42 * long)} ${n(top - 0.12 * m)}l${n(0.03 * long)} ${n(0.18 * m)}M${n(left + 0.7 * long)} ${n(top - 0.14 * m)}l${n(0.02 * long)} ${n(0.18 * m)}" stroke="${firelit(evening, "#c9a878", at)}" stroke-width="${n(0.22 * m)}"/><path d="M${n(right)} ${n(top - 0.06 * m)}Q${n(right + 0.3 * m)} ${n(top + 0.2 * m)} ${n(x + 0.3 * m)} ${n(y - 0.7 * m)}" fill="none" stroke="${firelit(evening, "#d8cdb8", at)}" stroke-width=".7"/>`;
}

/** People who have come to see it: some on the pier, some on the grass. */
function guests(evening: Evening, { pier, door }: Cove): string {
  const { metre: m } = pier;
  const deck = pier.y - 0.62 * m;
  const seen = { ...evening, strength: burningAt(evening.hour).flames };
  const all = [
    [pier.x + 0.8 * m, deck, 1.76],
    [pier.x + 1.7 * m, deck, 1.66],
    [pier.x + 4.2 * m, deck, 1.2],
    [pier.x + 5.1 * m, deck, 1.7],
    [door.left - 0.6 * m, door.foot + 1.6 * m, 1.74],
    [door.left + 3.4 * m, door.foot + 1.9 * m, 1.68],
  ];
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${all
    .map(([x, y, tall], i) =>
      person(
        seen,
        { x, y },
        { metre: m, tall, seed: [1, 7, 4, 3, 2, 6][i] + 8 * i, step: 0.15 },
      ),
    )
    .join("")}</g>`;
}
