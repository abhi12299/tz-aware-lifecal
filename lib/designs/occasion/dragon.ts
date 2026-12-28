import { clamp, mix, n } from "../svg";
import type { Evening } from "./lights";
import { lightOn, paint } from "./paint";
import type { Point } from "./room";
import { shaded } from "./shade";

/**
 * A dragon boat as children carry it: wood, with a body of oiled paper that a
 * small lamp shines through after dark. All of it is in millimetres. It looks to
 * the left, and its feet are at 0.
 */
export const LONG = 740;

/** The middle of the hull, and half its length. */
const MIDDLE = 385;
const HALF = 267;

const COLORS = {
  red: "#c93d2a",
  gold: "#eda63a",
  green: "#2f8566",
  cream: "#f6e7c4",
  wood: "#9a6638",
};

const across = (x: number) => (x - MIDDLE) / HALF;
/** The edge of the hull, and its keel. They meet at both ends. */
const edgeAt = (x: number) => -122 - 50 * across(x) ** 2;
const keelAt = (x: number) => -42 - 130 * across(x) ** 4;
/** A line along the side: 0 is the edge, 1 the keel. */
const sideAt = (share: number) => (x: number) =>
  edgeAt(x) + (keelAt(x) - edgeAt(x)) * share;
/** The far edge of the hull. We look down on it a little. */
const farAt = (x: number) => edgeAt(x) - 11 * (1 - across(x) ** 4);

/** The hull between two of its lines. */
function strip(above: (x: number) => number, below: (x: number) => number) {
  const steps = 18;
  const xs = Array.from(
    { length: steps + 1 },
    (_, i) => MIDDLE + HALF * ((2 * i) / steps - 1),
  );
  const row = (line: (x: number) => number, order: number[]) =>
    order.map((x) => `${Math.round(x)} ${n(line(x))}`);
  return `M${[...row(above, xs), ...row(below, xs.reverse())].join("L")}Z`;
}

/** Rows of scales. They follow the curve of the hull. */
function scales(): string {
  const wide = 26;
  return [0.16, 0.36, 0.56]
    .map((share, row) => {
      const line = sideAt(share);
      let x = 164 + (row % 2) * (wide / 2);
      let d = `M${x} ${n(line(x))}`;
      for (; x + wide < 612; x += wide) {
        const drop = line(x + wide) - line(x);
        d += `q${wide / 2} ${n(drop / 2 + 24)} ${wide} ${n(drop)}`;
      }
      return d;
    })
    .join("");
}

const HULL = strip(edgeAt, keelAt);
const INSIDE = strip(farAt, edgeAt);
const RED_SIDE = strip(edgeAt, sideAt(0.74));
const SCALES = scales();

/** The neck and the tail grow out of the ends of the hull. */
const NECK =
  "M126 -146C74 -176 70 -214 92 -262L166 -262C158 -218 176 -176 250 -126Q190 -92 126 -146Z";
const THROAT =
  "M126 -146C74 -176 70 -214 92 -262L112 -262C98 -214 108 -176 168 -120Q144 -128 126 -146Z";
const TAIL =
  "M520 -126C600 -146 644 -186 650 -232C654 -262 646 -284 626 -300C668 -306 700 -276 698 -226C694 -160 650 -112 590 -92Z";
const TUFT =
  "M632 -286C598 -294 580 -318 582 -350C594 -334 606 -328 618 -328C606 -350 612 -376 632 -394C632 -372 642 -358 654 -350C658 -370 674 -384 698 -386C684 -368 686 -350 690 -334C704 -340 716 -340 728 -332C708 -322 706 -298 694 -272C676 -296 654 -304 632 -286Z";
const VEINS =
  "M640 -300Q606 -312 596 -334M648 -302Q632 -330 630 -368M660 -302Q662 -340 682 -372M672 -296Q684 -316 710 -328M176 -290Q200 -306 220 -312M186 -266Q212 -278 234 -274M184 -240Q210 -248 230 -234M182 -218Q200 -212 208 -194";
/** Locks that stand up along the back of the neck and the tail. */
const LOCKS =
  "M158 -300C184 -322 210 -324 236 -314C216 -308 208 -298 204 -286C222 -288 238 -282 250 -268C230 -270 216 -262 208 -250C224 -248 236 -238 242 -222C224 -230 208 -226 198 -216C210 -206 216 -194 216 -178C196 -196 170 -210 150 -240Z";
const FINS =
  "M560 -134Q574 -164 604 -170Q596 -156 602 -148ZM600 -152Q618 -182 650 -186Q636 -172 640 -160Z";

/** Its head. The corner of its mouth is a little right of 0, 0. */
const HEAD = {
  hornBack: "M6 -88C10 -124 24 -142 52 -152C40 -136 38 -120 36 -86Z",
  horn: "M26 -84C34 -118 58 -134 72 -166C80 -150 80 -138 76 -128C88 -132 98 -140 106 -152C106 -126 92 -108 74 -104C64 -98 58 -90 54 -76Z",
  mouth: "M36 14L-88 -12L-76 46L0 44Z",
  tongue:
    "M20 24C-14 12 -40 32 -66 22C-84 16 -96 18 -104 30C-92 28 -82 34 -70 38C-42 46 -20 40 14 42Z",
  jaw: "M52 -4C54 30 24 56 -14 64C-44 70 -72 64 -86 40C-72 48 -58 48 -44 46C-12 42 10 28 22 4Z",
  beard:
    "M-66 60C-62 76 -68 92 -82 104C-60 102 -48 92 -42 76C-40 92 -46 106 -56 118C-32 112 -20 96 -16 76C-10 88 -12 100 -18 112C6 100 16 78 14 48Z",
  skull:
    "M34 14C8 16 -14 0 -42 2C-62 4 -78 6 -92 -4C-108 -14 -112 -34 -104 -48C-98 -60 -82 -62 -72 -52C-62 -46 -52 -54 -46 -66C-32 -92 6 -100 36 -88C62 -78 74 -44 66 -14C62 4 50 14 34 14Z",
  snout:
    "M-98 -50C-92 -58 -82 -58 -75 -50C-64 -41 -50 -48 -43 -60C-46 -44 -58 -34 -72 -38C-82 -42 -90 -46 -98 -50Z",
  lip: "M-94 -5C-78 7 -62 5 -42 3C-14 1 8 17 34 15C46 14 56 8 62 -4",
  teeth: "M-88 1L-80 24L-70 5ZM-62 5L-56 18L-48 4ZM-40 3L-33 17L-25 5Z",
  teethBelow: "M-80 45L-71 25L-62 49ZM-50 47L-43 33L-35 45Z",
  brow: "M-50 -62C-44 -86 -20 -92 2 -82C16 -76 28 -80 40 -92C38 -70 22 -58 2 -62C-16 -66 -32 -68 -50 -62Z",
  ear: "M42 -62C64 -82 86 -86 110 -78C96 -56 78 -44 54 -42Z",
  cheek: "M28 -26C44 -40 62 -30 58 -14C54 -2 38 0 32 -8",
  whiskers:
    "M-100 -40C-128 -44 -142 -62 -134 -84C-130 -94 -118 -94 -116 -84M-94 -14C-120 -8 -134 12 -128 36C-126 48 -114 52 -108 42",
};

/**
 * Its colours after dark, when the lamp in it is on. They are as bright as those
 * of a paper lantern, and few, so that hull, head and mane stay apart from afar.
 */
const LIT = {
  red: "#e6361f",
  gold: "#ffb731",
  pale: "#ffd873",
  green: "#35b980",
  deep: "#14694c",
  cream: "#ffefc6",
  white: "#fffaf0",
  wire: "#c22d18",
  dark: "#6e0d12",
  /** What stands outside, before the lit paper. */
  oar: "#7d2513",
  wood: "#9c5526",
};

/** The colours that lie over the parts, so that they look round. */
function shades({ uid, spots: { lamp }, strength }: Evening): string {
  const day = 1 - strength;
  const stop = (at: number, color: string, share: number) =>
    `<stop offset="${at}" stop-color="${color}" stop-opacity="${n(share)}"/>`;
  const line = (id: string, from: Point, to: Point, stops: string) =>
    `<linearGradient id="${uid}${id}" gradientUnits="userSpaceOnUse" x1="${n(from.x)}" y1="${n(from.y)}" x2="${n(to.x)}" y2="${n(to.y)}">${stops}</linearGradient>`;
  const side = clamp(1.6 * lamp.right, -1, 1);
  const round =
    stop(0, "#fff0cc", 0.42 * day) +
    stop(0.4, "#fff0cc", 0) +
    stop(0.55, "#2a1228", 0) +
    stop(1, "#2a1228", 0.62 - 0.5 * strength);
  return (
    line("hull", { x: 0, y: -165 }, { x: 0, y: -40 }, round) +
    line(
      "head",
      { x: 70 * side - 10, y: -100 },
      { x: -50 * side - 10, y: 70 },
      round,
    ) +
    line(
      "back",
      { x: 20, y: -60 },
      { x: 72, y: -10 },
      stop(0, "#5a2410", 0) + stop(1, "#5a2410", 0.55 - 0.35 * strength),
    ) +
    line(
      "ends",
      { x: MIDDLE, y: -330 },
      { x: MIDDLE - 40 * side, y: -110 },
      round,
    ) +
    // The lamp stands in the middle of the hull, and shines up into the head.
    `<radialGradient id="${uid}inner" gradientUnits="userSpaceOnUse" cx="${MIDDLE}" cy="-84" r="262" gradientTransform="translate(0 -57) scale(1 .32)">${stop(0, "#fff6bd", 1)}${stop(0.28, "#ffd25a", 0.95)}${stop(0.62, "#ff8a30", 0.62)}${stop(1, "#ff5a24", 0)}</radialGradient>` +
    `<radialGradient id="${uid}mind" gradientUnits="userSpaceOnUse" cx="14" cy="-26" r="92">${stop(0, "#fff8cc", 0.95)}${stop(0.45, "#ffe07a", 0.6)}${stop(1, "#ffb731", 0)}</radialGradient>`
  );
}

/** Stands with its feet at a point, on a place with so many units a metre. */
export function drawDragonBoat(
  evening: Evening,
  { x, y }: Point,
  metre: number,
): string {
  const { uid, strength } = evening;
  const size = metre / 1000;
  /** In the light of the hour, and after dark as its own lamp shows it. */
  const tone = (color: string, high: number, night: string, lit = 1) => {
    const at = y + high * size;
    const plain = paint(evening, color, at, {
      lit: lit * lightOn(evening, 0),
      open: 1.02,
    });
    // As soon as the lamp is on, it is drawn above the shade behind the words.
    return strength > 0
      ? mix(shaded(evening, plain, at, 1), night, strength)
      : plain;
  };
  const shape = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
  const line = (d: string, stroke: string, wide: number) =>
    `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${wide}" stroke-linecap="round"/>`;
  const over = (d: string, id: string) => shape(d, `url(#${uid}${id})`);

  const gold = tone(COLORS.gold, -140, LIT.gold, 1.3);
  const paleGold = tone("#f0b866", -240, LIT.pale, 1.3);
  const oar = tone("#f0b866", -240, LIT.oar, 1.3);
  const red = tone(COLORS.red, -140, LIT.red);
  const green = tone(COLORS.green, -240, LIT.green);
  const cream = tone(COLORS.cream, -240, LIT.cream, 1.2);
  const timber = tone(COLORS.wood, -30, LIT.wood);
  /** A light over a part, once the lamp is on. */
  const glow = (d: string, id: string) =>
    strength > 0
      ? `<path d="${d}" fill="url(#${uid}${id})" fill-opacity="${n(strength)}"/>`
      : "";

  const stand = [262, 508]
    .map((at) =>
      shape(
        `M${at - 44} 0L${at - 30} -58H${at - 14}L${at} -44L${at + 14} -58H${at + 30}L${at + 44} 0Z`,
        timber,
      ),
    )
    .join("");
  const edges = line(
    "M234 -57H246M280 -57H292M480 -57H492M526 -57H538",
    tone("#c89560", -58, "#e8a357", 1.4),
    5,
  );
  const rail = shape("M262 -20H508V-6H262Z", tone("#7c4f2b", -10, "#74391a"));

  const seat = edgeAt(286);
  const drum =
    shape(
      `M256 ${n(seat + 4)}Q246 ${n(seat - 26)} 256 ${n(seat - 54)}H314Q324 ${n(seat - 26)} 314 ${n(seat + 4)}Z`,
      tone("#a82a22", -190, "#c92a1b"),
    ) +
    line(
      `M255 ${n(seat - 44)}Q285 ${n(seat - 36)} 315 ${n(seat - 44)}`,
      gold,
      6,
    ) +
    `<ellipse cx="285" cy="${n(seat - 54)}" rx="30" ry="8" fill="${cream}"/>`;

  const oars = [352, 404, 456, 508, 560]
    .map((at) => {
      const top = edgeAt(at) - 46;
      const low = keelAt(at) - 4;
      return (
        line(`M${at - 16} ${n(top)}L${at + 14} ${n(low - 34)}`, oar, 7) +
        shape(
          `M${at + 5} ${n(low - 40)}L${at + 19} ${n(low - 44)}Q${at + 38} ${n(low - 8)} ${at + 34} ${n(low + 8)}Q${at + 24} ${n(low + 14)} ${at + 14} ${n(low + 10)}Q${at + 4} ${n(low - 10)} ${at + 5} ${n(low - 40)}Z`,
          oar,
        )
      );
    })
    .join("");

  const hull =
    shape(INSIDE, tone("#7a2a1c", -130, "#ffc35c", 0.6)) +
    drum +
    shape(HULL, tone(COLORS.green, -70, "#1e9a69")) +
    shape(RED_SIDE, red) +
    glow(HULL, "inner") +
    line(SCALES, tone(COLORS.gold, -140, LIT.wire, 1.3), 4.5) +
    over(HULL, "hull") +
    line(
      strip(edgeAt, edgeAt).split("L").slice(0, 19).join("L").replace("Z", ""),
      tone(COLORS.gold, -140, LIT.pale, 1.3),
      11,
    );

  const ends =
    shape(LOCKS, green) +
    shape(FINS, green) +
    shape(TUFT, green) +
    line(VEINS, tone("#1d5a48", -300, LIT.deep), 5) +
    shape(TAIL, red) +
    line(
      "M676 -262C684 -200 650 -140 580 -110M662 -270C670 -214 640 -160 566 -122",
      gold,
      5,
    ) +
    over(TAIL, "ends") +
    shape(NECK, red) +
    line(
      "M116 -238q14 16 26 0q12 16 24 0M112 -212q14 16 26 0q12 16 24 0M120 -186q14 16 26 0q14 16 28 0M136 -162q14 16 28 0q14 16 28 0",
      gold,
      5,
    ) +
    shape(THROAT, tone("#f0cb86", -220, "#ffdc86", 1.2)) +
    line(
      "M82 -236L102 -232M80 -212L102 -210M84 -188L108 -190M96 -166L122 -172M116 -148L138 -156",
      gold,
      5,
    ) +
    over(NECK, "ends");

  const dark = tone("#5c1518", -240, LIT.dark, 0.5);
  const white = tone("#fff8ea", -260, LIT.white, 1.3);
  const head =
    shape(HEAD.hornBack, tone("#b98a34", -350, "#d98f2c", 0.7)) +
    shape(HEAD.beard, green) +
    shape(HEAD.mouth, dark) +
    shape(HEAD.tongue, tone("#e2574c", -230, "#ff6650")) +
    shape(HEAD.teethBelow, white) +
    shape(HEAD.jaw, gold) +
    shape(HEAD.ear, green) +
    shape(HEAD.horn, cream) +
    shape(HEAD.skull, gold) +
    over(HEAD.jaw, "head") +
    over(HEAD.skull, "head") +
    over(HEAD.skull, "back") +
    glow(HEAD.jaw, "mind") +
    glow(HEAD.skull, "mind") +
    shape(HEAD.snout, tone("#ffd98a", -300, "#ffe9a6", 1.4)) +
    shape(HEAD.teeth, white) +
    line(HEAD.lip, red, 8) +
    line(HEAD.cheek, red, 6) +
    shape(HEAD.brow, tone(COLORS.red, -320, "#d92a17")) +
    `<circle cx="-12" cy="-46" r="17" fill="${white}"/>` +
    `<circle cx="-17" cy="-45" r="9.5" fill="${tone("#1d1420", -300, "#1d0f18")}"/>` +
    `<circle cx="-20" cy="-49" r="3" fill="${white}"/>` +
    `<ellipse cx="-92" cy="-38" rx="7" ry="5" fill="${dark}"/>` +
    line(HEAD.whiskers, paleGold, 6);

  return (
    shades(evening) +
    `<g transform="translate(${n(x)} ${n(y)})scale(${size.toFixed(4)})">` +
    rail +
    stand +
    edges +
    ends +
    hull +
    oars +
    `<g transform="translate(112 -262)scale(1.1)">${head}</g>` +
    "</g>"
  );
}
