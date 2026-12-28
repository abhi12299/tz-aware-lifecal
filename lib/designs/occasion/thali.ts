import { hash } from "../land/canvas";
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
  shine: Shine;
  seed: number;
}

/**
 * The plate is 256 units wide. It leans on a roll of silk, so we look down on it
 * at about 33 degrees, and what lies on it is this much flatter.
 */
const FLAT = 0.54;
const RIM = { wide: 128, y: -76 };
const FLOOR = { wide: 108, y: -58 };

/** A brass plate for the rakhis, with all that belongs on it. */
export function drawThali(kit: Kit): string {
  return (
    roll(kit) +
    plate(kit) +
    sweets(kit) +
    heap(kit, { x: 32, y: -95, wide: 24, tall: 20 }, "#e9e2d4", true) +
    heap(kit, { x: 73, y: -94, wide: 18, tall: 15 }, "#a8283a", false) +
    rakhi(kit, BLUE, { x: -78, y: -70, size: 34 }, [
      "M-26 1C-38 3 -42 -6 -52 3C-60 12 -57 34 -62 64",
      "M26 2C32 6 36 12 34 18",
    ]) +
    rakhi(kit, PINK, { x: 80, y: -69, size: 34 }, [
      "M-26 2C-32 6 -36 12 -34 18",
      "M26 1C36 3 38 -4 47 5C52 12 50 20 52 32",
    ]) +
    rakhi(kit, RED, { x: 1, y: -47, size: 48 }, [
      "M-36 4C-48 6 -50 22 -58 30C-66 37 -60 44 -70 53",
      "M36 4C49 7 50 21 57 30C62 38 55 44 63 53",
    ])
  );
}

/** Goes from the light on the left to the light on the right. */
function across(
  id: string,
  tone: Tone,
  [a, b, c]: [string, string, string],
  { left, front, right }: Shine,
  down = 0.3,
): string {
  return `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="${down}"><stop offset=".04" stop-color="${tone(a, left)}"/><stop offset=".5" stop-color="${tone(b, front)}"/><stop offset=".96" stop-color="${tone(c, right)}"/></linearGradient>`;
}

/** A shadow with a soft edge under a thing, away from the light. */
const under = (
  { uid, shine: { cast, shade } }: Kit,
  [x, y, rx, ry]: [x: number, y: number, rx: number, ry: number],
  tall: number,
) =>
  `<ellipse cx="${n(x + cast * tall)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="url(#${uid}soft)" fill-opacity="${n(0.8 * shade)}"/>`;

/** A roll of silk behind the plate, which holds its back up. */
function roll({ uid, tone, shine }: Kit): string {
  const silk = "#3c7482";
  const trim = tone("#c0a058", shine.front);
  const body =
    "M-128 -108C-60 -115 60 -115 128 -108C140 -104 144 -86 144 -67C144 -46 140 -30 128 -26H-128C-140 -30 -144 -46 -144 -67C-144 -86 -140 -104 -128 -108Z";
  const band = (x: number, by: number) =>
    `M${x} -106C${x + by} -84 ${x + by} -48 ${x} -26`;
  return (
    across(`${uid}silk`, tone, [silk, silk, silk], shine, 0) +
    `<linearGradient id="${uid}turn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${n(0.16 * shine.front)}"/><stop offset=".3" stop-color="#101820" stop-opacity="0"/><stop offset="1" stop-color="#101820" stop-opacity=".5"/></linearGradient>` +
    `<path d="${body}" fill="url(#${uid}silk)"/><g fill="none" stroke="${trim}" stroke-width="3.500"><path d="${band(-128, -5)}"/><path d="${band(128, 5)}"/></g><path d="${body}" fill="url(#${uid}turn)"/>`
  );
}

/** The plate: its side, the lip, the wall inside and the floor with its rings. */
function plate({ uid, tone, shine }: Kit): string {
  const oval = (wide: number, y: number, rest: string) =>
    `<ellipse cy="${y}" rx="${wide}" ry="${n(wide * FLAT)}" ${rest}/>`;
  const { left, front, right } = shine;
  const brass = "#dba845";
  const turned = { ...shine, left: right, right: left };
  const ring = tone("#a87c30", front);
  // The lip catches the light on the side that it comes from.
  const gleam =
    left > right
      ? "M-125.500 -84A125.500 67 0 0 1 -58 -136"
      : "M125.500 -84A125.500 67 0 0 0 58 -136";
  return (
    across(
      `${uid}brass`,
      tone,
      [mix(brass, "#ffffff", 0.14), brass, brass],
      shine,
    ) +
    across(`${uid}side`, tone, ["#9c7430", "#9c7430", "#9c7430"], shine, 0) +
    // The wall inside faces the other way than the side of the plate.
    across(`${uid}wall`, tone, ["#bd9040", "#bd9040", "#bd9040"], turned, 0) +
    across(`${uid}floor`, tone, [brass, "#d6a242", "#c8943c"], shine) +
    `<clipPath id="${uid}in"><ellipse cy="${RIM.y}" rx="123" ry="65.500"/></clipPath>` +
    `<path d="M-128 ${RIM.y}C-124 -32 -70 1 0 1S124 -32 128 ${RIM.y}Z" fill="url(#${uid}side)"/>` +
    oval(RIM.wide, RIM.y, `fill="url(#${uid}brass)"`) +
    `<ellipse cy="${RIM.y}" rx="123" ry="65.500" fill="url(#${uid}wall)"/>` +
    `<g clip-path="url(#${uid}in)">${oval(FLOOR.wide, FLOOR.y, `fill="url(#${uid}floor)"`)}<g fill="none" stroke="${ring}" stroke-opacity=".7" stroke-width="1.300">${oval(101, FLOOR.y, "")}${oval(90, FLOOR.y, "")}</g></g>` +
    `<path d="${gleam}" fill="none" stroke="${tone("#efe0b4", 1.15 * Math.max(left, right))}" stroke-width="2" stroke-linecap="round"/>`
  );
}

/** Laddoos: round sweets of tiny fried drops, on a leaf. */
function sweets(kit: Kit): string {
  const { uid, tone, shine, seed } = kit;
  const { left, front, right } = shine;
  const side = left > right ? -1 : 1;
  const [most, least] = [Math.max(left, right), Math.min(left, right)];
  // Drops are a little lighter or darker than the sweet, never a pattern.
  const drops = Array.from({ length: 26 }, (_, i) => {
    const a = i * 2.4;
    const out = 17 * Math.sqrt((i + 0.5) / 26);
    const c = hash(i, 5, seed + 820);
    return `<circle cx="${n(out * Math.cos(a))}" cy="${n(out * Math.sin(a))}" r="2.400" fill="${c > 0.5 ? "#fff" : "#5a2a08"}" fill-opacity="${n(c > 0.5 ? 0.13 : 0.12)}"/>`;
  }).join("");
  const at: [number, number][] = [
    [-68, -98],
    [-10, -93],
    [-33, -103],
    [-51, -121],
  ];
  return (
    `<defs><radialGradient id="${uid}ball" cx="${0.5 + 0.22 * side}" cy=".26" r=".86"><stop offset="0" stop-color="${tone("#f0a344", 1.05 * most)}"/><stop offset=".5" stop-color="${tone("#e18528", front)}"/><stop offset="1" stop-color="${tone("#b85f1c", 0.6 * least)}"/></radialGradient><g id="${uid}laddoo"><circle r="20" fill="url(#${uid}ball)"/>${drops}</g></defs>` +
    `<path d="M-96 -86C-84 -116 -30 -118 14 -82C-20 -70 -70 -70 -96 -86Z" fill="${tone("#5f7f4c", front)}"/>` +
    under(kit, [-38, -80, 56, 13], 12) +
    at.map(([x, y]) => `<use href="#${uid}laddoo" x="${x}" y="${y}"/>`).join("")
  );
}

/** A small heap of rice or of powder. */
function heap(
  kit: Kit,
  { x, y, wide, tall }: { x: number; y: number; wide: number; tall: number },
  color: string,
  isRice: boolean,
): string {
  const { uid, tone, shine, seed } = kit;
  const low = wide * 0.36;
  const grains = Array.from({ length: isRice ? 20 : 0 }, (_, i) => {
    const [a, b, c] = [1, 2, 3].map((j) => hash(i, j, seed + 830 + wide));
    const up = b * 0.8;
    const out = (2 * a - 1) * wide * (0.95 - 0.8 * up);
    const at = `${n(x + out)} ${n(y + low * 0.7 * (1 - up) - tall * up)}`;
    return `<ellipse rx="2.800" ry="1" transform="translate(${at}) rotate(${Math.round(180 * c)})" fill="${c > 0.5 ? tone("#f6f1e6", shine.front) : tone("#cfc6b6", 0.8 * shine.front)}"/>`;
  }).join("");
  const body = `M${x - wide} ${y}C${n(x - 0.6 * wide)} ${n(y - 0.35 * tall)} ${n(x - 0.35 * wide)} ${y - tall} ${x} ${y - tall}S${n(x + 0.6 * wide)} ${n(y - 0.35 * tall)} ${x + wide} ${y}A${wide} ${n(low)} 0 0 1 ${x - wide} ${y}Z`;
  const id = `${uid}${isRice ? "rice" : "powder"}`;
  return `${across(id, tone, [color, color, color], shine, 0)}${under(kit, [x, y + 3, 1.25 * wide, 1.3 * low], 10)}<path d="${body}" fill="url(#${id})"/>${grains}`;
}

interface Kind {
  id: string;
  petals: number;
  /** Silk from the outside in, the stone in the middle, and the thread. */
  silk: [string, string];
  inner: string;
  stone: string;
  thread: [string, string];
}

const RED: Kind = {
  id: "red",
  petals: 14,
  silk: ["#b81f36", "#e0485c"],
  inner: "#2c8762",
  stone: "#cf2a45",
  thread: ["#c02a3a", "#ecc65a"],
};
const BLUE: Kind = {
  id: "blue",
  petals: 12,
  silk: ["#2d4a9c", "#5a80d8"],
  inner: "#cc3f5a",
  stone: "#3a9db4",
  thread: ["#c02a3a", "#efe4cc"],
};
const PINK: Kind = {
  id: "pink",
  petals: 12,
  silk: ["#a02c78", "#d862a8"],
  inner: "#dc8a34",
  stone: "#36935f",
  thread: ["#c02a3a", "#ecc65a"],
};

/** A rakhi: a flower of silk, gold and pearls in the middle of a thread. */
function rakhi(
  kit: Kit,
  { id, petals, silk, inner, stone, thread }: Kind,
  { x, y, size }: { x: number; y: number; size: number },
  threads: string[],
): string {
  const { uid, bright: tone, shine } = kit;
  const { left, front, right } = shine;
  const side = left > right ? -1 : 1;
  /** Marks in a ring, each in the light that falls on its side. */
  const ring = (
    count: number,
    out: number,
    shape: string,
    color: string,
    start = 0,
  ) =>
    Array.from({ length: count }, (_, i) => {
      const a = ((i + start) / count) * 2 * Math.PI;
      const lit = front + 0.1 + (Math.cos(a) * (right - left)) / 2;
      return `<ellipse ${shape} transform="rotate(${n((a * 180) / Math.PI)}) translate(${out} 0)" fill="${tone(color, Math.max(0.12, lit))}"/>`;
    }).join("");
  const gold = tone("#dcb85c", front + 0.1);
  const face =
    ring(petals, 38, 'rx="11" ry="9.500"', silk[0]) +
    ring(petals, 34, 'rx="9" ry="6"', silk[1], 0.5) +
    `<circle r="29" fill="${gold}"/><circle r="20" fill="${tone("#c09a48", front)}"/>` +
    ring(14, 25.5, 'rx="4.400" ry="4.400"', "#f6efe2") +
    ring(8, 12.5, 'rx="7" ry="5"', inner) +
    `<circle r="9.500" fill="${gold}"/><circle r="7.200" fill="${tone(stone, front + 0.1)}"/><ellipse cx="${2.4 * side}" cy="-2.600" rx="2.200" ry="1.500" fill="${tone("#ffffff", 1)}" fill-opacity=".75"/>`;
  const s = size / 49;
  const cord = threads
    .map((d) => {
      const [ex, ey] = d.split(/[ C]/).slice(-2).map(Number);
      const isLong = ey > 25;
      const fan = [-4.5, -1.5, 1.5, 4.5]
        .map((w) => `M${ex} ${ey}l${w} 12`)
        .join("");
      return (
        `<path d="${d}" stroke="${tone(thread[0], front)}" stroke-width="4.800"/><path d="${d}" stroke="${tone(thread[1], front)}" stroke-width="3.800" stroke-linecap="butt" stroke-dasharray="2.600 4.800"/>` +
        (isLong
          ? `<path d="${fan}" stroke="${tone(thread[0], front)}" stroke-width="2.400"/><circle cx="${ex}" cy="${ey}" r="3.800" fill="${gold}"/>`
          : "")
      );
    })
    .join("");
  return `<g transform="translate(${x} ${y})"><g fill="none" stroke-linecap="round">${cord}</g>${under(kit, [0, 7, 1.12 * size, 0.92 * size], 9)}<g id="${uid}${id}" transform="scale(${s.toFixed(3)} ${(0.82 * s).toFixed(3)})">${face}</g></g>`;
}
