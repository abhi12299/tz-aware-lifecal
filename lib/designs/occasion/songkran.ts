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
import { isFree, type Point } from "./room";
import type { Festive, Layer } from "./scene";
import {
  bowl,
  bucket,
  garland,
  gun,
  onGun,
  SIZE,
  type Spot,
  tone,
} from "./watergear";
import {
  drawJets,
  drawSplash,
  HEAD,
  type Jet,
  jetsOf,
  keepsClear,
  turnOf,
} from "./waterjet";

/** People throw water from the morning on, until late in the evening. */
const FIRST = 8 * 60;
const LAST = 23 * 60;

/** Songkran and Thingyan: water guns, a silver bowl, and water in the air. */
export const songkran: Festive = {
  place: () => counter,
  draw(scene) {
    const { isDay, isDry, isFalling, minute } = scene;
    const isThrown = isDay && isDry && minute >= FIRST && minute < LAST;
    return [
      above(
        scene.onNear(counter, (own, near) =>
          drawThings(own, near, { isThrown, isWet: isDay || isFalling }),
        ),
      ),
    ];
  },
};

/** The shade behind the words would take the shine from water and plastic. */
const above = ({ land }: Layer): Layer => ({ over: land });

/** Coloured bulbs, as they hang everywhere on these evenings. */
const BULBS = ["#ff5fa2", "#ffc94d", "#4fd6ff", "#7be36b"];

/** How far the gun in the bucket is turned up, in degrees. */
const STEEP = 66;

function drawThings(
  evening: Evening,
  near: Counter,
  { isThrown, isWet }: { isThrown: boolean; isWet: boolean },
): string {
  const at = (right: number, up: number, away: number): Spot => {
    const [x, y] = project(near, right, up, away);
    return { x, y, metre: LENS / away };
  };
  const pail = { right: 0.89, up: SIZE.bucket.tall, away: 3.85 };
  const jets = isThrown ? jetsOf(evening, near, pail) : [];
  const orange = ["#ff6a13", "#1fa34a", "#5ec8ff", "#ffd21f"] as const;
  const pink = ["#f02d86", "#7a3fd0", "#8fe36b", "#ffb21f"] as const;
  // The one in the bucket stands up before the sky, so it needs room there.
  const taken = keepsClear(evening.taken, true);
  const inBucket = at(0.95, 0.12, 3.95);
  const hasRoom = [
    [59, -1],
    [46, 0],
    [36, 11],
    [24, -14],
    [8, -14],
  ].every(([along, down]) =>
    isFree(taken, onGun(inBucket, STEEP, along, down), 11),
  );
  const mouth = at(pail.right - 0.02, pail.up, pail.away);
  return (
    top(evening, near, at, isWet) +
    (hasRoom ? gun(evening, inBucket, { turn: STEEP }, [...pink]) : "") +
    drawJets(evening, near, jets) +
    pipe(evening, near, at, jets) +
    bucket(evening, at(pail.right, 0, pail.away)) +
    (jets.some((jet) => jet.isInBucket) ? drawSplash(evening, mouth) : "") +
    bowl(evening, at(0.27, 0, 3.7)) +
    gun(evening, at(1.03, 0, 3.4), {}, [...orange]) +
    garland(evening, at(0.21, 0, FRONT)) +
    bulbs(evening, near, at)
  );
}

type At = (right: number, up: number, away: number) => Spot;

const path = (points: Point[]) =>
  `M${points.map(({ x, y }) => `${n(x)} ${n(y)}`).join("L")}`;

/** The counter once more over the shade: its wet top, its edge and its tiles. */
function top(evening: Evening, near: Counter, at: At, isWet: boolean): string {
  const { uid, strength, spots, near: shade } = evening;
  const { up } = spots.lamp;
  const id = (name: string) => `${uid}${name}`;
  const [a, b, c, d] = [
    at(0, 0, BACK),
    at(2, 0, BACK),
    at(2, 0, FRONT),
    at(0, 0, FRONT),
  ];
  const lip = at(0, -LIP, FRONT);
  const end = near.horizon + 172 * near.k;
  const tile = tone(evening, "#27a3a8", 0.25 + 0.3 * up);
  const side = tone(evening, "#1d8a92", lightOn(evening, -1) * 0.6);
  const wet = tone(evening, "#8fdcdc", 0.55);
  const line = tone(evening, "#c9ece6", 0.4);
  const size = 0.145;
  const face = Array.from({ length: 9 }, (_, i) => at(i * size, 0, FRONT).x)
    .filter((x) => x < 1000)
    .map((x) => `M${n(x)} ${n(lip.y)}V${n(end)}`)
    .join("");
  const rows = [1, 2].map(
    (i) => `M${n(d.x)} ${n(at(0, -LIP - i * size, FRONT).y)}H1000`,
  );
  const joints =
    Array.from({ length: 11 }, (_, i) =>
      path([at(i * size, 0, BACK), at(i * size, 0, FRONT)]),
    ).join("") +
    [3.5, 3.72, 3.93]
      .map((away) => path([at(0, 0, away), at(2, 0, away)]))
      .join("");
  const fade = (name: string, color: string, open: number) =>
    `<linearGradient id="${id(name)}" gradientUnits="userSpaceOnUse" x1="0" y1="${n(lip.y)}" x2="0" y2="${n(end)}"><stop offset="0" stop-color="${color}" stop-opacity="${open}"/><stop offset=".35" stop-color="${color}" stop-opacity="${0.85 * open}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient>`;
  return (
    `<defs>${fade("tile", tile, 1)}${fade("joint", line, 0.5)}${fade("side", side, 1)}${fade("drip", "#ffffff", 0.7)}<linearGradient id="${id("wet")}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(wet, "#ffffff", 0.4 * (1 - strength))}"/><stop offset="1" stop-color="${mix(tile, wet, 0.5)}"/></linearGradient></defs>` +
    `<path d="M${n(a.x)} ${n(a.y)}L${n(d.x)} ${n(d.y)}V${n(end)}H${n(a.x)}Z" fill="url(#${id("side")})"/>` +
    `<path d="M${n(d.x)} ${n(d.y)}H1000V${n(end)}H${n(d.x)}Z" fill="url(#${id("tile")})"/>` +
    `<path d="${face}${rows.join("")}" stroke="url(#${id("joint")})" stroke-width="1.3" fill="none"/>` +
    `<path d="${path([a, b, c, d])}Z" fill="url(#${id("wet")})"/>` +
    `<path d="${joints}" stroke="${line}" stroke-opacity=".5" stroke-width=".9" fill="none"/>` +
    (isWet ? puddle(evening, at) : "") +
    `<path d="M${n(d.x)} ${n(d.y)}H1000V${n(lip.y)}H${n(d.x)}Z" fill="${tone(evening, "#f2ead9", 0.5)}"/>` +
    `<path d="M${n(d.x)} ${n(lip.y)}H1000v4H${n(d.x)}Z" fill="${shade}" fill-opacity=".3"/>` +
    (isWet ? drips(evening, at) : "")
  );
}

/** Water that stands on the counter. It shows the sky, and shines at its rim. */
function puddle(evening: Evening, at: At): string {
  const { strength, seed } = evening;
  const sky = mix("#f2fbff", "#5f86d6", strength);
  /** Its far or near rim, which wanders. */
  const rim = (away: number, by: number, salt: number) =>
    Array.from({ length: 15 }, (_, i) => {
      const end = Math.sin((i / 14) * Math.PI) ** 0.4;
      const wave = by * end * (0.35 + 0.65 * hash(i, salt, seed + 930));
      return at(0.05 + 0.075 * i, 0, away + wave);
    });
  const [far, close] = [rim(3.52, 0.36, 1), rim(3.52, -0.2, 2)];
  const glints = Array.from({ length: 12 }, (_, i) => {
    const [a, b, c] = [3, 4, 5].map((j) => hash(i, j, seed + 930));
    const p = at(0.08 + 0.98 * a, 0, 3.38 + 0.36 * b);
    return `M${n(p.x)} ${n(p.y)}h${n(6 + 16 * c)}`;
  });
  return `<path d="${path([...far, ...close.reverse()])}Z" fill="${sky}" fill-opacity="${n(0.5 - 0.25 * strength)}" stroke="#fff" stroke-opacity="${n(0.55 - 0.3 * strength)}" stroke-width=".9" stroke-linejoin="round"/><path d="${glints.join("")}" stroke="#fff" stroke-opacity="${n(0.9 - 0.45 * strength)}" stroke-width="1.5" stroke-linecap="round"/>`;
}

/** Water that runs over the edge, and drops that fall from it. */
function drips(evening: Evening, at: At): string {
  const color = mix("#ffffff", "#9fd0ff", evening.strength);
  const runs = [
    [0.08, 0.05, 0.11],
    [0.21, 0.085, 0],
    [0.33, 0.06, 0.15],
    [0.74, 0.075, 0.13],
    [0.87, 0.05, 0],
    [0.95, 0.09, 0.17],
  ];
  return runs
    .map(([right, long, drop]) => {
      const p = at(right, 0, FRONT);
      const m = p.metre;
      const bead = drop
        ? `<path d="M${n(p.x)} ${n(p.y + drop * m - 5)}q2.6 4.6 0 6.4q-2.6 -1.8 0 -6.4Z" fill="${color}" fill-opacity=".9"/>`
        : "";
      return `<path d="M${n(p.x - 3)} ${n(p.y)}q2 1 2 4V${n(p.y + long * m)}a1.7 1.7 0 0 0 3.4 0V${n(p.y + 4)}q0 -3 2 -4Z" fill="${color}" fill-opacity=".72"/>${bead}`;
    })
    .join("");
}

/** A blue water pipe that is strapped to the end of the counter. */
function pipe(evening: Evening, near: Counter, at: At, jets: Jet[]): string {
  const foot = at(HEAD.right, 0, HEAD.away);
  const head = at(HEAD.right, HEAD.up - 0.04, HEAD.away);
  const half = 0.02 * foot.metre;
  const end = near.horizon + 160 * near.k;
  const right = lightOn(evening, 1) > lightOn(evening, -1);
  const [blue, bright, dark] = [
    tone(evening, "#2377d8", 0.5),
    tone(evening, "#7fbcff", 0.8),
    tone(evening, "#164f9a", 0.2),
  ];
  const id = `${evening.uid}pipe`;
  const strap = (up: number) => {
    const { y } = at(HEAD.right, up, HEAD.away);
    return `<rect x="${n(foot.x - half - 2)}" y="${n(y)}" width="${n(2 * half + 9)}" height="4" rx="1.4" fill="${tone(evening, "#dfe5ea", 0.6)}"/>`;
  };
  const nozzle = (turn: number) =>
    `<g transform="translate(${n(head.x)} ${n(head.y + 5)}) rotate(${turn})"><rect x="-3.4" y="-17" width="6.8" height="17" fill="${blue}"/><path d="M-4.6 -15h9.2l-1.6 -9h-6Z" fill="${tone(evening, "#ffb21f", 0.7)}"/></g>`;
  return (
    `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${n(foot.y)}" x2="0" y2="${n(end)}"><stop offset=".3" stop-color="${blue}"/><stop offset="1" stop-color="${blue}" stop-opacity="0"/></linearGradient>` +
    `<rect x="${n(head.x - half)}" y="${n(head.y)}" width="${n(2 * half)}" height="${n(end - head.y)}" fill="url(#${id})"/>` +
    `<path d="M${n(head.x + (right ? 0.45 : -0.45) * half)} ${n(head.y)}V${n(foot.y + 12)}" stroke="${bright}" stroke-width="1.6"/>` +
    (jets.length ? jets.map((jet) => turnOf(near, jet)) : [-40])
      .map(nozzle)
      .join("") +
    `<circle cx="${n(head.x)}" cy="${n(head.y + 5)}" r="${n(half + 2.4)}" fill="${dark}"/><circle cx="${n(head.x - 0.6)}" cy="${n(head.y + 4)}" r="${n(half + 0.6)}" fill="${blue}"/>` +
    strap(-0.03) +
    strap(-0.13)
  );
}

/** Bulbs of many colours along the edge, which light all that is near them. */
function bulbs(evening: Evening, near: Counter, at: At): string {
  const { strength, uid } = evening;
  const hooks = [0.36, 0.67, 0.98];
  const sag = 0.07 * near.metre;
  const string: string[] = [];
  const lamps: string[] = [];
  const shine: string[] = [];
  hooks.slice(1).forEach((to, i) => {
    const [p, q] = [hooks[i], to].map((right) => at(right, -0.012, FRONT));
    string.push(
      `M${n(p.x)} ${n(p.y)}Q${n((p.x + q.x) / 2)} ${n(p.y + 2 * sag)} ${n(q.x)} ${n(q.y)}`,
    );
    for (let j = 0; j < 4; j++) {
      const t = (j + 0.5) / 4;
      const x = p.x + (q.x - p.x) * t;
      const y = p.y + 4 * sag * t * (1 - t) + 4;
      const which = (i * 4 + j) % BULBS.length;
      const color = BULBS[which];
      lamps.push(
        `<ellipse cx="${n(x)}" cy="${n(y)}" rx="3.3" ry="4.2" fill="${tone(evening, color, 0.5)}"/>`,
      );
      if (strength < 0.03) continue;
      const lit = `fill="url(#${uid}bulb${which})" fill-opacity="${n(strength)}"`;
      shine.push(
        `<ellipse cx="${n(500 + (x - 500) * 0.95)}" cy="${n(p.y - 8)}" rx="26" ry="8" ${lit}/>`,
      );
      lamps.push(
        `<circle cx="${n(x)}" cy="${n(y)}" r="30" ${lit}/><ellipse cx="${n(x)}" cy="${n(y)}" rx="3.6" ry="4.5" fill="${mix(color, "#ffffff", 0.45)}" fill-opacity="${n(strength)}"/>`,
      );
    }
  });
  const glows = BULBS.map(
    (color, i) =>
      `<radialGradient id="${uid}bulb${i}"><stop offset="0" stop-color="${color}" stop-opacity=".7"/><stop offset=".4" stop-color="${color}" stop-opacity=".24"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`,
  );
  return `${strength < 0.03 ? "" : `<defs>${glows.join("")}</defs>`}${shine.join("")}<path d="${string.join("")}" fill="none" stroke="${tone(evening, "#2b3a3c", 0.3)}" stroke-width="1.3"/>${lamps.join("")}`;
}
