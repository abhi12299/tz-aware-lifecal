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
 * below the horizon, and says how far off it is and so how big.
 */
const LANES = [
  { down: 50, ahead: 0.42, color: "#e6dfcf" },
  { down: 65, ahead: 0.74, color: "#dda033" },
  { down: 85, ahead: 0.16, color: "#cf3a28" },
];

/** How wide the water is that they are on, in units. */
const COURSE = 230;

/** In metres. */
const BOAT = { long: 12, crew: 9 };

/** Dragon boats race on the water before us, away from the wall and the beach. */
export function drawRace(evening: Evening): string {
  const { spots, horizon, k } = evening;
  const { sea, near, landmark } = spots;
  if (!sea) return "";
  let { from, to } = sea;
  // The wall close to us hides one side.
  if (near) {
    const edge = near.near.from - 24;
    if (near.isFlipped) from = Math.max(from, 1000 - edge);
    else to = Math.min(to, edge);
  }
  // They keep together, or it would be no race.
  const spare = Math.max(0, to - from - COURSE);
  from += (near?.isFlipped ? 0.25 : 0.75) * spare;
  to = Math.min(to, from + COURSE);
  // Leaves what stands out in the water alone.
  const bottom = landmark ? landmark.foot + 6 : horizon;
  return LANES.map(({ down, ahead, color }, i) => {
    const y = horizon + down * k;
    const metre = down / EYES;
    const long = BOAT.long * metre;
    const left = from + 16 + ahead * (to - from - long - 32);
    if (to - from < 1.6 * long || y - 2 * metre < bottom) return "";
    return boat(evening, { x: left, y, metre, color, lane: i });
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
  // Low down, all of the land goes into the shade that the words stand on.
  const shade = ease(0.688, 0.722, y / (horizon / 0.665));
  const tone = (from: string, lit = 1) =>
    mix(
      mix(
        paint(evening, from, horizon, { lit: lit * lightOn(evening, 0) }),
        air,
        veil,
      ),
      near,
      0.45 * shade,
    );
  const at = (across: number, up: number) =>
    `${n(x + across * metre)} ${n(y - up * metre * k)}`;
  const hull = `<path d="M${at(0.5, 0.55)}Q${at(6, 0.35)} ${at(11.6, 0.6)}Q${at(11.4, 0.05)} ${at(10.4, -0.05)}H${n(x + 1.5 * metre)}Q${at(0.7, 0.05)} ${at(0.5, 0.55)}Z" fill="${tone(color)}"/>`;
  const gold = tone("#e8bd55", 1.3);
  const ends = `<path d="M${at(1.1, 0.5)}Q${at(0.5, 0.9)} ${at(0.5, 1.3)}L${at(-0.3, 1.2)}L${at(-0.1, 1.55)}Q${at(0.5, 1.9)} ${at(1.1, 1.75)}Q${at(1, 1)} ${at(1.7, 0.45)}ZM${at(11, 0.5)}Q${at(11.9, 0.9)} ${at(11.7, 1.7)}Q${at(12.6, 1.2)} ${at(11.8, 0.4)}Z" fill="${gold}"/>`;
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
    return `<circle cx="${n(x + (seat - 0.36) * metre)}" cy="${n(y - 1.2 * metre * k)}" r="${n(0.17 * metre)}"/>`;
  }).join("");
  // One beats the drum in front, and one steers, standing at the back.
  const drum = `<path d="M${at(1.9, 0.4)}V${n(y - 0.95 * metre * k)}H${n(x + 2.4 * metre)}V${n(y - 0.4 * metre * k)}Z" fill="${tone("#a82a22")}"/>`;
  const steerer = `<path d="M${at(10.5, 0.5)}L${at(10.55, 1.75)}H${n(x + 10.95 * metre)}L${at(11, 0.5)}Z" fill="${shirt}"/><path d="M${at(10.6, 1.3)}L${at(12.6, -0.15)}" stroke="${dark}" stroke-width="${n(0.12 * metre)}"/>`;
  const foam = mix(tone("#ffffff", 1.3), air, 0.2);
  const wake = `<path d="M${at(1.2, -0.1)}Q${at(9, -0.35)} ${at(17.5, -0.75)}M${at(11, -0.05)}Q${at(14, 0)} ${at(19, 0.12)}M${at(0.2, -0.05)}L${at(1.6, -0.12)}" fill="none" stroke="${foam}" stroke-width="${n(0.16 * metre)}" stroke-linecap="round" stroke-opacity=".5"/>`;
  const mirror = `<path d="M${at(0.6, -0.05)}H${n(x + 11.4 * metre)}L${at(10.6, -0.75)}H${n(x + 1.6 * metre)}Z" fill="${tone("#1c3440", 0.4)}" fill-opacity=".45"/>`;
  return (
    mirror +
    wake +
    `<path d="${people.join("")}" fill="${shirt}"/>` +
    `<g fill="${dark}">${heads}<circle cx="${n(x + 10.72 * metre)}" cy="${n(y - 1.92 * metre * k)}" r="${n(0.17 * metre)}"/><circle cx="${n(x + 2.55 * metre)}" cy="${n(y - 1.3 * metre * k)}" r="${n(0.17 * metre)}"/></g>` +
    drum +
    steerer +
    ends +
    hull +
    `<path d="${oars.join("")}" stroke="${gold}" stroke-width="${n(0.11 * metre)}"/>` +
    `<path d="${splash.join("")}" stroke="${foam}" stroke-width="${n(0.14 * metre)}" stroke-linecap="round" stroke-opacity=".8"/>`
  );
}
