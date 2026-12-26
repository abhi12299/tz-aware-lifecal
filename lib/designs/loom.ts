import { dateFromDayOfYear } from "@/lib/calendar/date";
import { daysLeftLabel, n, text, WIDTH } from "./svg";
import type { Design } from "./types";

const WALL = "#2b3a4a";
const MADDER = "#b5382c";
const INDIGO = "#1d2b56";
const IVORY = "#efe0bd";
const SAFFRON = "#e2a032";
const SAGE = "#5f8a78";
const ROSE = "#d98a7a";

const COLUMNS = 50;
const DAYS_PER_ROW = 5;
const KNOTS_PER_DAY = COLUMNS / DAYS_PER_ROW;
const MS_PER_ROW = 36;

/** One stripe of the rug per month: field, motif, motif centre, repeat width. */
const MONTHS: [string, string, string, number][] = [
  [INDIGO, IVORY, MADDER, 10],
  [MADDER, SAFFRON, INDIGO, 6],
  [IVORY, SAGE, MADDER, 10],
  [SAGE, IVORY, INDIGO, 8],
  [MADDER, IVORY, SAFFRON, 14],
  [SAFFRON, INDIGO, MADDER, 6],
  [INDIGO, SAFFRON, ROSE, 10],
  [IVORY, MADDER, INDIGO, 14],
  [SAGE, SAFFRON, MADDER, 6],
  [MADDER, IVORY, INDIGO, 10],
  [INDIGO, ROSE, IVORY, 8],
  [SAFFRON, MADDER, IVORY, 14],
];

function knotColor(column: number, row: number, month: number, start: number) {
  const fromEdge = Math.min(column, COLUMNS - 1 - column);
  if (fromEdge === 0) return INDIGO;
  if (fromEdge < 3) return (row + fromEdge) % 4 < 2 ? IVORY : MADDER;
  if (fromEdge === 3) return INDIGO;

  const [field, motif, centre, repeat] = MONTHS[month - 1];
  const line = row - start;
  if (line === 0) return INDIGO;
  // Stepped diamonds, mirrored about the middle of the rug like a real kilim.
  const across = Math.abs(column - (COLUMNS - 1) / 2);
  const sideways = Math.abs((across % repeat) - repeat / 2);
  const distance = sideways + Math.abs(line - 3.2) * 1.35;
  if (distance < repeat * 0.2) return centre;
  if (distance < repeat * 0.46) return motif;
  return field;
}

/** Each day ties ten knots; days still to come are bare threads. */
export const loom: Design = {
  name: "Loom",
  description:
    "A rug that weaves itself. Every day ties ten more knots, and each month brings its own pattern.",
  draw({ height, year, dayOfYear, daysInYear, daysLeft, motion, uid }) {
    const rows = Math.ceil(daysInYear / DAYS_PER_ROW);
    const top = height * 0.325;
    const bottom = height * 0.845;
    const knotWidth = 15.6;
    const knotHeight = (bottom - top) / rows;
    const left = (WIDTH - COLUMNS * knotWidth) / 2;
    const width = COLUMNS * knotWidth;
    const fringe = height * 0.022;

    const currentRow = Math.floor((dayOfYear - 1) / DAYS_PER_ROW);
    const todayStart = ((dayOfYear - 1) % DAYS_PER_ROW) * KNOTS_PER_DAY;
    const wovenTo = todayStart + KNOTS_PER_DAY;

    let month = 0;
    let start = 0;
    const woven: string[] = [];
    for (let row = 0; row <= currentRow; row++) {
      const rowMonth = dateFromDayOfYear(year, row * DAYS_PER_ROW + 1).month;
      if (rowMonth !== month) {
        month = rowMonth;
        start = row;
      }
      const end = row === currentRow ? wovenTo : COLUMNS;
      const runs: string[] = [];
      let from = 0;
      for (let column = 1; column <= end; column++) {
        const color = knotColor(from, row, month, start);
        if (column < end && knotColor(column, row, month, start) === color)
          continue;
        runs.push(
          `<rect x="${n(left + from * knotWidth)}" y="${n(top + row * knotHeight)}" width="${n((column - from) * knotWidth + 0.4)}" height="${n(knotHeight + 0.4)}" fill="${color}"/>`,
        );
        from = column;
      }
      runs.push(
        `<rect x="${n(left)}" y="${n(top + row * knotHeight)}" width="${n(end * knotWidth)}" height="${n(knotHeight)}" fill="url(#${uid}weave)"/>`,
      );
      woven.push(
        motion
          ? `<g class="${uid}row" style="animation-delay:${row * MS_PER_ROW}ms">${runs.join("")}</g>`
          : runs.join(""),
      );
    }

    const threads = Array.from({ length: COLUMNS }, (_, i) => {
      const x = left + (i + 0.5) * knotWidth;
      const sag = i % 3 === 0 ? 0.8 : i % 3 === 1 ? 1 : 0.9;
      return `<path d="M${n(x)} ${n(top - 14)}V${n(bottom + fringe * sag)}"/>`;
    }).join("");

    const rowTop = top + currentRow * knotHeight;
    const todayX = left + todayStart * knotWidth;
    const todayWidth = KNOTS_PER_DAY * knotWidth;
    const shuttleX = todayX + todayWidth;
    const shuttleY = rowTop + knotHeight / 2;

    // The shuttle crosses from side to side on its way down to today's row.
    const passes = 2 * Math.ceil(currentRow / 9) + 1;
    const weaving = Array.from({ length: passes + 1 }, (_, i) => {
      const side = i % 2 === 0 ? left : left + width;
      const x = i === passes ? 0 : side - shuttleX;
      const y = (i / passes - 1) * currentRow * knotHeight;
      return `${n((i / passes) * 100)}%{transform:translate(${n(x)}px,${n(y)}px)}`;
    }).join("");
    const weavingTime = currentRow * MS_PER_ROW + 200;

    const style = motion
      ? `<style>
.${uid}row{animation:${uid}row .5s cubic-bezier(.23,1,.32,1) both}
.${uid}weaving{animation:${uid}weaving ${weavingTime}ms linear both}
.${uid}shuttle{animation:${uid}shuttle 4.5s cubic-bezier(.65,0,.35,1) ${weavingTime + 300}ms infinite}
@keyframes ${uid}row{from{opacity:0;transform:translateX(-26px)}}
@keyframes ${uid}weaving{${weaving}}
@keyframes ${uid}shuttle{0%,100%{transform:translateX(0)}45%,55%{transform:translateX(-${n(todayWidth)}px)}}
</style>`
      : "";

    return `${style}<defs>
<pattern id="${uid}weave" width="${n(knotWidth)}" height="${n(knotHeight)}" patternUnits="userSpaceOnUse" x="${n(left)}" y="${n(top)}"><rect width="${n(knotWidth)}" height="${n(knotHeight * 0.16)}" fill="#000" opacity=".26"/><rect width="1.6" height="${n(knotHeight)}" fill="#000" opacity=".16"/><rect y="${n(knotHeight * 0.3)}" width="${n(knotWidth)}" height="${n(knotHeight * 0.2)}" fill="#fff" opacity=".09"/></pattern>
<linearGradient id="${uid}rod" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e3b878"/><stop offset="1" stop-color="#8a5a2c"/></linearGradient>
</defs>
<rect width="${WIDTH}" height="${n(height)}" fill="${WALL}"/>
<g stroke="${IVORY}" stroke-width="2.4" stroke-opacity=".55" fill="none">${threads}</g>
${woven.join("")}
<rect x="${n(left - 34)}" y="${n(top - 26)}" width="${n(width + 68)}" height="20" rx="10" fill="url(#${uid}rod)"/>
<g class="${uid}weaving"><g class="${uid}shuttle"><path d="M${n(shuttleX - 62)} ${n(shuttleY)}q62 -34 124 0q-62 34 -124 0Z" fill="url(#${uid}rod)" stroke="#5d3a19" stroke-width="2"/><rect x="${n(shuttleX - 26)}" y="${n(shuttleY - 6)}" width="52" height="12" rx="6" fill="${MADDER}"/></g></g>
${text([{ value: daysLeftLabel(daysLeft), fill: IVORY }], { x: 500, y: height * 0.925, size: 34 })}`;
  },
};
