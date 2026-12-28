import { hash } from "../land/canvas";
import {
  BACK,
  type Counter,
  counter,
  FRONT,
  LIP,
  project,
} from "../land/counter";
import { LENS } from "../land/near";
import { mix, n } from "../svg";
import type { Evening } from "./lights";
import { lightOn } from "./paint";
import type { Point } from "./room";
import type { Festive } from "./scene";
import {
  bowl,
  bucket,
  gun,
  inHour,
  SIZE,
  type Spot,
  type Tone,
} from "./watergear";
import {
  BULBS,
  drawJets,
  drawSplash,
  HEAD,
  type Jet,
  jetsOf,
  turnOf,
} from "./waterjet";

/** People throw water from the morning on, until late in the evening. */
const FIRST = 8 * 60;
const LAST = 23 * 60;

/** Songkran and Thingyan: a silver bowl, a water gun, and water in the air. */
export const songkran: Festive = {
  place: () => counter,
  draw(scene) {
    const { isDay, isDry, isFalling, minute } = scene;
    const isThrown = isDay && isDry && minute >= FIRST && minute < LAST;
    // Both layers show the same water, so it is only worked out once.
    let parts: Parts | null = null;
    const put = (draw: (parts: Parts) => string) =>
      scene.onNear(counter, (own, near) => {
        // What falls and is no rain is snow, and then no water stands there.
        parts ??= partsOf(own, near, isThrown, !isFalling || own.isRaining);
        return draw(parts);
      }).land;
    // The shade behind the words would make the things and the bulbs dull.
    return [{ land: put(drawCounter), over: put(drawThings) }];
  },
};

/** What all parts of the drawing need to know. */
interface Parts {
  evening: Evening;
  near: Counter;
  at: At;
  jets: Jet[];
  isWet: boolean;
}

type At = (right: number, up: number, away: number) => Spot;

/** Where the three things stand, in metres on the counter. */
const BOWL = { right: 0.345, away: 4.35 };
const BUCKET = { right: 1.36, away: 4.5 };
const GUN = { right: 0.735, away: 4.2, turn: 27 };

const MOUTH = { ...BUCKET, up: SIZE.bucket.tall };

function partsOf(
  evening: Evening,
  near: Counter,
  isThrown: boolean,
  isWet: boolean,
): Parts {
  const at: At = (right, up, away) => {
    const [x, y] = project(near, right, up, away);
    return { x, y, metre: LENS / away };
  };
  const jets = isThrown ? jetsOf(evening, near, MOUTH) : [];
  return { evening, near, at, jets, isWet };
}

const drawCounter = ({ evening, near, at, jets, isWet }: Parts) =>
  tiles(evening, at) +
  (isWet ? puddle(evening, inHour(evening), at) : "") +
  drawJets(evening, near, jets);

function drawThings({ evening, near, at, jets, isWet }: Parts): string {
  return (
    front(evening, at) +
    (isWet ? drips(inHour(evening), at) : "") +
    pipe(evening, near, at, jets) +
    bucket(evening, at(BUCKET.right, 0, BUCKET.away)) +
    bowl(evening, at(BOWL.right, 0, BOWL.away)) +
    gun(evening, at(GUN.right, 0, GUN.away), GUN.turn) +
    (jets.some((jet) => jet.isInBucket)
      ? drawSplash(evening, at(MOUTH.right, MOUTH.up, MOUTH.away))
      : "") +
    bulbs(evening, near, at)
  );
}

const path = (points: Point[]) =>
  `M${points.map(({ x, y }) => `${n(x)} ${n(y)}`).join("L")}`;

/** How wide a tile is, in metres. */
const TILE = 0.145;

/** The joints between the tiles on top. */
function tiles(evening: Evening, at: At): string {
  const joints =
    Array.from({ length: 11 }, (_, i) =>
      path([at(i * TILE, 0, BACK), at(i * TILE, 0, FRONT)]),
    ).join("") +
    [4.14, 4.4, 4.66]
      .map((away) => path([at(0, 0, away), at(2, 0, away)]))
      .join("");
  return `<path d="${joints}" stroke="${inHour(evening)("#e4f0ea", 0.5)}" stroke-opacity=".5" stroke-width=".8" fill="none"/>`;
}

/**
 * The front once more, thinly over the shade, so that its tiles can be seen. It
 * is gone before the words begin, and after dark only the bulbs light it.
 */
function front(evening: Evening, at: At): string {
  const { uid, strength, k } = evening;
  const tone = inHour(evening);
  const [edge, lip] = [at(0, 0, FRONT), at(0, -LIP, FRONT)];
  const end = lip.y + 56 * k;
  const share = 0.62 * (1 - 0.75 * strength);
  const fade = (name: string, color: string, open: number) =>
    `<linearGradient id="${uid}${name}" gradientUnits="userSpaceOnUse" x1="0" y1="${n(lip.y)}" x2="0" y2="${n(end)}"><stop offset="0" stop-color="${color}" stop-opacity="${n(open)}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient>`;
  const upright = Array.from({ length: 8 }, (_, i) => {
    const { x } = at((i + 1) * TILE, 0, FRONT);
    return `M${n(x)} ${n(lip.y)}V${n(end)}`;
  });
  const joints = `${upright.join("")}M${n(lip.x)} ${n(at(0, -LIP - TILE, FRONT).y)}H1000`;
  return (
    fade("tile", tone("#68b8b8", 0.35), share) +
    fade("joint", tone("#e4f0ea", 0.5), 0.8 * share) +
    `<path d="M${n(lip.x)} ${n(lip.y)}H1000V${n(end)}H${n(lip.x)}Z" fill="url(#${uid}tile)"/>` +
    `<path d="${joints}" stroke="url(#${uid}joint)" stroke-width="1.1" fill="none"/>` +
    `<path d="M${n(edge.x)} ${n(edge.y)}H1000V${n(lip.y)}H${n(edge.x)}Z" fill="${tone("#f6eee0", 0.5)}" fill-opacity="${n(share)}"/>`
  );
}

/** Water that stands on the counter. It shows the sky, and shines at its rim. */
function puddle(evening: Evening, tone: Tone, at: At): string {
  const { seed, air } = evening;
  /** Its far or near rim, which wanders. */
  const rim = (away: number, by: number, salt: number) =>
    Array.from({ length: 15 }, (_, i) => {
      const end = Math.sin((i / 14) * Math.PI) ** 0.4;
      const wave = by * end * (0.35 + 0.65 * hash(i, salt, seed + 930));
      return at(0.06 + 0.085 * i, 0, away + wave);
    });
  const [far, close] = [rim(4.16, 0.42, 1), rim(4.16, -0.22, 2)];
  const glints = Array.from({ length: 9 }, (_, i) => {
    const [a, b, c] = [3, 4, 5].map((j) => hash(i, j, seed + 930));
    const p = at(0.1 + 1.1 * a, 0, 4 + 0.4 * b);
    return `M${n(p.x)} ${n(p.y)}h${n(5 + 13 * c)}`;
  });
  const white = tone("#ffffff", 0.9);
  return `<path d="${path([...far, ...close.reverse()])}Z" fill="${mix(air, white, 0.3)}" fill-opacity=".42" stroke="${white}" stroke-opacity=".45" stroke-width=".8" stroke-linejoin="round"/><path d="${glints.join("")}" stroke="${white}" stroke-opacity=".8" stroke-width="1.3" stroke-linecap="round"/>`;
}

/** Water that runs over the edge, and drops that fall from it. */
function drips(tone: Tone, at: At): string {
  const color = tone("#eef8fb", 0.75);
  const runs = [
    [0.13, 0.06, 0.13],
    [0.52, 0.09, 0],
    [0.8, 0.05, 0.12],
    [1.09, 0.08, 0.15],
  ];
  return runs
    .map(([right, long, drop]) => {
      const { x, y, metre } = at(right, 0, FRONT);
      const bead = drop
        ? `<path d="M${n(x)} ${n(y + drop * metre - 4)}q2.1 3.8 0 5.2q-2.1 -1.4 0 -5.2Z" fill="${color}" fill-opacity=".85"/>`
        : "";
      return `<path d="M${n(x - 2.6)} ${n(y)}q1.6 1 1.6 3.4V${n(y + long * metre)}a1.4 1.4 0 0 0 2.8 0V${n(y + 3.4)}q0 -2.4 1.6 -3.4Z" fill="${color}" fill-opacity=".6"/>${bead}`;
    })
    .join("");
}

/** A blue water pipe that is strapped to the end of the counter. */
function pipe(evening: Evening, near: Counter, at: At, jets: Jet[]): string {
  const tone = inHour(evening);
  const foot = at(HEAD.right, 0, HEAD.away);
  const head = at(HEAD.right, HEAD.up - 0.04, HEAD.away);
  const half = 0.019 * foot.metre;
  const end = near.horizon + 150 * near.k;
  const [right, left] = [lightOn(evening, 1), lightOn(evening, -1)];
  const blue = tone("#4a8ccb", lightOn(evening, 0));
  const id = `${evening.uid}pipe`;
  const strap = (up: number) => {
    const { y } = at(HEAD.right, up, HEAD.away);
    return `<rect x="${n(foot.x - half - 1.6)}" y="${n(y)}" width="${n(2 * half + 8)}" height="3.2" rx="1.2" fill="${tone("#d5dadd", 0.4)}"/>`;
  };
  const nozzle = (turn: number) =>
    `<g transform="translate(${n(head.x)} ${n(head.y + 4)}) rotate(${n(turn)})"><path d="M-2.9 -13h5.8v13h-5.8Z" fill="${blue}"/><path d="M-3.9 -12h7.8l-1.4 -7.4h-5Z" fill="${tone("#f3c13d", 0.5)}"/></g>`;
  const turns = jets.length ? jets.map((jet) => turnOf(near, jet)) : [-40];
  return (
    `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${n(foot.y)}" x2="0" y2="${n(end)}"><stop offset=".1" stop-color="${blue}"/><stop offset="1" stop-color="${blue}" stop-opacity="0"/></linearGradient>` +
    `<path d="M${n(head.x - half)} ${n(head.y)}h${n(2 * half)}V${n(end)}h${n(-2 * half)}Z" fill="url(#${id})"/>` +
    `<path d="M${n(head.x + (right > left ? 0.5 : -0.5) * half)} ${n(head.y)}V${n(foot.y + 8)}" stroke="${tone("#a9cdec", Math.max(right, left))}" stroke-width="1.4"/>` +
    turns.map(nozzle).join("") +
    `<circle cx="${n(head.x)}" cy="${n(head.y + 4)}" r="${n(half + 1.4)}" fill="${tone("#3a76b0", 0.4)}"/>` +
    strap(-0.05) +
    strap(-0.15)
  );
}

/** Bulbs of many colours along the edge, which light all that is near them. */
function bulbs(evening: Evening, near: Counter, at: At): string {
  const { strength, uid } = evening;
  const tone = inHour(evening);
  const hooks = [0.05, 0.43, 0.81, 1.19];
  const sag = 0.06 * near.metre;
  const string: string[] = [];
  const lamps: string[] = [];
  const shine: string[] = [];
  hooks.slice(1).forEach((to, i) => {
    const [p, q] = [hooks[i], to].map((right) => at(right, -0.012, FRONT));
    string.push(
      `M${n(p.x)} ${n(p.y)}Q${n((p.x + q.x) / 2)} ${n(p.y + 2 * sag)} ${n(q.x)} ${n(q.y)}`,
    );
    for (let j = 0; j < 3; j++) {
      const t = (j + 0.5) / 3;
      const x = p.x + (q.x - p.x) * t;
      const y = p.y + 4 * sag * t * (1 - t) + 3.4;
      const which = (i * 3 + j) % BULBS.length;
      const color = BULBS[which];
      lamps.push(
        `<ellipse cx="${n(x)}" cy="${n(y)}" rx="2.7" ry="3.5" fill="${tone(color, 0.4)}"/>`,
      );
      if (strength < 0.03) continue;
      const lit = `fill="url(#${uid}bulb${which})" fill-opacity="${n(strength)}"`;
      shine.push(
        `<ellipse cx="${n(500 + (x - 500) * 0.95)}" cy="${n(p.y - 8)}" rx="27" ry="8" ${lit}/>`,
      );
      lamps.push(
        `<circle cx="${n(x)}" cy="${n(y)}" r="27" ${lit}/><ellipse cx="${n(x)}" cy="${n(y)}" rx="2.8" ry="3.6" fill="${mix(color, "#fff6e4", 0.5)}" fill-opacity="${n(strength)}"/>`,
      );
    }
  });
  const glows = BULBS.map(
    (color, i) =>
      `<radialGradient id="${uid}bulb${i}"><stop offset="0" stop-color="${color}" stop-opacity=".55"/><stop offset=".4" stop-color="${color}" stop-opacity=".2"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`,
  );
  return `${strength < 0.03 ? "" : glows.join("")}${shine.join("")}<path d="${string.join("")}" fill="none" stroke="${tone("#46595b", 0.3)}" stroke-width="1.1"/>${lamps.join("")}`;
}
