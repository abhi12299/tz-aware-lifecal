import { hash } from "../land/canvas";
import { edgeOf, frontOf, onTable, type Table, table } from "../land/table";
import { mix, n } from "../svg";
import { type Evening, glowOf } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import { isFree } from "./room";
import type { Festive } from "./scene";
import { drawThali, type Tone } from "./thali";

/** Raksha Bandhan: a plate with rakhis and sweets on the table beside us. */
export const rakhi: Festive = {
  place: () => table,
  draw(scene) {
    const { evening } = scene;
    // The shade behind the words would take the colour out of the threads.
    const { land } = scene.onNear(table, drawTable);
    return [{ defs: glowOf(evening) + warmOf(evening), over: land }];
  },
};

/** The light of the lamp on what is around it. */
const warmOf = ({ uid }: Evening) =>
  `<radialGradient id="${uid}warm"><stop offset="0" stop-color="#ffd08a" stop-opacity=".85"/><stop offset=".4" stop-color="#ff9d48" stop-opacity=".36"/><stop offset="1" stop-color="#ff8a3a" stop-opacity="0"/></radialGradient>`;

/** The lamp burns from dusk until people go to bed. */
const isLit = ({ strength, hour }: Evening) => strength > 0.08 && hour > 12;

/** Colours on the table: in the light of the hour, and after dark in lamplight. */
function toneFor(evening: Evening): Tone {
  const { strength, haze, horizon } = evening;
  const night = 0.86 * strength;
  const dark = isLit(evening) ? 0.03 : 0.45;
  return (color, lit = lightOn(evening, 0)) => {
    const seen = paint(evening, color, horizon, { lit, open: 1 });
    const vivid = mix(seen, color, 0.4 * (1 - strength) * (1 - 0.6 * haze));
    const warm = mix(mix(color, "#ff9a4a", 0.1), "#1d0f16", dark);
    return mix(vivid, mix(warm, "#1d0f16", 0.36 * (1 - lit)), night);
  };
}

const outline = (corners: [x: number, y: number][]) =>
  `M${corners.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;

function drawTable(evening: Evening, near: Table): string {
  const { uid, strength, haze, taken } = evening;
  const tone = toneFor(evening);
  // Where the plate touches the cloth in front, and the lamp to the left of it.
  const plate = onTable(near, -0.004, 0.115);
  const lamp = onTable(near, -0.17, 0.1);
  const s = plate.metre / 1000;
  const flame = {
    x: lamp.x - 24 * (lamp.metre / 1000),
    y: lamp.y - 48 * (lamp.metre / 1000),
  };
  const lit = isLit(evening);
  const cast = castOf(evening) * (1 - strength);
  // Its glow stays off long words beside the table, and off all in the sky.
  const room = near.words ? flame.x - near.words.right - 6 : 100;
  const reach = [70, 52, 38, 26].find(
    (r) =>
      r * near.k * (1 + 0.4 * haze) <= room &&
      isFree(taken, flame, 3, r * near.k),
  );
  const pool = (rx: number, ry: number, share: number) =>
    `<ellipse cx="${n(flame.x)}" cy="${n(lamp.y - 8 * s)}" rx="${n(rx * s)}" ry="${n(ry * s)}" fill="url(#${uid}warm)" fill-opacity="${n(share * strength)}"/>`;
  return (
    cloth(evening, near, tone) +
    (lit
      ? `<clipPath id="${uid}cloth"><path d="${outline(edgeOf(near))}"/></clipPath><g clip-path="url(#${uid}cloth)">${pool(210, 60, 0.9)}</g>`
      : "") +
    petals(evening, near, tone) +
    `<g transform="translate(${n(plate.x)} ${n(plate.y)}) scale(${(1.05 * s).toFixed(4)})">${drawThali(
      { uid, tone, cast, seed: evening.seed, side: lit ? -1 : sideOf(evening) },
      lit ? 0.8 * strength : 0,
    )}</g>` +
    marigold(evening, near, tone) +
    clayLamp(tone, lamp, cast) +
    (lit
      ? (reach
          ? `<circle cx="${n(flame.x)}" cy="${n(flame.y)}" r="${n(reach * near.k * (1 + 0.4 * haze))}" fill="url(#${uid}glow)" fill-opacity="${n(0.9 * strength)}"/>`
          : "") + fire(lamp)
      : "")
  );
}

const sideOf = ({ spots }: Evening) => (spots.lamp.right >= 0 ? 1 : -1);

/** The cloth: its top, and what hangs down and goes into the shade. */
function cloth(evening: Evening, near: Table, tone: Tone): string {
  const { uid, spots, strength } = evening;
  const { foot, k } = near;
  const { up } = spots.lamp;
  const front = frontOf(near);
  // Below that the columns of words begin.
  const down = 25 * k;
  const hang = (by: number) =>
    front.map(([x, y]) => `${n(x)} ${n(y + by * k)}`).join("L");
  const drop = `M${hang(0)}V${n(foot + down)}H${n(front[0][0] - 5 * k)}Q${n(front[0][0] - 1)} ${n(front[0][1] + 30 * k)} ${n(front[0][0])} ${n(front[0][1])}Z`;
  const pale = "#f4e8d2";
  // Folds begin at the edge and get wider on their way down.
  const folds = front
    .filter((_, i) => i % 3 === 1)
    .map(([x, y], i) => {
      const wide = (5 + 4 * hash(i, 3, 77)) * k;
      const low = y + 62 * k;
      return `M${n(x)} ${n(y + k)}C${n(x + 1)} ${n(y + 20 * k)} ${n(x + wide)} ${n(y + 30 * k)} ${n(x + wide)} ${n(low)}H${n(x - wide)}C${n(x - 0.6 * wide)} ${n(y + 30 * k)} ${n(x - 1)} ${n(y + 20 * k)} ${n(x)} ${n(y + k)}Z`;
    })
    .join("");
  const fade = `<linearGradient id="${uid}hang" gradientUnits="userSpaceOnUse" x1="0" y1="${n(foot - 8 * k)}" x2="0" y2="${n(foot + down)}"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#fff" stop-opacity=".7"/><stop offset=".72" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="${uid}drop"><path d="${drop}" fill="url(#${uid}hang)"/></mask>`;
  const lit = 0.2 + 0.6 * up;
  return (
    fade +
    `<g mask="url(#${uid}drop)"><path d="${drop}" fill="${tone(mix(pale, "#8a7a72", 0.2), 0.2)}"/><path d="${folds}" fill="${tone("#a8957f", 0.1)}" fill-opacity=".34"/><g fill="none" stroke="${tone("#b8232f", 0.4)}"><path d="M${hang(9)}" stroke-width="${n(4.5 * k)}"/><path d="M${hang(15)}" stroke-width="${n(1.3 * k)}"/></g></g>` +
    `<path d="${outline(edgeOf(near))}" fill="${tone(pale, lit)}"/>` +
    `<path d="M${hang(0)}" fill="none" stroke="${tone("#fffaf0", 0.7)}" stroke-width="${n(1.4 * k)}" stroke-opacity="${n(0.8 - 0.4 * strength)}"/>`
  );
}

/** Petals of roses on the cloth. */
function petals(evening: Evening, near: Table, tone: Tone): string {
  const { seed } = evening;
  return [
    [-0.196, 0.02],
    [-0.176, -0.06],
    [-0.105, 0.165],
    [-0.02, 0.19],
    [0.02, 0.165],
  ]
    .map(([right, front], i) => {
      const { x, y, metre } = onTable(near, right, front);
      const s = metre / 1000;
      const turn = Math.round(50 * (hash(i, 1, seed + 811) - 0.5));
      return `<g transform="translate(${n(x)} ${n(y)}) rotate(${turn}) scale(${s.toFixed(3)})"><ellipse cx="1" cy="2" rx="11" ry="3.500" fill="#3a2320" fill-opacity=".28"/><path d="M-11 0C-8 -7 4 -8 11 -3C9 3 -4 5 -11 0Z" fill="${tone("#d8365f", 0.6)}"/><path d="M-8 -1C-4 -5 4 -6 9 -3C4 -2 -3 -1 -8 -1Z" fill="${tone("#f27a98", 0.7)}"/></g>`;
    })
    .join("");
}

/** A marigold in front of the plate, to the right. */
function marigold(evening: Evening, near: Table, tone: Tone): string {
  const { seed } = evening;
  const head = (
    right: number,
    front: number,
    colors: string[],
    wide: number,
  ) => {
    const { x, y, metre } = onTable(near, right, front);
    const s = (metre * wide) / 100;
    const rings = [
      [11, 38, 15],
      [9, 26, 13],
      [7, 13, 11],
    ].map(([count, out, size], j) => {
      const dots = Array.from({ length: count }, (_, i) => {
        const a = ((i + hash(j, i, seed) * 0.4) / count) * 2 * Math.PI;
        return `<circle cx="${n(out * Math.cos(a))}" cy="${n(0.74 * out * Math.sin(a) - 5 * j)}" r="${size}"/>`;
      }).join("");
      return `<g fill="${tone(colors[j], 0.5 + 0.15 * j)}"><ellipse cy="${-5 * j}" rx="${out}" ry="${n(0.74 * out)}"/>${dots}</g>`;
    });
    return `<g transform="translate(${n(x)} ${n(y - 0.3 * wide * metre)}) scale(${s.toFixed(3)})"><ellipse cx="4" cy="34" rx="50" ry="12" fill="#2a1a18" fill-opacity=".34"/>${rings.join("")}</g>`;
  };
  return head(0.122, 0.105, ["#c85a08", "#ee7d12", "#ffa733"], 0.052);
}

type Spot = ReturnType<typeof onTable>;

/** A lamp of baked clay with oil in it, 75 mm wide. Its spout is on the left. */
function clayLamp(tone: Tone, { x, y, metre }: Spot, cast: number): string {
  return `<g transform="translate(${n(x)} ${n(y)}) scale(${(metre / 1000).toFixed(4)})"><ellipse cx="${n(14 * cast)}" cy="0" rx="34" ry="5.500" fill="#1d1a22" fill-opacity=".36"/><path d="M-37 -27C-33 -10 -18 2 -8 2H9C20 2 33 -9 36 -25Z" fill="${tone("#b9582f", 0.35)}"/><path d="M8 2C20 2 33 -9 36 -25L22 -22C20 -10 14 -2 8 2Z" fill="${tone("#8c3f22", 0.15)}"/><path d="M-38 -28C-28 -33 -13 -34 2 -34C21 -34 36 -31 36 -25C36 -19 20 -16 2 -16C-15 -16 -30 -21 -38 -28Z" fill="${tone("#dd8558", 0.6)}"/><path d="M-33 -27.500C-24 -31 -12 -31.500 2 -31.500C19 -31.500 32 -29 32 -25C32 -21 18 -18.500 2 -18.500C-13 -18.500 -25 -22 -33 -27.500Z" fill="${tone("#6d3420", 0.2)}"/><path d="M-20 -25C-12 -28 -6 -28.500 3 -28.500C17 -28.500 27 -27 27 -24.500C27 -22 16 -20 3 -20C-8 -20 -16 -22 -20 -25Z" fill="${tone("#c98f2e", 0.6)}"/><path d="M-4 -24C-12 -23 -22 -26 -30 -29" fill="none" stroke="${tone("#efe6d4", 0.6)}" stroke-width="3.500" stroke-linecap="round"/></g>`;
}

/** The flame at the end of the wick. */
function fire({ x, y, metre }: Spot): string {
  return `<g transform="translate(${n(x)} ${n(y)}) scale(${(metre / 1000).toFixed(4)}) translate(-30 -27)"><path d="M0 2C-13 2 -13 -18 -3 -34Q0 -41 1 -47Q4 -36 8 -29C14 -17 13 2 0 2Z" fill="#ff9a34"/><path d="M0 1C-9 1 -8 -14 -2 -25Q0 -29 1 -33Q8 -20 8 -12C9 -4 6 1 0 1Z" fill="#ffe08a"/><ellipse cy="-6" rx="4" ry="7" fill="#fffbe6"/></g>`;
}
