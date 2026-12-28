import type { Balcony } from "../land/balcony";
import { n } from "../svg";
import { glassBefore, glassBehind } from "./glass";
import type { Evening } from "./lights";
import { lightOn } from "./paint";
import { plate, put, round, standing, type Tone, toneOf } from "./tabletop";

type Place = [x: number, y: number];

/** How far a moon cake reaches from its middle, and how high it is, in cm. */
const CAKE = { half: 5.3, tall: 4.1 };

/** Its edge has twelve bows from the wooden mould. */
const scallop = Array.from({ length: 72 }, (_, i) => {
  const angle = (i / 72) * 2 * Math.PI;
  const r = CAKE.half * (1 + 0.045 * Math.cos(12 * angle));
  return `${n(r * Math.cos(angle))} ${n(r * Math.sin(angle))}`;
}).join("L");

/** Five on a plate: three in a heap, one that shows its pattern, one cut open. */
export function mooncakes(evening: Evening, tone: Tone): string {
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

/** How much wider and higher than the cover in `glass.ts` ours are. */
const GLASS = { rabbit: [1.25, 1.45], cakes: [1.2, 1.12] } as const;

/** A cover of glass at a place, over a drawing that stands there. */
export function cover(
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

export function coveredCakes(
  evening: Evening,
  place: Balcony,
  at: Place,
): string {
  const tone = toneOf(evening, place);
  const cakes = plate(evening, tone, 28) + mooncakes(evening, tone);
  return cover(evening, place, at, "cakes", put(place, ...at, cakes));
}
