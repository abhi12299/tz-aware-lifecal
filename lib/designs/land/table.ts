import { under } from "./light";
import {
  fill,
  LENS,
  NEAR_AIR,
  NEAR_SHADE,
  type Near,
  type NearPlace,
  type Words,
} from "./near";
import { type View, veilFor } from "./view";

/**
 * A small round table on our own terrace, one metre from us, with a pale cloth.
 * Things as small as a sweet can be seen on it.
 */
export interface Table extends Near {
  horizon: number;
  k: number;
}

/** How far below our eyes and away from us it is, and half its width, in metres. */
const DOWN = 0.1226;
const AWAY = 1.05;
const RADIUS = 0.196;
/** Where its middle is, across the picture. */
const MIDDLE = 858;
/** In how many steps we go round it. */
const STEPS = 48;

export const table: NearPlace<Table> = { busy: [694, 1000], draw: drawTable };

type Base = Pick<Table, "horizon" | "k">;
type Corner = [x: number, y: number];

/** A place on it, in metres to the right of its middle and toward us. */
export function onTable({ horizon, k }: Base, right: number, front: number) {
  const metre = LENS / AWAY;
  return {
    x: MIDDLE + right * metre,
    y: horizon + (DOWN + (front * DOWN) / AWAY) * metre * k,
    metre: metre * k,
  };
}

/** The edge of the cloth all around, from the left over the far side. */
export function edgeOf(base: Base): Corner[] {
  return Array.from({ length: STEPS }, (_, i) => {
    const turn = (i / STEPS) * 2 * Math.PI;
    const [right, back] = [-Math.cos(turn), Math.sin(turn)];
    const { x, y } = onTable(base, RADIUS * right, -RADIUS * back);
    return [x, y];
  });
}

/** The part of that edge on our side, from the left end to the right one. */
export function frontOf(base: Base): Corner[] {
  const edge = edgeOf(base);
  return Array.from(
    { length: STEPS / 2 + 1 },
    (_, i) => edge[(STEPS - i) % STEPS],
  );
}

const CLOTH: [number, number, number] = [226, 214, 192];

function drawTable(view: View, words: Words | null): Table {
  const { canvas, lamp, horizon, k } = view;
  const veil = veilFor(view, NEAR_AIR, 150);
  const base = { horizon, k };
  const front = frontOf(base);
  const bottom = (horizon / 0.665) * NEAR_SHADE[1] + 4;
  const last = front[front.length - 1];
  const side = under(CLOTH, lamp, 0.14 + 0.16 * lamp.up, 0.7);
  fill(
    canvas,
    [...front, [last[0] + 7, bottom], [front[0][0] - 7, bottom]],
    side,
    veil,
  );
  const top = under(CLOTH, lamp, 0.2 + 0.6 * lamp.up, 0.92);
  fill(canvas, edgeOf(base), top, veil);
  const near = onTable(base, 0, RADIUS);
  const far = onTable(base, 0, -RADIUS);
  return {
    ...base,
    from: front[0][0],
    to: 1010,
    foot: near.y,
    metre: near.metre,
    down: DOWN,
    high: { from: front[0][0], to: 1010, top: far.y },
    words,
  };
}
