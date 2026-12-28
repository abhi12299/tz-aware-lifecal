import { mix, n } from "../svg";

/** A colour as it looks there, with a share of the light on it. */
export type Tone = (color: string, lit?: number) => string;

/** How much light falls on a side, and what shadows it makes. */
export interface Shine {
  left: number;
  front: number;
  right: number;
  /** How far shadows fall to the side, for something one unit tall. */
  cast: number;
  /** How dark they are, from 0 to 1. */
  shade: number;
}

interface Kit {
  uid: string;
  tone: Tone;
  /** For the rakhis, which are the first thing to see. */
  bright: Tone;
  /** For brass and sweets, which stay warm under a grey sky. */
  warm: Tone;
  shine: Shine;
  /** Whether a cover of glass is over it, so that no thread can go far. */
  isCovered: boolean;
}

/**
 * How wide the plate is in the units it is drawn in, with its foot at 0. Three of
 * them are one dot of the phone, so nothing here is smaller than six.
 */
export const THALI = 256;
/**
 * It leans on a roll of silk, so we look down on it at about 33 degrees, and what
 * lies on it is this much flatter.
 */
const FLAT = 0.54;
const RIM = { wide: THALI / 2, y: -76 };
const FLOOR = { wide: 108, y: -58 };

/** A brass plate for the rakhis, with all that belongs on it. */
export function drawThali(kit: Kit): string {
  return (
    under(kit, [0, -6, 140, 16], 60, 1) +
    roll(kit) +
    plate(kit) +
    sweets(kit) +
    heap(kit, { x: 32, y: -95, wide: 25, tall: 22 }, "#ece5d8") +
    heap(kit, { x: 74, y: -94, wide: 19, tall: 17 }, "#a8283a") +
    rakhi(kit, BLUE, { x: -78, y: -69, size: 35 }, [
      { way: "M-26 2C-40 -2 -48 2 -52 12", end: [-54, 34] },
    ]) +
    rakhi(kit, PINK, { x: 79, y: -68, size: 35 }, [
      { way: "M26 0C38 -4 46 0 50 8", end: [53, 24] },
    ]) +
    // Its thread goes over the rim, and lies on the stone toward us.
    rakhi(kit, RED, { x: 0, y: -47, size: 50 }, [
      { way: "M-38 4C-56 6 -66 14 -74 24", end: [-86, 40] },
      kit.isCovered
        ? { way: "M38 4C56 6 66 14 74 24", end: [86, 40] }
        : {
            way: "M38 6C58 10 66 24 74 38C84 54 108 46 122 58",
            end: [144, 62],
          },
    ])
  );
}

/** Goes from the light on the left to the light on the right. */
function across(
  id: string,
  tone: Tone,
  color: string,
  { left, front, right }: Shine,
  down = 0,
): string {
  return `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="${down}"><stop offset=".04" stop-color="${tone(color, left)}"/><stop offset=".5" stop-color="${tone(color, front)}"/><stop offset=".96" stop-color="${tone(color, right)}"/></linearGradient>`;
}

/** A shadow with a soft edge under a thing, away from the light. */
const under = (
  { uid, shine: { cast, shade } }: Kit,
  [x, y, rx, ry]: [x: number, y: number, rx: number, ry: number],
  tall: number,
  share = 0.8,
) =>
  `<ellipse cx="${n(x + cast * tall)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="url(#${uid}soft)" fill-opacity="${n(share * shade)}"/>`;

/** A roll of silk behind the plate, which holds its back up. */
function roll({ uid, tone, shine }: Kit): string {
  const silk = "#3c7482";
  const body =
    "M-124 -106C-60 -113 60 -113 124 -106C134 -102 138 -85 138 -66C138 -46 134 -30 124 -24H-124C-134 -30 -138 -46 -138 -66C-138 -85 -134 -102 -124 -106Z";
  return (
    across(`${uid}silk`, tone, silk, shine) +
    `<path d="${body}" fill="url(#${uid}silk)"/><path d="M-137 -58C-137 -44 -133 -30 -124 -24H124C133 -30 137 -44 137 -58Z" fill="#101820" fill-opacity=".3"/>`
  );
}

/** The plate: its side, the lip, the wall inside and the floor. */
function plate({ uid, warm: tone, shine }: Kit): string {
  const oval = (wide: number, y: number, fill: string) =>
    `<ellipse cy="${y}" rx="${wide}" ry="${n(wide * FLAT)}" fill="url(#${uid}${fill})"/>`;
  const { left, front, right } = shine;
  const brass = "#dba845";
  return (
    across(`${uid}brass`, tone, mix(brass, "#ffffff", 0.24), shine) +
    // The wall inside faces the other way than the side of the plate.
    across(`${uid}inside`, tone, "#b98c3e", {
      ...shine,
      left: right,
      right: left,
    }) +
    across(`${uid}floor`, tone, brass, shine, 0.3) +
    `<path d="M-128 ${RIM.y}C-124 -32 -70 1 0 1S124 -32 128 ${RIM.y}Z" fill="${tone("#94702f", 0.7 * front)}"/>` +
    oval(RIM.wide, RIM.y, "brass") +
    `<clipPath id="${uid}in"><ellipse cy="${RIM.y}" rx="121" ry="63"/></clipPath><g clip-path="url(#${uid}in)">${oval(RIM.wide, RIM.y, "inside")}${oval(FLOOR.wide, FLOOR.y, "floor")}</g>`
  );
}

/** Laddoos, which are round orange sweets, on a leaf. */
function sweets(kit: Kit): string {
  const { uid, tone, warm, shine } = kit;
  const { left, front, right } = shine;
  const side = left > right ? -1 : 1;
  const [most, least] = [Math.max(left, right), Math.min(left, right)];
  const at = [
    [-68, -98],
    [-10, -94],
    [-32, -104],
    [-51, -114],
  ];
  return (
    `<radialGradient id="${uid}ball" cx="${0.5 + 0.22 * side}" cy=".26" r=".86"><stop offset="0" stop-color="${warm("#f6a83e", 1.05 * most)}"/><stop offset=".5" stop-color="${warm("#ea861e", front)}"/><stop offset="1" stop-color="${warm("#b85a18", 0.6 * least)}"/></radialGradient>` +
    `<path d="M-98 -84C-84 -116 -30 -118 16 -80C-20 -68 -70 -68 -98 -84Z" fill="${tone("#5f8a48", front)}"/>` +
    at
      .map(
        ([x, y]) =>
          `<circle cx="${x}" cy="${y}" r="20" fill="url(#${uid}ball)"/>`,
      )
      .join("")
  );
}

/** A small heap of rice or of powder. */
function heap(
  { tone, shine: { left, front, right } }: Kit,
  { x, y, wide, tall }: { x: number; y: number; wide: number; tall: number },
  color: string,
): string {
  const side = left > right ? 1 : -1;
  const low = 0.36 * wide;
  /** One half of its outline, from the tip down to the foot on that side. */
  const down = (way: number) =>
    `C${n(x + 0.42 * way * wide)} ${n(y - tall)} ${n(x + 0.5 * way * wide)} ${n(y - 0.34 * tall)} ${x + way * wide} ${y}`;
  const tip = `M${x} ${y - tall}`;
  return (
    `<path d="${tip}${down(1)}A${wide} ${n(low)} 0 0 1 ${x - wide} ${y}C${n(x - 0.5 * wide)} ${n(y - 0.34 * tall)} ${n(x - 0.42 * wide)} ${n(y - tall)} ${x} ${y - tall}Z" fill="${tone(color, 1.15 * front)}"/>` +
    `<path d="${tip}${down(side)}Q${n(x + 0.8 * side * wide)} ${n(y + 0.8 * low)} ${n(x + 0.35 * side * wide)} ${n(y + 0.92 * low)}Q${n(x + 0.5 * side * wide)} ${n(y - 0.3 * tall)} ${x} ${y - tall}Z" fill="${tone(color, 0.45 * front)}"/>`
  );
}

/** How a thread goes from its rakhi to its tassel, and where that is. */
interface Thread {
  way: string;
  end: [x: number, y: number];
}

interface Kind {
  petals: number;
  /** Silk from the outside in, and the stone in the middle. */
  silk: [string, string];
  stone: string;
}

const RED: Kind = {
  petals: 12,
  silk: ["#b81f36", "#e0485c"],
  stone: "#218a5c",
};
const BLUE: Kind = {
  petals: 9,
  silk: ["#2d4a9c", "#5a80d8"],
  stone: "#cc3f5a",
};
const PINK: Kind = {
  petals: 9,
  silk: ["#a02c78", "#d862a8"],
  stone: "#36935f",
};

/** A rakhi: a flower of silk, gold and pearls in the middle of a red thread. */
function rakhi(
  kit: Kit,
  { petals, silk, stone }: Kind,
  { x, y, size }: { x: number; y: number; size: number },
  threads: Thread[],
): string {
  const { bright: tone, shine } = kit;
  const { left, front, right } = shine;
  /** Petals in a ring, each in the light that falls on its side. */
  const ring = (out: number, r: number, color: string, start = 0) =>
    Array.from({ length: petals }, (_, i) => {
      const a = ((i + start) / petals) * 2 * Math.PI;
      const lit = front + 0.12 + (Math.cos(a) * (right - left)) / 2;
      return `<circle cx="${n(out * size * Math.cos(a))}" cy="${n(0.82 * out * size * Math.sin(a))}" r="${n(r * size)}" fill="${tone(color, Math.max(0.12, lit))}"/>`;
    }).join("");
  const oval = (r: number, color: string) =>
    `<ellipse rx="${n(r * size)}" ry="${n(0.82 * r * size)}" fill="${tone(color, front + 0.12)}"/>`;
  const red = tone("#c02a3a", front + 0.06);
  const gold = tone("#dcb85c", front + 0.12);
  const lines = threads.map(({ way, end }) => `${way}L${end.join(" ")}`);
  // Each thread ends in a gold bead and a tassel, which goes on the same way.
  const ends = threads.map(({ way, end: [ex, ey] }) => {
    const [fx, fy] = way.split(/[ C]/).slice(-2).map(Number);
    const turn = (Math.atan2(ey - fy, ex - fx) * 180) / Math.PI;
    return `<g transform="translate(${ex} ${ey}) rotate(${n(turn)})"><path d="M0 0L15 -6V6Z" fill="${red}"/><circle r="5" fill="${gold}"/></g>`;
  });
  const pearls = Array.from({ length: 8 }, (_, i) => {
    const a = ((i + 0.5) / 8) * 2 * Math.PI;
    return `<circle cx="${n(0.4 * size * Math.cos(a))}" cy="${n(0.33 * size * Math.sin(a))}" r="${n(0.1 * size)}"/>`;
  });
  const many = petals > 10;
  return (
    `<g transform="translate(${x} ${y})"><path d="${lines.join("")}" fill="none" stroke="${red}" stroke-width="6" stroke-linejoin="round"/>${ends.join("")}` +
    under(kit, [0, 7, 1.1 * size, 0.92 * size], 9) +
    ring(0.74, many ? 0.23 : 0.28, silk[0]) +
    ring(0.58, many ? 0.19 : 0.22, silk[1], 0.5) +
    `${oval(0.54, "#cda24a")}<g fill="${tone("#f3ead8", front + 0.12)}">${pearls.join("")}</g>${oval(0.24, stone)}</g>`
  );
}
