import { type Balcony, balconyFor, type Thing } from "../land/balcony";
import { ease } from "../noise";
import { n } from "../svg";
import { glassBefore, glassBehind } from "./glass";
import { type LanternKind, lanternDefs } from "./lantern";
import { type Evening, glowOf } from "./lights";
import { lightOn } from "./paint";
import { coverOf, drawParasol, PARASOLS } from "./parasol";
import { drawRabbit, RABBIT, rabbitDefs } from "./rabbit";
import { drawRack, kindsAt } from "./rack";
import type { Festive } from "./scene";
import {
  above,
  drawTop,
  edges,
  oval,
  placeOn,
  plate,
  pomelo,
  pool,
  put,
  round,
  standing,
  type Tone,
  tableDefs,
  toneOf,
} from "./tabletop";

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
  draw({ evening: plain, altitude, isFalling, onNear, timezone }) {
    const kinds = kindsAt(timezone);
    // Under rain clouds the rabbit is lit well before the Sun goes down.
    const early = isFalling ? 0.85 * ease(14, 6, altitude) : 0;
    const inGloom = (one: Evening): Evening => ({
      ...one,
      strength: Math.max(one.strength, early),
    });
    const evening = inGloom(plain);
    const draw = (own: Evening, place: Balcony) =>
      drawTable(inGloom(own), place, isFalling ? null : kinds);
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

/** How much wider and higher than the cover in `glass.ts` ours are. */
const GLASS = { rabbit: [1.25, 1.45], cakes: [1.2, 1.12] } as const;

/** A cover of glass at a place, over a drawing that stands there. */
function cover(
  evening: Evening,
  place: Balcony,
  [x, y]: Place,
  what: keyof typeof GLASS,
  drawing: string,
): string {
  const { uid, seed } = evening;
  const tone = toneOf(evening, place);
  const clear = (color: string) => tone(color, 0.1);
  const shine = { left: lightOn(evening, -1), right: lightOn(evening, 1) };
  const [wide] = GLASS[what];
  const [across, up] = GLASS[what].map((by) =>
    (0.001 * by * place.metre).toFixed(4),
  );
  const glass = (part: string) =>
    `<g transform="translate(${n(x)} ${n(y)})scale(${across} ${up})">${part}</g>`;
  return (
    standing(evening, place, [x, y], 12.4 * wide) +
    glass(glassBehind(clear)) +
    drawing +
    glass(glassBefore(uid + what, clear, shine, seed))
  );
}

function coveredCakes(evening: Evening, place: Balcony, at: Place): string {
  const tone = toneOf(evening, place);
  const cakes = plate(evening, tone, 28) + mooncakes(evening, tone);
  return cover(evening, place, at, "cakes", put(place, ...at, cakes));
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

/** How far a moon cake reaches from its middle, and how high it is, in cm. */
const CAKE = { half: 5.3, tall: 4.1 };

/** Its edge has twelve bows from the wooden mould. */
const scallop = Array.from({ length: 72 }, (_, i) => {
  const angle = (i / 72) * 2 * Math.PI;
  const r = CAKE.half * (1 + 0.045 * Math.cos(12 * angle));
  return `${n(r * Math.cos(angle))} ${n(r * Math.sin(angle))}`;
}).join("L");

/** Five on a plate: three in a heap, one that shows its pattern, one cut open. */
function mooncakes(evening: Evening, tone: Tone): string {
  const { half, tall } = CAKE;
  const [crust, dark, pale] = [
    tone("#dd8f38", 0.12),
    tone("#94501f", 0.12),
    tone("#f6c274", 0.12),
  ];
  const lying = (x: number, y: number) => {
    const side = `M${n(x - half)} ${n(y - tall + 0.7)}V${n(y - 0.8)}Q${n(x)} ${n(y + 0.8)} ${n(x + half)} ${n(y - 0.8)}V${n(y - tall + 0.7)}Z`;
    const flutes = [-0.86, -0.6, -0.22, 0.22, 0.6, 0.86].map(
      (t) =>
        `M${n(x + t * half)} ${n(y - tall + 1.2)}V${n(y - 0.5 + 0.5 * (1 - t * t))}`,
    );
    return (
      round(evening, side, crust) +
      `<path d="${flutes.join("")}" stroke="${dark}" stroke-width=".42" stroke-opacity=".75"/>` +
      `<ellipse cx="${n(x)}" cy="${n(y - tall + 0.7)}" rx="${half}" ry="1" fill="${pale}"/>`
    );
  };
  // Pressed into the top of each: a flower in a ring.
  const petals = Array.from(
    { length: 6 },
    (_, i) =>
      `<ellipse cy="-1.75" rx=".85" ry="1.35" transform="rotate(${i * 60})"/>`,
  );
  const leaning =
    `<g transform="translate(-7.4 -6.2)rotate(-8)scale(.97 1)">` +
    `<path transform="translate(.9 -.5)" d="M${scallop}Z" fill="${dark}"/>` +
    round(evening, `M${scallop}Z`, crust) +
    `<circle r="3.75" fill="none" stroke="${pale}" stroke-width=".5"/>` +
    `<g fill="${pale}" stroke="${dark}" stroke-width=".3">${petals.join("")}</g><circle r=".8" fill="${dark}"/></g>`;
  // We look at the cut: a thin crust, dark paste, and the yolk of a salted egg.
  const cut =
    `<g transform="translate(6.6 -1.3)">` +
    `<ellipse cy="-4.3" rx="5.2" ry="1.3" fill="${pale}"/>` +
    `<path d="M-5.2 -4.3H5.2V-.9Q5.2 0 4.3 0H-4.3Q-5.2 0 -5.2 -.9Z" fill="${crust}"/>` +
    `<path d="M-4.5 -3.8H4.5V-1Q4.5 -.55 4 -.55H-4Q-4.5 -.55 -4.5 -1Z" fill="${tone("#6b3014", 0.1)}"/>` +
    `<circle cy="-2.2" r="1.6" fill="${tone("#ff9d1c", 0)}"/><circle cx="-.4" cy="-2.6" r=".7" fill="${tone("#ffd25e", 0)}"/></g>`;
  return (
    lying(-3.6, -2.2) + lying(5.8, -2.4) + lying(1.2, -5.8) + leaning + cut
  );
}

const POT =
  "M-6.4 -5.2C-6.4 -8.6 -3.6 -10 0 -10C3.6 -10 6.4 -8.6 6.4 -5.2C6.4 -2 4 0 2.8 0H-2.8C-4 0 -6.4 -2 -6.4 -5.2Z";

/** A pot of white china with blue flowers. */
function teapot(evening: Evening, tone: Tone): string {
  const [white, blue] = [tone("#f3f4ef"), tone("#3566ac")];
  const flower = (x: number, y: number, r: number) =>
    [0, 72, 144, 216, 288]
      .map((turn) => {
        const angle = (turn * Math.PI) / 180;
        return `<circle cx="${n(x + r * Math.sin(angle))}" cy="${n(y - r * Math.cos(angle))}" r="${n(0.62 * r)}"/>`;
      })
      .join("");
  return (
    `<path d="M5.2 -8.2C10.6 -10.4 11.4 -3 5.4 -2.6" fill="none" stroke="${white}" stroke-width="1.3"/>` +
    round(
      evening,
      "M-5.4 -3.4C-8.6 -4 -8.2 -8 -10.8 -9.4L-9.6 -10.5C-7 -9.8 -7 -7.4 -5 -7.4Z",
      white,
    ) +
    round(evening, POT, white) +
    `<g fill="${blue}">${flower(-1.6, -5.2, 1.15)}${flower(2.6, -3.8, 0.8)}</g><path d="M-5.6 -2.6Q0 .6 5.6 -2.6" fill="none" stroke="${blue}" stroke-width=".5"/>` +
    round(evening, "M-3.6 -9.5Q-3.2 -11.7 0 -11.7Q3.2 -11.7 3.6 -9.5Z", white) +
    `<path d="M-3.8 -9.5Q0 -8.7 3.8 -9.5" fill="none" stroke="${blue}" stroke-width=".55"/><circle cy="-12.4" r="1" fill="${blue}"/>`
  );
}

function teacup(evening: Evening, tone: Tone): string {
  return (
    round(
      evening,
      "M-3.4 -4.2C-3.4 -1.4 -2.2 0 -1.5 0H1.5C2.2 0 3.4 -1.4 3.4 -4.2Z",
      tone("#f3f4ef"),
    ) +
    `<path d="${oval(0, -4.2, 3.4, 0.8)}" fill="${tone("#b06a24")}" stroke="${tone("#3566ac")}" stroke-width=".4"/>`
  );
}
