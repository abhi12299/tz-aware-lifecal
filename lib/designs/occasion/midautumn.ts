import { type Balcony, balconyFor, type Thing } from "../land/balcony";
import { cover, coveredCakes, mooncakes } from "./cakes";
import { type LanternKind, lanternDefs } from "./lantern";
import { type Evening, glowOf } from "./lights";
import { coverOf, drawParasol, PARASOLS } from "./parasol";
import { drawRabbit, RABBIT, rabbitDefs } from "./rabbit";
import { drawRack, kindsAt } from "./rack";
import type { Festive } from "./scene";
import {
  above,
  drawTop,
  edges,
  inGloom,
  placeOn,
  plate,
  pomelo,
  pool,
  put,
  standing,
  tableDefs,
  toneOf,
} from "./tabletop";
import { teacup, teapot } from "./tea";

/** The ears of the rabbit, in metres on the table. */
const EARS: Thing = [-0.385, -0.215, 0.43];
/** In dry weather there is a rod with lanterns, as high as there is room. */
const dry = balconyFor(
  [88, 66, 44, 24, 8].map((rod) => ({ things: [EARS], rod })),
);
/**
 * In the rain there is a parasol. The full Moon rises just there in the evening,
 * so often there is no room for one. Then all is under covers of glass, which
 * end below the horizon and can never hide anything in the sky.
 */
const wet = balconyFor([
  ...PARASOLS.map((parasol) => ({ things: coverOf(parasol) })),
  { things: [] },
]);

/**
 * Mid-Autumn: a rabbit of paper, moon cakes and tea on our table, and two more
 * lanterns over the wall. When it rains there is a parasol or glass instead of
 * those. The full Moon that everybody looks at is the real one in the sky, so
 * there is no other.
 */
export const midautumn: Festive = {
  place: (_now, _minute, { isFalling }) => (isFalling ? wet : dry),
  draw({ nearby, altitude, isFalling, onNear, timezone }) {
    const kinds = kindsAt(timezone);
    // Under rain clouds the rabbit is lit well before the Sun goes down.
    const inLight = (one: Evening) =>
      isFalling ? inGloom(one, altitude) : one;
    const evening = inLight(nearby);
    const draw = (own: Evening, place: Balcony) =>
      drawTable(inLight(own), place, isFalling ? null : kinds);
    return [
      {
        defs:
          glowOf(evening, "#ffcf86") +
          tableDefs(evening, "#ffbd6e") +
          rabbitDefs(evening) +
          (isFalling
            ? ""
            : kinds.map((kind) => lanternDefs(evening, kind)).join("")),
      },
      above(onNear(isFalling ? wet : dry, draw)),
    ];
  },
};

type Place = [x: number, y: number];

function drawTable(
  evening: Evening,
  place: Balcony,
  kinds: LanternKind[] | null,
): string {
  const parasol = kinds ? null : PARASOLS[place.setup];
  if (parasol === undefined) return drawCovered(evening, place);
  const tone = toneOf(evening, place);
  const rabbit = placeOn(place, -0.47, 0.1);
  const cakes = placeOn(place, 0.23, 0.52);
  const isSmall = parasol !== null && place.setup > 0;
  return (
    drawLit(evening, place, rabbit, RABBIT.large) +
    (kinds ? drawRack(evening, place, kinds) : "") +
    (parasol ? drawParasol(evening, place, parasol) : "") +
    standing(evening, place, rabbit, 19) +
    drawRabbit(evening, place, rabbit) +
    drawTea(evening, place, isSmall ? 0.7 : null) +
    // The small parasol does not reach as far as the cakes.
    (isSmall
      ? coveredCakes(evening, place, placeOn(place, 0.25, 0.5))
      : standing(evening, place, cakes, 9) +
        put(
          place,
          ...cakes,
          plate(evening, tone, 29) + mooncakes(evening, tone),
        ))
  );
}

/** The table in the light of a rabbit of that length, which stands at a place. */
function drawLit(
  evening: Evening,
  place: Balcony,
  [x, y]: Place,
  long: number,
): string {
  const reach = long * place.metre;
  return (
    edges(evening, place) +
    drawTop(evening, place) +
    pool(evening, "bricks", [x, y - 0.4 * reach], [2 * reach, 1.1 * reach]) +
    pool(evening, "bricks", [x, y - 0.3 * reach], [1.1 * reach, 0.8 * reach]) +
    pool(evening, "top", [x, y], [2.3 * reach, 0.16 * reach], 1.2) +
    pool(evening, "rim", [x, y], [1.7 * reach, 0.3 * reach], 0.9)
  );
}

/** Tea and a pomelo. Beside glass they stand closer, with the cup at a place. */
function drawTea(
  evening: Evening,
  place: Balcony,
  besideGlass: number | null,
): string {
  const tone = toneOf(evening, place);
  const [fruit, pot, cup] = besideGlass
    ? [
        placeOn(place, 0.66, -0.5),
        placeOn(place, 0.76, 0.2),
        placeOn(place, besideGlass, 0.72),
      ]
    : [
        placeOn(place, 0.42, -0.45),
        placeOn(place, 0.74, 0.05),
        placeOn(place, 0.6, 0.6),
      ];
  return (
    standing(evening, place, fruit, 7) +
    put(place, ...fruit, pomelo(evening, tone)) +
    standing(evening, place, pot, 5) +
    put(place, ...pot, teapot(evening, tone)) +
    standing(evening, place, cup, 2.4) +
    put(place, ...cup, teacup(evening, tone))
  );
}

/** A small rabbit and the cakes, each under glass, and the tea beside them. */
function drawCovered(evening: Evening, place: Balcony): string {
  const middle = placeOn(place, -0.6, 0.1);
  // Its head reaches less far from its feet than its tail.
  const off = 0.055 * RABBIT.small * place.metre;
  const feet: Place = [middle[0] - off, middle[1]];
  const rabbit = drawRabbit(evening, place, feet, RABBIT.small);
  return (
    drawLit(evening, place, middle, 1.3 * RABBIT.small) +
    cover(evening, place, middle, "rabbit", rabbit) +
    drawTea(evening, place, 0.56) +
    coveredCakes(evening, place, placeOn(place, 0.12, 0.45))
  );
}
