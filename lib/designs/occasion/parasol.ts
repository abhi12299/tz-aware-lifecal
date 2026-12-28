import type { Balcony, Thing } from "../land/balcony";
import { mix, n } from "../svg";
import type { Evening } from "./lights";
import { lightOn, paint } from "./paint";

/** Sizes in metres. Heights are above the table. */
const RIM = 0.462;
const SHAFT = 0.02;
/** How far the rim on our side is above its middle, for its width. */
const DEEP = 0.078;

interface Parasol {
  /** Where its shaft stands, from the middle of the table, and half its width. */
  at: number;
  half: number;
  /** From its rim to its top. */
  tall: number;
}

/** One that covers the whole table, and one for the rabbit alone. */
export const PARASOLS: Parasol[] = [
  { at: 0, half: 0.458, tall: 0.115 },
  { at: -0.2, half: 0.25, tall: 0.085 },
];

/** What it hides of the sky. */
export const coverOf = ({ at, half, tall }: Parasol): Thing[] => [
  [at - half, at + half, RIM + DEEP * half],
  [at - 0.7 * half, at + 0.7 * half, RIM + 0.7 * tall],
  [at - 0.35 * half, at + 0.35 * half, RIM + tall + 0.03],
];

/**
 * A parasol of oiled paper that keeps the rain from the lantern. Its rim is above
 * our eyes, so we see a little of the inside, where the light falls.
 */
export function drawParasol(
  evening: Evening,
  { metre, table }: Balcony,
  parasol: Parasol,
): string {
  const { strength } = evening;
  const x = table.x + parasol.at * metre;
  const half = parasol.half * metre;
  const deep = DEEP * half;
  const rim = table.y - RIM * metre;
  const top = rim - parasol.tall * metre;
  const tone = (color: string, way: number, warm: number) =>
    mix(
      paint(evening, color, rim, {
        lit: lightOn(evening, way),
        open: 1.05,
      }),
      mix(color, "#3a1a14", 0.4),
      warm * strength,
    );
  const line = (d: string, color: string, wide: number, share = 1) =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${n(wide)}" stroke-opacity="${share}" stroke-linecap="round"/>`;
  /** Places around the rim: those on our side are higher up in the picture. */
  const around = (turn: number): [number, number] => [
    x + half * Math.cos(turn),
    rim - deep * Math.sin(turn),
  ];
  // A small one has fewer ribs.
  const count = parasol.half > 0.4 ? 9 : 7;
  const ribs = Array.from({ length: count }, (_, i) =>
    around(((i + 0.5) / count) * Math.PI),
  );
  const outside = `M${n(x - half)} ${n(rim)}Q${n(x - 0.5 * half)} ${n(top + 0.1 * (rim - top))} ${n(x)} ${n(top)}Q${n(x + 0.5 * half)} ${n(top + 0.1 * (rim - top))} ${n(x + half)} ${n(rim)}A${n(half)} ${n(deep)} 0 0 0 ${n(x - half)} ${n(rim)}Z`;
  const inside = mix(tone("#b9743a", 0, 0.2), "#f0a04c", 0.62 * strength);
  const bamboo = mix(tone("#c9a65c", 0, 0.5), "#c08a48", 0.5 * strength);
  const dark = tone("#7a3418", 0, 0.5);
  const spokes = Array.from({ length: 11 }, (_, i) => {
    const [a, b] = around((i / 10) * Math.PI);
    return `M${n(x)} ${n(rim - 0.4 * deep)}L${n(a)} ${n(2 * rim - b)}`;
  });
  return (
    line(
      `M${n(x)} ${n(table.y)}V${n(top - 0.03 * metre)}`,
      bamboo,
      SHAFT * metre,
    ) +
    `<ellipse cx="${n(x)}" cy="${n(rim)}" rx="${n(half)}" ry="${n(deep)}" fill="${inside}"/>` +
    line(spokes.join(""), dark, 1, 0.55) +
    `<path d="${outside}" fill="${tone("#d4702e", 0, 0.72)}"/>` +
    line(
      ribs
        .map(
          ([a, b]) =>
            `M${n(x)} ${n(top)}Q${n(x + 0.5 * (a - x))} ${n(top + 0.16 * (b - top))} ${n(a)} ${n(b)}`,
        )
        .join(""),
      dark,
      1.1,
      0.6,
    ) +
    line(
      `M${n(x - half)} ${n(rim)}A${n(half)} ${n(deep)} 0 0 1 ${n(x + half)} ${n(rim)}`,
      tone("#f0c070", 0, 0.5),
      2,
    ) +
    `<path d="M${n(x - 0.05 * metre)} ${n(top + 0.012 * metre)}Q${n(x)} ${n(top - 0.03 * metre)} ${n(x + 0.05 * metre)} ${n(top + 0.012 * metre)}Z" fill="${dark}"/>`
  );
}
