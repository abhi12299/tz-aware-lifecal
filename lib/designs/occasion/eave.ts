import { hash } from "../land/canvas";
import { LENS } from "../land/near";
import type { Roof } from "../land/roof";
import { mix, n } from "../svg";
import {
  type Along,
  type Carp,
  clothOf,
  drawCarp,
  halfAt,
  outlineOf,
  span,
  spot,
} from "./carp";
import { type Evening, light } from "./lights";
import { paint } from "./paint";
import type { Point } from "./room";

/**
 * Where the carps are when something falls: dry under the eave of the house next
 * door, each on two cords beside its door. All is drawn as if it was on the right.
 */

/** Sizes in metres. */
const SIZE = {
  /** The eave: how far it reaches out, how high both edges are, how thick. */
  eave: { out: 0.85, back: 2.36, front: 2.17, thick: 0.1 },
  /** How far before the wall the carps hang. */
  out: 0.5,
  /** The first cord is that far left of the door. */
  gap: 0.34,
  cord: 0.022,
  lamp: 0.09,
};

/** Smaller ones than on the pole, and how far below the eave they hang. */
type Hung = Carp & { down: number };
const LONG = [2.2, 1.8, 1.4];
const DOWN = [0.4, 0.99, 1.47];

/** A place so many metres from the left end of the wall, up and before it. */
type Place = (across: number, up: number, out: number) => Point;

/** A carp between two cords sinks a little in its middle. */
function sling(head: Point, long: number, tilt: number): Along {
  return (at, side) => {
    const slope = tilt + 0.14 * (1 - 2 * at);
    const y = head.y + (tilt * at + 0.14 * at * (1 - at)) * long;
    return {
      x: head.x - at * long + slope * side * long,
      y: y + side * long,
    };
  };
}

export function drawEave(evening: Evening, roof: Roof, carps: Carp[]): string {
  const { horizon, k, strength, hour, seed, isRaining } = evening;
  const { room } = roof;
  const { metre } = room;
  const far = (LENS * k) / metre;
  const at: Place = (across, up, out) => {
    const share = far / (far - out);
    return {
      x: 500 + (room.from + across * metre - 500) * share,
      y: horizon + (room.foot - up * metre - horizon) * share,
    };
  };
  const { eave } = SIZE;
  const wide = (room.to - room.from) / metre;
  const door = (room.door.from - room.from) / metre;
  const swing = 0.03 + 0.05 * hash(Math.floor(hour), 5, seed + 813);
  const hung: Hung[] = carps.map((carp, i) => ({
    ...carp,
    long: LONG[i],
    down: DOWN[i],
  }));
  const lines = hung.map((carp, i) => {
    const head = at(
      door - SIZE.gap - swing * carp.down,
      eave.front - carp.down,
      SIZE.out,
    );
    const size = carp.long * metre;
    return { carp, size, along: sling(head, size, 0.02 * (i - 1)) };
  });
  const under = at(0, eave.front, eave.out).y;

  // In the daylight of a wet day shadows are soft. After dark the lamp by the
  // door throws them away from it.
  const shade = (aside: number, down: number, share: number) =>
    share < 0.02
      ? ""
      : `<path d="${lines
          .map(({ along }) =>
            outlineOf((t, side) => {
              const p = along(t, side);
              return { x: p.x + aside * metre, y: p.y + down * metre };
            }),
          )
          .join("")}" fill="#1a1a28" fill-opacity="${n(share)}"/>`;
  const shadows =
    shade(0.02, 0.13, 0.22 * (1 - strength)) +
    shade(-0.13, 0.08, 0.34 * strength);

  const cord = clothOf(evening, under)("#57504a", 0.55);
  const cords = lines
    .flatMap(({ along, carp }) =>
      [0, 0.9].map((t) => {
        const p = along(t, -halfAt(t));
        const up = { x: p.x + swing * carp.down * metre, y: under };
        return `M${spot(up)}L${spot(p)}`;
      }),
    )
    .join("");
  return (
    drawShade(evening, roof, at) +
    shadows +
    `<path d="${cords}" fill="none" stroke="${cord}" stroke-width="${n(SIZE.cord * metre)}"/>` +
    [...lines]
      .reverse()
      .map(({ along, size, carp }) =>
        drawCarp(evening, along, size, carp, clothOf(evening, room.top)),
      )
      .join("") +
    drawCanopy(evening, at, wide) +
    (strength > 0 ? drawLamp(evening, at, door, metre) : "") +
    (isRaining ? drawDrips(evening, at, wide, metre) : "")
  );
}

/** A bare bulb on a short wire, between the carps and the door. */
function drawLamp(
  evening: Evening,
  at: Place,
  door: number,
  metre: number,
): string {
  const { front } = SIZE.eave;
  const [wire, bulb] = [0, 0.16].map((down) =>
    at(door - 0.09, front - down, 0.4),
  );
  return (
    `<path d="M${spot(wire)}L${spot(bulb)}" stroke="#3a2a24" stroke-width="${n(0.03 * metre)}"/>` +
    light(evening, bulb, {
      ...{ color: "#ffe9bd", wide: (SIZE.lamp / 2) * metre },
      glow: 0.6 * metre,
    })
  );
}

/** The wall right under the eave has less of the daylight. */
function drawShade({ strength }: Evening, { room }: Roof, at: Place): string {
  const top = at(0, SIZE.eave.back, 0).y;
  return `<path d="M${n(room.from)} ${n(top)}H${n(room.to)}v${n(0.42 * room.metre)}H${n(room.from)}Z" fill="#1a1a28" fill-opacity="${n(0.13 * (1 - strength))}"/>`;
}

/** A small roof on two brackets over the door and the wall beside it. */
function drawCanopy(evening: Evening, at: Place, wide: number): string {
  const { eave } = SIZE;
  const { strength, isRaining } = evening;
  const [a, b] = [-0.1, wide + 0.1];
  const [backLeft, backRight] = [at(a, eave.back, 0), at(b, eave.back, 0)];
  const front = [at(a, eave.front, eave.out), at(b, eave.front, eave.out)];
  const upper = [a, b].map((x) => at(x, eave.front + eave.thick, eave.out));
  const tone = (color: string, lit: number) =>
    mix(
      paint(evening, color, front[0].y, { lit }),
      mix(color, "#2a1c18", 0.45),
      0.6 * strength,
    );
  // When it is not raining, what falls is snow, and it stays on the eave.
  const cover = isRaining ? tone("#6d747c", 0.6) : tone("#e9eef6", 0.7);
  const ribs = isRaining
    ? span(a + 0.3, b - 0.3, 12)
        .map(
          (x) =>
            `M${spot(at(x, eave.back, 0))}L${spot(at(x, eave.front + eave.thick, eave.out))}`,
        )
        .join("")
    : "";
  const brackets = [0.05, wide - 0.05]
    .map(
      (x) =>
        `M${spot(at(x, eave.back - 0.62, 0))}L${spot(at(x, eave.front, 0.7 * eave.out))}`,
    )
    .join("");
  return (
    `<path d="${brackets}" fill="none" stroke="${tone("#5a4a3e", 0.3)}" stroke-width="1.8"/>` +
    `<path d="M${spot(backLeft)}L${spot(backRight)}L${spot(upper[1])}L${spot(upper[0])}Z" fill="${cover}"/>` +
    `<path d="${ribs}" stroke="${tone("#4a5058", 0.4)}" stroke-width=".6"/>` +
    `<path d="M${spot(upper[0])}L${spot(upper[1])}L${spot(front[1])}L${spot(front[0])}Z" fill="${tone("#7a6350", 0.4)}"/>`
  );
}

/** Drops that fall from the edge of the eave. */
function drawDrips(
  evening: Evening,
  at: Place,
  wide: number,
  metre: number,
): string {
  const { seed, hour, strength, air } = evening;
  const drops = Array.from({ length: 6 }, (_, i) => {
    const pick = (salt: number) => hash(i, salt, seed + Math.floor(hour) + 814);
    const across = ((i + 0.2 + 0.6 * pick(1)) / 6) * wide;
    const { x, y } = at(across, SIZE.eave.front - 0.1 - 1.7 * pick(2), 0.85);
    return `M${n(x)} ${n(y)}v${n((0.05 + 0.05 * pick(3)) * metre)}`;
  }).join("");
  return `<path d="${drops}" fill="none" stroke="${mix(mix(air, "#ffffff", 0.35), "#e8c79c", 0.5 * strength)}" stroke-width=".7" stroke-opacity=".6"/>`;
}
