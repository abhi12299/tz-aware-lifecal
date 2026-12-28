import { hash } from "../land/canvas";
import { LENS } from "../land/near";
import { ease } from "../noise";
import { mix, n } from "../svg";
import type { Evening } from "./lights";
import { lightOn, paint } from "./paint";

/** How high our eyes are above the water, in metres. */
const EYES = 17;

/**
 * The boats of a race, each on its own lane. `down` is in units of the design
 * below the horizon, and says how far off it is and so how big: the nearest is
 * 139 metres away, where 12 metres are 75 units long.
 */
const LANES = [
  { down: 75, behind: 104, color: "#e6dfcf" },
  { down: 90, behind: 56, color: "#dda033" },
  { down: 106, behind: 0, color: "#cf3a28" },
];

/** How wide the water is that they are on, and room around words, in units. */
const COURSE = 206;
const GAP = 10;

/** In metres. `deep` is how far down its mirror image goes. */
const BOAT = { long: 12, crew: 9, deep: 0.75 };

interface Course {
  from: number;
  /** How much closer to the horizon than usual they are, as a share. */
  share: number;
}

/**
 * Where they race: away from the wall and the beach, and beside the words if
 * there is room. If not, it is above them, which is a little farther away.
 */
function courseOf({ spots, horizon, k }: Evening): Course | null {
  const { sea, near } = spots;
  if (!sea) return null;
  let { from, to } = sea;
  if (near) {
    // The wall close to us hides one side.
    const edge = near.near.from - 24;
    if (near.isFlipped) from = Math.max(from, 1000 - edge);
    else to = Math.min(to, edge);
  }
  const put = (a: number, b: number, share = 1) => {
    const spare = b - a - COURSE;
    if (spare < 0) return null;
    return { from: a + (near?.isFlipped ? 0.3 : 0.7) * spare, share };
  };
  const words = near?.near.words;
  if (!words) return put(from, to);
  const most = (words.top - GAP - horizon) / (1 + BOAT.deep / EYES);
  return (
    put(Math.max(from, words.right + GAP), to) ??
    put(from, Math.min(to, 1000 - words.right - GAP)) ??
    put(from, to, Math.min(1, most / (LANES[2].down * k)))
  );
}

/** Dragon boats race on the water before us. */
export function drawRace(evening: Evening): string {
  const { horizon, k } = evening;
  const course = courseOf(evening);
  if (!course) return "";
  return LANES.map(({ down, behind, color }, lane) => {
    const far = down * course.share * k;
    const x = course.from + 10 + behind;
    return boat(evening, {
      x,
      y: horizon + far,
      metre: far / EYES,
      color,
      lane,
    });
  }).join("");
}

/** One boat with the people in it. It goes to the left. */
function boat(
  evening: Evening,
  {
    x,
    y,
    metre,
    color,
    lane,
  }: { x: number; y: number; metre: number; color: string; lane: number },
): string {
  const { air, haze, near, seed, horizon, k } = evening;
  const away = LENS / metre;
  const veil = 1 - Math.exp(-(away / 900) * (1 + 3 * haze));
  // Low down, the water goes into the shade that the words stand on. They go
  // into it only in part, or nobody would see them.
  const shade = 0.12 + 0.3 * ease(50 * k, 115 * k, y - horizon);
  const tone = (from: string, lit = 1) =>
    mix(
      mix(
        paint(evening, from, horizon, { lit: lit * lightOn(evening, 0) }),
        air,
        veil,
      ),
      near,
      shade,
    );
  const at = (across: number, up: number) =>
    `${n(x + across * metre)} ${n(y - up * metre)}`;
  const hull = `<path d="M${at(0.5, 0.55)}Q${at(6, 0.35)} ${at(11.6, 0.6)}Q${at(11.4, 0.05)} ${at(10.4, -0.05)}H${n(x + 1.5 * metre)}Q${at(0.7, 0.05)} ${at(0.5, 0.55)}Z" fill="${tone(color)}"/>`;
  const gold = tone("#f2b04a", 1.4);
  // A head with its mouth open and a horn, and a tail that curls up.
  const head = `M${at(1.05, 0.45)}Q${at(0.6, 0.8)} ${at(0.62, 1.12)}L${at(-0.2, 1)}L${at(0.42, 1.32)}L${at(-0.45, 1.42)}Q${at(-0.35, 1.78)} ${at(0.15, 1.72)}L${at(0.5, 1.9)}L${at(1.25, 2.3)}L${at(0.98, 1.7)}Q${at(1, 1)} ${at(1.75, 0.45)}Z`;
  const tail = `M${at(10.9, 0.5)}Q${at(11.9, 0.9)} ${at(11.5, 1.95)}L${at(12, 1.6)}L${at(12.35, 1.95)}Q${at(12.6, 1.1)} ${at(11.8, 0.4)}Z`;
  const ends = `<path d="${head}${tail}" fill="${gold}"/>`;
  const dark = tone("#3a3340");
  const shirt = mix(tone(color, 1.2), tone("#f1e6d2"), 0.55);
  const people: string[] = [];
  const oars: string[] = [];
  const splash: string[] = [];
  for (let i = 0; i < BOAT.crew; i++) {
    const seat = 3.1 + 0.85 * i;
    const lean = 0.3 + 0.08 * hash(i, lane, seed);
    people.push(
      `M${at(seat - 0.2, 0.4)}L${at(seat - lean - 0.2, 1.02)}H${n(x + (seat - lean + 0.22) * metre)}L${at(seat + 0.28, 0.4)}Z`,
    );
    oars.push(`M${at(seat - 0.35, 0.95)}L${at(seat - 0.75, -0.2)}`);
    splash.push(`M${at(seat - 1, -0.2)}h${n(0.5 * metre)}`);
  }
  const heads = Array.from({ length: BOAT.crew }, (_, i) => {
    const seat = 3.1 + 0.85 * i;
    return `<circle cx="${n(x + (seat - 0.36) * metre)}" cy="${n(y - 1.2 * metre)}" r="${n(0.17 * metre)}"/>`;
  }).join("");
  // One beats the drum in front, and one steers, standing at the back.
  const drum = `<path d="M${at(1.9, 0.4)}V${n(y - 0.95 * metre)}H${n(x + 2.4 * metre)}V${n(y - 0.4 * metre)}Z" fill="${tone("#a82a22")}"/>`;
  const steerer = `<path d="M${at(10.5, 0.5)}L${at(10.55, 1.75)}H${n(x + 10.95 * metre)}L${at(11, 0.5)}Z" fill="${shirt}"/><path d="M${at(10.6, 1.3)}L${at(12.6, -0.15)}" stroke="${dark}" stroke-width="${n(0.12 * metre)}"/>`;
  const foam = mix(tone("#ffffff", 1.3), air, 0.2);
  // The wake is long and thin, and breaks up behind the boat.
  const bits = Array.from({ length: 7 }, (_, i) => {
    const back = 11.6 + 1.1 * i + 0.6 * hash(i, lane + 5, seed);
    const down = -0.1 - 0.4 * hash(i, lane + 9, seed);
    return `M${at(back, down)}h${n((0.9 - 0.08 * i) * metre)}`;
  }).join("");
  const wake =
    `<path d="M${at(1.2, -0.1)}Q${at(9, -0.35)} ${at(17.5, -0.75)}M${at(11, -0.05)}Q${at(14, 0)} ${at(19, 0.12)}M${at(-0.1, -0.05)}L${at(1.6, -0.12)}" fill="none" stroke="${foam}" stroke-width="${n(0.13 * metre)}" stroke-linecap="round" stroke-opacity=".45"/>` +
    `<path d="${bits}" stroke="${foam}" stroke-width="${n(0.18 * metre)}" stroke-linecap="round" stroke-opacity=".6"/>`;
  const mirror = `<path d="M${at(0.6, -0.05)}H${n(x + 11.4 * metre)}L${at(10.6, -0.75)}H${n(x + 1.6 * metre)}Z" fill="${tone("#1c3440", 0.4)}" fill-opacity=".45"/>`;
  return (
    mirror +
    wake +
    `<path d="${people.join("")}" fill="${shirt}"/>` +
    `<g fill="${dark}">${heads}<circle cx="${n(x + 10.72 * metre)}" cy="${n(y - 1.92 * metre)}" r="${n(0.17 * metre)}"/><circle cx="${n(x + 2.55 * metre)}" cy="${n(y - 1.3 * metre)}" r="${n(0.17 * metre)}"/></g>` +
    drum +
    steerer +
    ends +
    hull +
    `<path d="${oars.join("")}" stroke="${gold}" stroke-width="${n(0.11 * metre)}"/>` +
    `<path d="${splash.join("")}" stroke="${foam}" stroke-width="${n(0.14 * metre)}" stroke-linecap="round" stroke-opacity=".8"/>`
  );
}
