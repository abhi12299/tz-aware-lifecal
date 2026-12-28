import { hash } from "../land/canvas";
import { mix, n } from "../svg";

/** A colour as it looks there, with a share of the light on it. */
export type Tone = (color: string, lit?: number) => string;

interface Kit {
  uid: string;
  tone: Tone;
  /** How far shadows fall to the side, for something one unit tall. */
  cast: number;
  seed: number;
  /** Where the light comes from: -1 left, 1 right. */
  side: number;
}

/**
 * All of it is in millimetres. The plate leans on a cushion, so we look down on
 * it at about 40 degrees, and what is round on it is this much flatter.
 */
const FLAT = 0.64;
const RIM = { wide: 128, y: -86 };
const FLOOR = { wide: 108, y: -69 };

/** A brass plate for the rakhis, with all that belongs on it. */
export function drawThali(kit: Kit, glow: number): string {
  const { uid } = kit;
  return (
    cushion(kit) +
    plate(kit) +
    sweets(kit) +
    heap(kit, { x: 32, y: -112, wide: 25, tall: 23 }, "#f7f1e4", true) +
    heap(kit, { x: 74, y: -112, wide: 19, tall: 17 }, "#c4122b", false) +
    (glow > 0
      ? `<clipPath id="${uid}dish"><ellipse cy="${RIM.y}" rx="${RIM.wide}" ry="${n(RIM.wide * FLAT)}"/></clipPath><ellipse clip-path="url(#${uid}dish)" cx="-120" cy="-46" rx="190" ry="130" fill="url(#${uid}warm)" fill-opacity="${n(glow)}"/>`
      : "") +
    rakhi(kit, BLUE, { x: -78, y: -82, size: 35 }, [
      "M-26 1C-40 4 -46 -6 -56 4C-62 12 -60 26 -63 44",
      "M26 2C32 6 36 14 34 22",
    ]) +
    rakhi(kit, PINK, { x: 80, y: -80, size: 35 }, [
      "M-26 2C-32 6 -36 14 -34 22",
      "M26 1C38 4 40 -4 50 6C55 14 52 28 55 46",
    ]) +
    rakhi(kit, RED, { x: 1, y: -54, size: 48 }, [
      "M-36 4C-48 6 -50 26 -60 34C-68 42 -58 52 -70 66",
      "M36 4C50 8 50 24 57 34C62 44 52 52 60 65",
    ])
  );
}

/** A roll of silk behind the plate, which holds its back up. */
function cushion({ uid, tone, cast }: Kit): string {
  const [silk, gold] = ["#17657c", "#e8b84a"];
  const body =
    "M-128 -128C-60 -136 60 -136 128 -128C143 -124 148 -100 148 -78C148 -54 143 -34 128 -30H-128C-143 -34 -148 -54 -148 -78C-148 -100 -143 -124 -128 -128Z";
  const band = (x: number) => `M${x} -129C${x - 5} -100 ${x - 5} -56 ${x} -30`;
  return `<linearGradient id="${uid}silk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tone(mix(silk, "#ffffff", 0.3), 0.7)}"/><stop offset=".3" stop-color="${tone(silk, 0.55)}"/><stop offset="1" stop-color="${tone(mix(silk, "#071a26", 0.45), 0.15)}"/></linearGradient><ellipse cx="${n(4 + 40 * cast)}" cy="-29" rx="146" ry="13" fill="#1d1420" fill-opacity=".36"/><path d="${body}" fill="url(#${uid}silk)"/><g fill="none" stroke="${tone(gold, 0.6)}" stroke-width="5"><path d="${band(-122)}"/><path d="M122 -129C127 -100 127 -56 122 -30"/></g><g fill="none" stroke="${tone(gold, 0.6)}" stroke-width="2"><path d="${band(-131)}"/><path d="M131 -127C136 -100 136 -56 131 -30"/></g>`;
}

/** The plate: its side, the lip, the wall inside and the floor with its rings. */
function plate({ uid, tone, cast, side }: Kit): string {
  const oval = (wide: number, y: number, rest: string) =>
    `<ellipse cy="${y}" rx="${wide}" ry="${n(wide * FLAT)}" ${rest}/>`;
  const [bright, warm, deep] = [
    tone("#ffe9a6", 0.8),
    tone("#e6b244", 0.65),
    tone("#8f601c", 0.25),
  ];
  const [from, to] = side < 0 ? [0, 1] : [1, 0];
  return (
    `<linearGradient id="${uid}brass" x1="${from}" y1="0" x2="${to}" y2="1"><stop offset="0" stop-color="${bright}"/><stop offset=".3" stop-color="${warm}"/><stop offset=".55" stop-color="${tone("#efc865", 0.7)}"/><stop offset="1" stop-color="${deep}"/></linearGradient>` +
    `<linearGradient id="${uid}floor" x1="${from}" y1="0" x2="${to}" y2=".7"><stop offset="0" stop-color="${tone("#ffe08a", 0.85)}"/><stop offset=".5" stop-color="${tone("#eebd52", 0.7)}"/><stop offset="1" stop-color="${tone("#cf9838", 0.5)}"/></linearGradient>` +
    `<clipPath id="${uid}in"><ellipse cy="${RIM.y}" rx="122" ry="78"/></clipPath>` +
    `<ellipse cx="${n(30 * cast)}" cy="-4" rx="112" ry="11" fill="#1d1420" fill-opacity=".42"/>` +
    `<path d="M-128 ${RIM.y}C-124 -36 -70 1 0 1S124 -36 128 ${RIM.y}Z" fill="${deep}"/>` +
    oval(RIM.wide, RIM.y, `fill="url(#${uid}brass)"`) +
    `<ellipse cy="${RIM.y}" rx="122" ry="78" fill="${tone("#c08a34", 0.45)}"/>` +
    `<g clip-path="url(#${uid}in)">${oval(FLOOR.wide, FLOOR.y, `fill="url(#${uid}floor)"`)}<g fill="none" stroke="${tone("#a87426", 0.4)}" stroke-width="1.500">${oval(101, FLOOR.y, "")}${oval(95, FLOOR.y, 'stroke-width="5" stroke-dasharray="2 5"')}${oval(89, FLOOR.y, "")}</g></g>` +
    `<path d="M${side < 0 ? "-125.500 -94A125.500 80 0 0 1 -52 -159" : "125.500 -94A125.500 80 0 0 0 52 -159"}" fill="none" stroke="${tone("#fffbe8", 0.95)}" stroke-width="3" stroke-linecap="round"/>`
  );
}

/** Laddoos: round sweets of tiny fried drops, on a leaf. */
function sweets({ uid, tone, side, seed }: Kit): string {
  const drops = Array.from({ length: 34 }, (_, i) => {
    const a = i * 2.4;
    const out = 20 * Math.sqrt((i + 0.5) / 34);
    const c = hash(i, 5, seed + 820);
    const color = c > 0.62 ? "#ffc163" : c > 0.3 ? "#f08a1e" : "#b84f0a";
    return `<circle cx="${n(out * Math.cos(a))}" cy="${n(out * Math.sin(a))}" r="2.600" fill="${tone(color, 0.6)}"/>`;
  }).join("");
  const ball = `<radialGradient id="${uid}ball" cx="${side < 0 ? 0.32 : 0.68}" cy=".28" r=".8"><stop offset="0" stop-color="${tone("#ffb648", 0.8)}"/><stop offset=".5" stop-color="${tone("#ee7f14", 0.55)}"/><stop offset="1" stop-color="${tone("#9c3d06", 0.2)}"/></radialGradient><radialGradient id="${uid}round" cx="${side < 0 ? 0.34 : 0.66}" cy=".3" r=".76"><stop offset=".45" stop-color="#5a1c04" stop-opacity="0"/><stop offset="1" stop-color="#5a1c04" stop-opacity=".62"/></radialGradient><g id="${uid}laddoo"><circle r="22" fill="url(#${uid}ball)"/>${drops}<circle r="22.500" fill="url(#${uid}round)"/><path d="M-5 -12L2 -9M4 -14L8 -9" stroke="${tone("#7fae3c", 0.6)}" stroke-width="3" stroke-linecap="round"/></g>`;
  const at: [number, number][] = [
    [-68, -118],
    [-30, -126],
    [-48, -148],
    [-10, -112],
  ];
  return `<defs>${ball}</defs><path d="M-100 -104C-86 -140 -30 -142 16 -98C-20 -84 -72 -84 -100 -104Z" fill="${tone("#4c9a3c", 0.55)}"/><path d="M-98 -105C-60 -112 -20 -112 14 -98" fill="none" stroke="${tone("#9fd07a", 0.6)}" stroke-width="1.500"/>${at.map(([x, y]) => `<use href="#${uid}laddoo" x="${x}" y="${y}"/>`).join("")}`;
}

/** A small heap of rice or of powder. */
function heap(
  { tone, side, seed }: Kit,
  { x, y, wide, tall }: { x: number; y: number; wide: number; tall: number },
  color: string,
  isRice: boolean,
): string {
  const low = wide * 0.42;
  const shade = tone(mix(color, isRice ? "#8d7a66" : "#3a0010", 0.45), 0.2);
  const grains = Array.from({ length: isRice ? 26 : 10 }, (_, i) => {
    const [a, b, c] = [1, 2, 3].map((j) => hash(i, j, seed + 830 + wide));
    const up = b * 0.86;
    const out = (2 * a - 1) * wide * (1.05 - 0.8 * up);
    const turn = Math.round(180 * c);
    const at = `${n(x + out)} ${n(y + low * 0.7 * (1 - up) - tall * up)}`;
    return isRice
      ? `<ellipse rx="3" ry="1.100" transform="translate(${at}) rotate(${turn})" fill="${c > 0.5 ? tone("#ffffff", 0.8) : shade}"/>`
      : `<circle r="1.200" transform="translate(${at})" fill="${tone(mix(color, "#ffffff", 0.25), 0.7)}"/>`;
  }).join("");
  const body = `M${x - wide} ${y}C${n(x - 0.6 * wide)} ${n(y - 0.35 * tall)} ${n(x - 0.35 * wide)} ${y - tall} ${x} ${y - tall}S${n(x + 0.6 * wide)} ${n(y - 0.35 * tall)} ${x + wide} ${y}A${wide} ${n(low)} 0 0 1 ${x - wide} ${y}Z`;
  const dark = `M${x} ${y - tall}C${n(x - side * 0.1 * wide)} ${n(y - 0.4 * tall)} ${n(x - side * 0.1 * wide)} ${y} ${n(x - side * 0.2 * wide)} ${n(y + low)}Q${n(x - side * 0.9 * wide)} ${n(y + 0.9 * low)} ${x - side * wide} ${y}C${n(x - side * 0.6 * wide)} ${n(y - 0.35 * tall)} ${n(x - side * 0.35 * wide)} ${y - tall} ${x} ${y - tall}Z`;
  return `<path d="${body}" fill="${tone(color, 0.75)}"/><path d="${dark}" fill="${shade}" fill-opacity=".55"/>${grains}`;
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
  silk: ["#c90f2e", "#f0415a"],
  inner: "#128a5a",
  stone: "#e3123a",
  thread: ["#d3132c", "#ffd23c"],
};
const BLUE: Kind = {
  id: "blue",
  petals: 12,
  silk: ["#1c3fae", "#4b7cf0"],
  inner: "#e2264e",
  stone: "#19a7c9",
  thread: ["#d3132c", "#fff3d8"],
};
const PINK: Kind = {
  id: "pink",
  petals: 12,
  silk: ["#b0127f", "#ee4fb4"],
  inner: "#f08a12",
  stone: "#17a05e",
  thread: ["#d3132c", "#ffd23c"],
};

/** A rakhi: a flower of silk, gold and pearls in the middle of a thread. */
function rakhi(
  { uid, tone, side }: Kit,
  { id, petals, silk, inner, stone, thread }: Kind,
  { x, y, size }: { x: number; y: number; size: number },
  threads: string[],
): string {
  const ring = (count: number, out: number, dot: (a: number) => string) =>
    Array.from({ length: count }, (_, i) => {
      const a = (i / count) * 2 * Math.PI;
      return dot(a).replaceAll(
        "@",
        `${n(out * Math.cos(a))} ${n(out * Math.sin(a))}`,
      );
    }).join("");
  const petal = (wide: number, long: number) => (a: number) =>
    `<ellipse rx="${long}" ry="${wide}" transform="translate(@) rotate(${n((a * 180) / Math.PI)})"/>`;
  const pearl = (r: number) => () =>
    `<circle r="${r}" transform="translate(@)"/>`;
  const gold = tone("#f7cf5a", 0.8);
  const old = tone("#a8741c", 0.3);
  const face =
    `<g fill="${tone(silk[0], 0.5)}" stroke="${gold}" stroke-width="1.600">${ring(petals, 38, petal(9.5, 11))}</g>` +
    `<g fill="${tone(silk[1], 0.65)}">${ring(petals, 36, petal(5, 7))}</g>` +
    `<circle r="31" fill="${old}"/><circle r="29.500" fill="${gold}"/>` +
    `<circle r="25" fill="none" stroke="${old}" stroke-width="7" stroke-dasharray="1.200 2.700"/>` +
    `<g fill="${tone("#b9a68a", 0.3)}">${ring(14, 26.5, pearl(5))}</g><g fill="${tone("#fffaf0", 0.95)}" transform="translate(${0.8 * side} -1)">${ring(14, 26.5, pearl(4))}</g>` +
    `<g fill="${tone(inner, 0.6)}" stroke="${gold}" stroke-width="1">${ring(8, 13, petal(5, 7))}</g>` +
    `<circle r="10.500" fill="${gold}"/><circle r="8" fill="${tone(stone, 0.6)}"/><ellipse cx="${2.6 * side}" cy="-3" rx="2.800" ry="1.900" fill="#fff" fill-opacity=".85"/>`;
  const s = size / 49;
  const cord = threads
    .map((d) => {
      const [ex, ey] = d.split(/[ C]/).slice(-2).map(Number);
      const fan = [-5, -2.5, 0, 2.5, 5]
        .map((w) => `M${ex} ${ey}l${w} 15`)
        .join("");
      const isLong = Math.abs(ex) > 1.2 * size;
      return (
        `<path d="${d}" transform="translate(1.500 3)" stroke="#2a1014" stroke-opacity=".34" stroke-width="5"/>` +
        `<path d="${d}" stroke="${tone(thread[0], 0.6)}" stroke-width="5.200"/><path d="${d}" stroke="${tone(thread[1], 0.8)}" stroke-width="4.400" stroke-linecap="butt" stroke-dasharray="3 4.500"/>` +
        (isLong
          ? `<path d="${fan}" stroke="${tone(thread[0], 0.6)}" stroke-width="2.400"/><path d="M${ex - 1} ${ey}l-1 14M${ex + 1} ${ey}l2.500 13" stroke="${tone(thread[1], 0.7)}" stroke-width="1.600"/><circle cx="${ex}" cy="${ey}" r="4.400" fill="${gold}" stroke="${old}" stroke-width="1"/>`
          : "")
      );
    })
    .join("");
  const beads = [-1, 1]
    .map(
      (way) =>
        `<circle cx="${n(way * size * 0.98)}" cy="3" r="4.600" fill="${gold}" stroke="${old}" stroke-width="1"/>`,
    )
    .join("");
  return `<g transform="translate(${x} ${y})"><g fill="none" stroke-linecap="round">${cord}</g>${beads}<ellipse cx="2" cy="5" rx="${size}" ry="${n(0.88 * size)}" fill="#2a1014" fill-opacity=".4"/><g id="${uid}${id}" transform="scale(${s.toFixed(3)} ${(0.88 * s).toFixed(3)})">${face}</g></g>`;
}
