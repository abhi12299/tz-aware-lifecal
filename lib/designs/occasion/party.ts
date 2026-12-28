import { hash } from "../land/canvas";
import { type Roof, roof } from "../land/roof";
import { mix, n } from "../svg";
import { type Evening, glowOf, light, stringColor } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import {
  bows,
  doorway,
  drawGlow,
  drawRoofLines,
  edgesOf,
  fairyLight,
  poolOf,
  rig,
} from "./rooftop";
import type { Festive } from "./scene";
import { METRES } from "./sizes";
import { drawBalloons } from "./sky";

/** New Year: a party on the roof, and fireworks beyond the town. */
export const party: Festive = {
  place: () => roof,
  isLate: true,
  draw(scene) {
    const { evening, isDark, isEve, isFalling, isFlying, minute, sky } = scene;
    // Paper is taken in when anything falls, and then the bulbs are on all day.
    if (isFalling && !isDark)
      return [
        { defs: glowOf(evening) + poolOf(evening) },
        scene.onNear(roof, (own, near) =>
          drawBulbs({ ...own, strength: Math.max(own.strength, 0.6) }, near),
        ),
      ];
    if (!isDark)
      return [
        scene.onNear(roof, drawPaper),
        ...(isFlying ? [scene.fly(drawBalloons(sky))] : []),
      ];
    return [
      {
        defs: glowOf(evening) + poolOf(evening),
        land: drawRoofLines(evening),
      },
      scene.onNear(roof, drawBulbs),
      scene.fireworks(fireworksAt(minute, isEve)),
    ];
  },
};

/** Most of them go up as the year begins, and some all evening on both days. */
function fireworksAt(minute: number, isEve: boolean): number {
  if (isEve && minute >= 23 * 60 + 50) return 10;
  if (!isEve && minute < 60) return 10;
  if (!isEve && minute < 120) return 4;
  return minute >= 12 * 60 ? 4 : 0;
}

/** Plain paper in the colours that such things are sold in. */
const PAPERS = [
  "#cf3f34",
  "#eaa92a",
  "#1f8f8a",
  "#d9622b",
  "#b83f7c",
  "#3a6fb8",
];
/** Paper flags on the string. After dark the bulbs above them light them. */
function flags(
  evening: Evening,
  { metre, room }: Roof,
  { at, long }: Pick<ReturnType<typeof rig>, "at" | "long">,
): string {
  const { seed, strength } = evening;
  const { wide, tall, gap } = METRES.flag;
  const count = Math.floor(long / (gap * metre));
  const half = (wide / 2) * metre;
  const aside = castOf(evening) * 0.7 * metre;
  return Array.from({ length: count }, (_, i) => {
    const { x, y } = at((i + 0.5) / count);
    const pick = hash(i, 5, seed);
    // A light wind lifts them, and turns some of them from the light.
    const tip = x + half * (0.15 + 0.7 * pick);
    const end = y + tall * metre * (0.92 + 0.12 * pick);
    const flag = (dx: number, dy: number, look: string) =>
      `<path d="M${n(x - half + dx)} ${n(y + dy)}H${n(x + half + dx)}L${n(tip + dx)} ${n(end + dy)}Z" ${look}/>`;
    const paper = PAPERS[i % PAPERS.length];
    const lit = lightOn(evening, 0) * (0.75 + 0.5 * pick);
    const fill = mix(
      paint(evening, paper, y, { lit }),
      mix(paper, "#2b1c22", 0.34),
      strength,
    );
    const face = flag(0, 0, `fill="${fill}"`);
    const shade = x + aside;
    if (shade - half < room.from || shade + half > room.to) return face;
    const dark = `fill="#22303c" fill-opacity="${n(0.15 * (1 - 0.6 * strength))}"`;
    return flag(aside, 0.4 * metre, dark) + face;
  }).join("");
}

/** New Year by day: flags on the string, and a paper chain. */
function drawPaper(evening: Evening, roof: Roof): string {
  const { metre } = roof;
  const { pole, string, ...rest } = rig(evening, roof);
  const { wide, tall } = METRES.link;
  const chain = bows(roof, wide * 0.8).map(({ x, y }, i) => {
    // It hangs before a wall in the shade, so it has to be paler than that.
    const paper = mix(PAPERS[(i * 5) % PAPERS.length], "#ffffff", 0.28);
    const color = paint(evening, paper, y, { open: 1.2 });
    const flat = i % 2 === 0;
    const [rx, ry] = flat ? [wide / 2, tall / 2] : [wide * 0.26, tall * 0.56];
    return `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx * metre)}" ry="${n(ry * metre)}" fill="none" stroke="${color}" stroke-width="${n(0.05 * metre)}"/>`;
  });
  return string + flags(evening, roof, rest) + pole + chain.join("");
}

/** New Year after dark: bulbs on every edge, and the warm light they give. */
function drawBulbs(evening: Evening, roof: Roof): string {
  const { seed } = evening;
  const { metre } = roof;
  const { pole, string, ...rest } = rig(evening, roof);
  const { gap, wide } = METRES.bulb;
  const count = Math.floor(rest.long / (gap * metre));
  const bulbs = Array.from({ length: count }, (_, i) => {
    const { x, y } = rest.at((i + 0.5) / count);
    return light(
      evening,
      { x, y: y + 0.05 * metre },
      {
        color: stringColor(i),
        wide: wide * metre * 0.72,
        glow: 0.5 * metre,
        dim: 0.9 + 0.1 * hash(i, 4, seed),
      },
    );
  });
  const fairy = fairyLight(evening, metre);
  return (
    drawGlow(evening, roof) +
    doorway(evening, roof) +
    edgesOf(roof).map(fairy).join("") +
    string +
    (evening.isFalling ? "" : flags(evening, roof, rest)) +
    pole +
    bulbs.join("") +
    bows(roof, 0.19).map(fairy).join("")
  );
}
