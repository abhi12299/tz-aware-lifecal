import { hash } from "../land/canvas";
import { edgeOf, frontOf, onTable, type Table, table } from "../land/table";
import { channels, clamp, mix, n } from "../svg";
import { type Evening, glowOf } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import { isFree } from "./room";
import type { Festive } from "./scene";
import { drawThali, type Shine, type Tone } from "./thali";

/** Sizes in metres. The rakhi in the middle is 0.375 of the plate. */
const SIZE = { plate: 0.226, marigold: 0.042 };

/** Raksha Bandhan: a plate with rakhis and sweets on the table beside us. */
export const rakhi: Festive = {
  place: () => table,
  draw(scene) {
    const { evening } = scene;
    // The shade behind the words would hide the threads. The cloth sinks into it.
    const { land } = scene.onNear(table, drawTable);
    return [{ defs: glowOf(evening) + softOf(evening), over: land }];
  },
};

/** The light of the lamp on the cloth, and a shadow with a soft edge. */
const softOf = ({ uid }: Evening) =>
  `<radialGradient id="${uid}warm"><stop offset="0" stop-color="#ffc685" stop-opacity=".7"/><stop offset=".4" stop-color="#ff9d48" stop-opacity=".28"/><stop offset="1" stop-color="#ff8a3a" stop-opacity="0"/></radialGradient><radialGradient id="${uid}soft"><stop offset=".25" stop-color="#17131f" stop-opacity=".62"/><stop offset=".65" stop-color="#17131f" stop-opacity=".28"/><stop offset="1" stop-color="#17131f" stop-opacity="0"/></radialGradient>`;

/** The lamp burns from dusk until people go to bed. Then there is the full moon. */
const isLit = ({ strength, hour }: Evening) => strength > 0.08 && hour > 12;

/** A colour with a fifth less of it, so that it belongs to the land behind. */
function mute(color: string): string {
  const [r, g, b] = channels(color);
  const grey = Math.round(0.3 * r + 0.59 * g + 0.11 * b)
    .toString(16)
    .padStart(2, "0");
  return mix(color, `#${grey}${grey}${grey}`, 0.2);
}

/** What the lamp adds to red, green and blue. */
const LAMPLIGHT = [0.64, 0.44, 0.25];

/**
 * Colours on the table in the light of the hour, like all on the land. The lamp
 * only adds to that. `open` is the share of the sky's light that a thing gets.
 */
function toneFor(evening: Evening, open: number): Tone {
  const { strength, horizon } = evening;
  const flame = isLit(evening) ? strength : 0;
  return (color, lit = lightOn(evening, 0)) => {
    const plain = mute(color);
    const seen = channels(paint(evening, plain, horizon, { lit, open }));
    return `#${channels(plain)
      .map((c, i) =>
        Math.round(
          clamp(seen[i] + c * LAMPLIGHT[i] * lit * open * flame, 0, 255),
        )
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")}`;
  };
}

/** How the light falls: from the Sun or Moon, and after dark from the lamp. */
function shineOn(evening: Evening): Shine {
  const { strength, spots } = evening;
  const flame = isLit(evening) ? strength : 0;
  const blend = (day: number, night: number) => day + (night - day) * flame;
  const [r, g, b] = spots.lamp.direct;
  return {
    left: blend(lightOn(evening, -1), 0.95),
    front: blend(lightOn(evening, 0), 0.6),
    right: blend(lightOn(evening, 1), 0.22),
    cast: blend(castOf(evening), 0.6),
    // Under clouds there is hardly a shadow.
    shade: blend(0.4 + 0.6 * clamp((r + g + b) / 1.5, 0, 1), 0.85),
  };
}

const outline = (corners: [x: number, y: number][]) =>
  `M${corners.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;

function drawTable(evening: Evening, near: Table): string {
  const { uid, strength, haze, taken, seed } = evening;
  const [tone, bright] = [toneFor(evening, 0.88), toneFor(evening, 1.06)];
  const shine = shineOn(evening);
  // Where the plate touches the cloth in front, and the lamp to the left of it.
  const plate = onTable(near, 0.024, 0.075);
  const lamp = onTable(near, -0.149, 0.062);
  const s = plate.metre / 1000;
  const flame = { x: lamp.x - 24 * s, y: lamp.y - 48 * s };
  const lit = isLit(evening);
  // Its glow stays off long words beside the table, and off all in the sky.
  const room = near.words ? flame.x - near.words.right - 6 : 100;
  const reach = [64, 50, 38, 26].find(
    (r) =>
      r * near.k * (1 + 0.4 * haze) <= room &&
      isFree(taken, flame, 3, r * near.k),
  );
  const shadow = (x: number, y: number, rx: number, ry: number, share = 1) =>
    `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="url(#${uid}soft)" fill-opacity="${n(share * shine.shade)}"/>`;
  const { cast } = shine;
  return (
    cloth(evening, near, tone, shine) +
    `<clipPath id="${uid}cloth"><path d="${outline(edgeOf(near))}"/></clipPath><g clip-path="url(#${uid}cloth)">` +
    (lit
      ? `<ellipse cx="${n(flame.x)}" cy="${n(lamp.y - 8 * s)}" rx="${n(190 * s)}" ry="${n(44 * s)}" fill="url(#${uid}warm)" fill-opacity="${n(0.9 * strength)}"/>`
      : "") +
    shadow(
      plate.x + 62 * cast * s,
      plate.y - 11 * s,
      (108 + 34 * Math.abs(cast)) * s,
      19 * s,
      1.1,
    ) +
    shadow(lamp.x + 22 * cast * s, lamp.y - s, 44 * s, 8 * s) +
    "</g>" +
    petals(evening, near, tone) +
    `<g transform="translate(${n(plate.x)} ${n(plate.y)}) scale(${((SIZE.plate * plate.metre) / 256).toFixed(4)})">${drawThali({ uid, tone, bright, shine, seed })}</g>` +
    marigold(evening, near, tone, shine) +
    clayLamp(tone, lamp, shine) +
    (lit
      ? (reach
          ? `<circle cx="${n(flame.x)}" cy="${n(flame.y)}" r="${n(reach * near.k * (1 + 0.4 * haze))}" fill="url(#${uid}glow)" fill-opacity="${n(0.85 * strength)}"/>`
          : "") + fire(lamp)
      : "")
  );
}

/** The cloth: its top, and its folds, which fall down into the shade. */
function cloth(
  evening: Evening,
  near: Table,
  tone: Tone,
  { left, front, right }: Shine,
): string {
  const { uid, spots, seed } = evening;
  const { foot, k } = near;
  const edge = frontOf(near);
  const [[from, top], [to]] = [edge[0], edge[edge.length - 1]];
  // Below that the columns of words begin, and higher up without a weather line.
  const end = foot + (near.words ? 49 : 28) * k;
  const out = 6 * k;
  const line = (by: number) =>
    edge.map(([x, y]) => `${n(x)} ${n(y + by * k)}`).join("L");
  const drop = `M${line(0)}C${n(to + 1)} ${n(top + 24 * k)} ${n(to + out)} ${n(top + 40 * k)} ${n(to + out)} ${n(end)}H${n(from - out)}C${n(from - out)} ${n(top + 40 * k)} ${n(from - 1)} ${n(top + 24 * k)} ${n(from)} ${n(top)}Z`;
  const pale = "#dacdb4";
  // Folds begin at the edge, a little apart, and open on their way down.
  const middle = (from + to) / 2;
  const half = (to - from) / 2;
  const folds = Array.from({ length: 11 }, (_, i) => {
    const turn = ((i + 0.5 + 0.5 * (hash(i, 3, seed + 77) - 0.5)) / 11) * 2 - 1;
    const side = Math.sin((turn * Math.PI) / 2);
    const x = middle + half * side;
    const y = top + (foot - top) * Math.sqrt(1 - side * side);
    const wide = (7 + 6 * hash(i, 4, seed + 77)) * k * (1.1 - 0.6 * side ** 2);
    const lean = side * out;
    return `<path d="M${n(x)} ${n(y - 6 * k)}C${n(x + 0.7 * wide)} ${n(y + 20 * k)} ${n(x + wide + lean)} ${n(y + 34 * k)} ${n(x + wide + lean)} ${n(end)}H${n(x - wide + lean)}C${n(x - wide + lean)} ${n(y + 34 * k)} ${n(x - 0.7 * wide)} ${n(y + 20 * k)} ${n(x)} ${n(y - 6 * k)}Z"/>`;
  }).join("");
  const hanging = (share: number, lit: number) =>
    `<stop offset="${share}" stop-color="${tone(mix(pale, "#7d746c", 0.18), lit)}"/>`;
  return (
    `<linearGradient id="${uid}hang" gradientUnits="userSpaceOnUse" x1="0" y1="${n(top)}" x2="0" y2="${n(end)}"><stop offset=".2" stop-color="#fff"/><stop offset=".5" stop-color="#fff" stop-opacity=".62"/><stop offset=".78" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="${uid}drop"><path d="${drop}" fill="url(#${uid}hang)"/></mask>` +
    `<linearGradient id="${uid}sink" gradientUnits="userSpaceOnUse" x1="0" y1="${n(foot - 2 * k)}" x2="0" y2="${n(foot + 24 * k)}"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="${uid}deep"><rect x="${n(from - out)}" y="${n(top)}" width="${n(to - from + 2 * out)}" height="${n(end - top)}" fill="url(#${uid}sink)"/></mask>` +
    `<linearGradient id="${uid}round" gradientUnits="userSpaceOnUse" x1="${n(from)}" y1="0" x2="${n(to)}" y2="0">${hanging(0, 0.6 * left)}${hanging(0.22, 0.75 * left)}${hanging(0.5, 0.6 * front)}${hanging(0.8, 0.75 * right)}${hanging(1, 0.6 * right)}</linearGradient>` +
    `<linearGradient id="${uid}fold"><stop offset="0" stop-color="#201a26" stop-opacity="0"/><stop offset=".45" stop-color="#201a26" stop-opacity=".34"/><stop offset=".62" stop-color="#201a26" stop-opacity=".12"/><stop offset="1" stop-color="#201a26" stop-opacity="0"/></linearGradient>` +
    `<g mask="url(#${uid}drop)"><path d="${drop}" fill="url(#${uid}round)"/><path d="M${line(8)}" fill="none" stroke="${tone("#a8323a", 0.7 * front)}" stroke-width="${n(2.6 * k)}"/><g mask="url(#${uid}deep)" fill="url(#${uid}fold)">${folds}</g></g>` +
    `<path d="${outline(edgeOf(near))}" fill="${tone(pale, 0.2 + 0.6 * spots.lamp.up)}"/>`
  );
}

/** Petals of roses on the cloth. */
function petals(evening: Evening, near: Table, tone: Tone): string {
  const { seed } = evening;
  return [
    [-0.12, 0.13],
    [-0.02, 0.166],
    [0.012, 0.135],
    [-0.155, -0.03],
  ]
    .map(([right, front], i) => {
      const { x, y, metre } = onTable(near, right, front);
      const turn = Math.round(40 * (hash(i, 1, seed + 811) - 0.5));
      return `<g transform="translate(${n(x)} ${n(y)}) rotate(${turn}) scale(${(metre / 1000).toFixed(3)})"><path d="M-10 0C-7 -6 4 -7 10 -3C8 3 -4 4 -10 0Z" fill="${tone("#d8506e")}"/><path d="M-7 -1C-4 -4 4 -5 8 -3C4 -2 -3 -1 -7 -1Z" fill="${tone("#f08ca2")}"/></g>`;
    })
    .join("");
}

/** A marigold in front of the plate, to the right. */
function marigold(
  { seed, uid }: Evening,
  near: Table,
  tone: Tone,
  { left, front, right, cast, shade }: Shine,
): string {
  const { x, y, metre } = onTable(near, 0.121, 0.092);
  const s = (metre * SIZE.marigold) / 100;
  const rings = [
    { count: 11, out: 38, size: 14, color: "#b9570f" },
    { count: 9, out: 26, size: 12, color: "#d97a1c" },
    { count: 7, out: 13, size: 10, color: "#ea9a3a" },
  ].map(({ count, out, size, color }, j) => {
    // The petals toward the light are the brighter ones.
    const dots = Array.from({ length: count }, (_, i) => {
      const a = ((i + hash(j, i, seed) * 0.4) / count) * 2 * Math.PI;
      const lit = front + (Math.cos(a) * (right - left)) / 2;
      return `<circle cx="${n(out * Math.cos(a))}" cy="${n(0.74 * out * Math.sin(a) - 5 * j)}" r="${size}" fill="${tone(color, clamp(lit, 0.1, 1))}"/>`;
    }).join("");
    return `<ellipse cy="${-5 * j}" rx="${out}" ry="${n(0.74 * out)}" fill="${tone(color, 0.7 * front)}"/>${dots}`;
  });
  return `<g transform="translate(${n(x)} ${n(y - 0.3 * SIZE.marigold * metre)}) scale(${s.toFixed(3)})"><ellipse cx="${n(24 * cast)}" cy="32" rx="62" ry="15" fill="url(#${uid}soft)" fill-opacity="${n(shade)}"/>${rings.join("")}</g>`;
}

type Spot = ReturnType<typeof onTable>;

/** A lamp of baked clay with oil in it, 75 mm wide. Its spout is on the left. */
function clayLamp(
  tone: Tone,
  { x, y, metre }: Spot,
  { left, front, right }: Shine,
): string {
  const id = `clay${n(x).replace(".", "")}`;
  const clay = (share: number, lit: number) =>
    `<stop offset="${share}" stop-color="${tone("#b3623f", lit)}"/>`;
  return `<linearGradient id="${id}">${clay(0, 0.85 * left)}${clay(0.5, front)}${clay(1, 0.85 * right)}</linearGradient><g transform="translate(${n(x)} ${n(y)}) scale(${(metre / 1000).toFixed(4)})"><path d="M-37 -27C-33 -10 -18 2 -8 2H9C20 2 33 -9 36 -25Z" fill="url(#${id})"/><path d="M-38 -28C-28 -33 -13 -34 2 -34C21 -34 36 -31 36 -25C36 -19 20 -16 2 -16C-15 -16 -30 -21 -38 -28Z" fill="${tone("#cc8a68", 1.1 * front)}"/><path d="M-33 -27.500C-24 -31 -12 -31.500 2 -31.500C19 -31.500 32 -29 32 -25C32 -21 18 -18.500 2 -18.500C-13 -18.500 -25 -22 -33 -27.500Z" fill="${tone("#80492f", 0.5 * front)}"/><path d="M-20 -25C-12 -28 -6 -28.500 3 -28.500C17 -28.500 27 -27 27 -24.500C27 -22 16 -20 3 -20C-8 -20 -16 -22 -20 -25Z" fill="${tone("#b58a3e", front)}"/><path d="M-4 -24C-12 -23 -22 -26 -30 -29" fill="none" stroke="${tone("#e0d8c8", front)}" stroke-width="3.500" stroke-linecap="round"/></g>`;
}

/** The flame at the end of the wick. */
function fire({ x, y, metre }: Spot): string {
  return `<g transform="translate(${n(x)} ${n(y)}) scale(${(metre / 1000).toFixed(4)}) translate(-30 -27)"><path d="M0 2C-13 2 -13 -18 -3 -34Q0 -41 1 -47Q4 -36 8 -29C14 -17 13 2 0 2Z" fill="#ff9a34"/><path d="M0 1C-9 1 -8 -14 -2 -25Q0 -29 1 -33Q8 -20 8 -12C9 -4 6 1 0 1Z" fill="#ffe08a"/><ellipse cy="-6" rx="4" ry="7" fill="#fffbe6"/></g>`;
}
