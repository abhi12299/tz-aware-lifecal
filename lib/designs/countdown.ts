import { CAPTION, n, text, WIDTH } from "./svg";
import type { Design } from "./types";

/**
 * Background, empty numeral, liquid. A new set each month. The empty numeral
 * stands half way between the other two, so that the number can be read on
 * 1 January and the level still shows in June.
 */
const PALETTES: [string, string, string][] = [
  ["#1f3f66", "#6587b1", "#cde8f7"],
  ["#612a52", "#ad6098", "#ffb0bd"],
  ["#1d5240", "#44997c", "#d3ea6e"],
  ["#402d80", "#8573c1", "#ffcf4d"],
  ["#0c5358", "#358e94", "#ffb58f"],
  ["#a83420", "#d98471", "#ffe291"],
  ["#0b4a9c", "#5a8cce", "#ffd644"],
  ["#00614f", "#27a68f", "#ffe6b0"],
  ["#574316", "#9e8449", "#f5dd85"],
  ["#7c2b16", "#b9644e", "#ffab5c"],
  ["#3a4350", "#768295", "#f0cda8"],
  ["#771532", "#c56b86", "#f8e7d5"],
];

/**
 * Numerals drawn to fill any box: each is a line of even weight, so one digit
 * can be as wide as the screen and three can stand tall side by side. The box
 * is measured along the middle of the line, `t` is its thickness.
 */
function numeral(digit: string, w: number, h: number, t: number): string {
  const mid = h * 0.47;
  const round = (space: number) => Math.min(w / 2, space / 2);
  const outer = round(h / 2);
  const upper = Math.min(outer, round(mid));
  const lower = Math.min(outer, round(h - mid));
  /** Where an open end stops, clear of the curve it hangs from. */
  const hook = t * 0.55;
  /** Upright ends reach past the box to stand level with the round digits. */
  const foot = h + t / 2;
  const p = (...values: number[]) => values.map(n).join(" ");
  const cw = (r: number, x: number, y: number) =>
    `A${p(r, r)} 0 0 1 ${p(x, y)}`;
  const ccw = (r: number, x: number, y: number) =>
    `A${p(r, r)} 0 0 0 ${p(x, y)}`;

  const topBowl = `M${p(0, upper + hook)}V${n(upper)}${cw(upper, upper, 0)}H${n(w - upper)}${cw(upper, w, upper)}`;
  const bottomBowl = `V${n(h - lower)}${cw(lower, w - lower, h)}H${n(lower)}${cw(lower, 0, h - lower)}V${n(h - lower - hook)}`;

  switch (digit) {
    case "0":
      return `M${p(0, outer)}${cw(outer, outer, 0)}H${n(w - outer)}${cw(outer, w, outer)}V${n(h - outer)}${cw(outer, w - outer, h)}H${n(outer)}${cw(outer, 0, h - outer)}Z`;
    case "1":
      return `M${p(w * 0.06, 0)}H${n(w * 0.62)}V${n(foot)}`;
    case "2":
      return `${topBowl}V${n(mid * 0.7)}C${p(w, h * 0.64, 0, h * 0.6, 0, h)}H${n(w + t / 2)}`;
    case "3":
      return `${topBowl}V${n(mid - upper)}${cw(upper, w - upper, mid)}H${n(w * 0.3)}M${p(w - lower, mid)}${cw(lower, w, mid + lower)}${bottomBowl}`;
    case "4":
      return `M0 ${n(-t / 2)}V${n(h * 0.6)}H${n(w + t / 2)}M${p(w * 0.86, h * 0.3)}V${n(foot)}`;
    case "5":
      return `M${p(w + t * 0.3, 0)}H0V${n(mid * 0.92)}H${n(w - lower)}${cw(lower, w, mid * 0.92 + lower)}${bottomBowl}`;
    case "6":
      return `M${p(w, upper + hook)}V${n(upper)}${ccw(upper, w - upper, 0)}H${n(outer)}${ccw(outer, 0, outer)}V${n(h - lower)}${ccw(lower, lower, h)}H${n(w - lower)}${ccw(lower, w, h - lower)}V${n(mid + lower)}${ccw(lower, w - lower, mid)}H0`;
    case "7":
      return `M${n(-t / 2)} 0H${n(w)}V${n(h * 0.14)}C${p(w, h * 0.44, w * 0.3, h * 0.5, w * 0.3, foot)}`;
    case "8":
      return `M${p(upper, mid)}${cw(upper, 0, mid - upper)}V${n(upper)}${cw(upper, upper, 0)}H${n(w - upper)}${cw(upper, w, upper)}V${n(mid - upper)}${cw(upper, w - upper, mid)}ZM${p(lower, mid)}${ccw(lower, 0, mid + lower)}V${n(h - lower)}${ccw(lower, lower, h)}H${n(w - lower)}${ccw(lower, w, h - lower)}V${n(mid + lower)}${ccw(lower, w - lower, mid)}`;
    default:
      return `M${p(0, h - lower - hook)}V${n(h - lower)}${ccw(lower, lower, h)}H${n(w - outer)}${ccw(outer, w, h - outer)}V${n(upper)}${ccw(upper, w - upper, 0)}H${n(upper)}${ccw(upper, 0, upper)}V${n(h * 0.53 - upper)}${ccw(upper, upper, h * 0.53)}H${n(w)}`;
  }
}

/** A water surface, with two spare waves off the left edge to drift through. */
function surface(level: number, floor: number, swell: number): string {
  const wave = WIDTH / 2;
  let d = `M${-2 * wave} ${n(level)}`;
  for (let i = 0; i < 4; i++)
    d += `q${wave / 4} ${n(-swell)} ${wave / 2} 0t${wave / 2} 0`;
  return `${d}V${n(floor)}H${-2 * wave}Z`;
}

export const countdown: Design = {
  name: "Countdown",
  description:
    "Days left in the year, as large as the screen allows. The number fills up as the year does, in new colours each month.",
  draw({ height, year, month, dayOfYear, daysInYear, daysLeft, motion, uid }) {
    const [background, empty, liquid] = PALETTES[month - 1];
    const digits = [...String(daysLeft)];
    const top = height * 0.335;
    const bottom = height * 0.835;
    const margin = 84;
    const gap = 44;
    const cell =
      (WIDTH - 2 * margin - gap * (digits.length - 1)) / digits.length;
    const stroke = [0, 236, 136, 86][digits.length];

    const numerals = digits
      .map((digit, i) => {
        const x = margin + i * (cell + gap) + stroke / 2;
        return `<path transform="translate(${n(x)} ${n(top + stroke / 2)})" d="${numeral(digit, cell - stroke, bottom - top - stroke, stroke)}"/>`;
      })
      .join("");
    const outline = (color: string) =>
      `<g fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linejoin="round">${numerals}</g>`;

    const level = bottom - (dayOfYear / daysInYear) * (bottom - top);
    const rise = bottom - level + 60;
    // Shallow water makes small waves, and a full number has none left to show.
    const calm = Math.min(1, (bottom - level) / 90, (level - top) / 90 + 0.12);

    const style = motion
      ? `<style>
.${uid}level{animation:${uid}rise 2.8s cubic-bezier(.3,.7,.2,1) both}
.${uid}near{animation:${uid}drift 7s linear infinite}
.${uid}far{animation:${uid}drift 11s linear infinite reverse}
@keyframes ${uid}rise{from{transform:translateY(${n(rise)}px)}}
@keyframes ${uid}drift{to{transform:translateX(${WIDTH / 2}px)}}
</style>`
      : "";

    const label =
      daysLeft === 0
        ? `Last day of ${year}`
        : `${daysLeft === 1 ? "day" : "days"} left in ${year}`;

    return `${style}<defs><mask id="${uid}numerals" maskUnits="userSpaceOnUse" x="0" y="0" width="${WIDTH}" height="${n(height)}">${outline("#fff")}</mask></defs>
<rect width="${WIDTH}" height="${n(height)}" fill="${background}"/>
${outline(empty)}
<g mask="url(#${uid}numerals)"><g class="${uid}level"><path class="${uid}far" d="${surface(level - 14 * calm, height, 52 * calm)}" fill="${liquid}" opacity=".45"/><path class="${uid}near" d="${surface(level, height, 44 * calm)}" fill="${liquid}"/></g></g>
${text([{ value: label, fill: liquid }], { x: 500, y: height * CAPTION.y, size: CAPTION.size })}`;
  },
};
