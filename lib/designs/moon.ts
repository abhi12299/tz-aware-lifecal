import { moonlight, moonPhase } from "@/lib/calendar/sky";
import { daysLeftLabel, n, text, WIDTH } from "./svg";
import type { Design } from "./types";

const SKY = "#15304a";
const LIT = "#f6efdc";

/** The dark plains you can pick out by eye, on a face of radius 1. */
const MARIA: [number, number, number, number][] = [
  [-0.28, -0.44, 0.3, 0.25],
  [0.2, -0.4, 0.17, 0.16],
  [0.38, -0.12, 0.2, 0.17],
  [0.72, -0.28, 0.1, 0.13],
  [0.62, 0.08, 0.12, 0.17],
  [0.42, 0.18, 0.1, 0.12],
  [-0.58, -0.04, 0.25, 0.42],
  [-0.24, 0.3, 0.18, 0.14],
  [-0.56, 0.42, 0.12, 0.11],
  [0.0, -0.8, 0.36, 0.05],
];

/** Outline of the lit part. The edge of the shadow is half an ellipse. */
function litShape(phase: number, r: number): string {
  const bulge = Math.cos(phase * 2 * Math.PI) * r;
  const waxing = phase < 0.5;
  const limb = waxing ? 1 : 0;
  const shadow = bulge > 0 === waxing ? 0 : 1;
  return `M0 ${-r}A${r} ${r} 0 0 ${limb} 0 ${r}A${n(Math.abs(bulge))} ${r} 0 0 ${shadow} 0 ${-r}Z`;
}

export const moon: Design = {
  name: "Moonlight",
  description:
    "Tonight’s real moon. Around it, one ray for each night of the year, as long as the moon was bright.",
  draw({
    height,
    year,
    dayOfYear,
    daysInYear,
    daysLeft,
    latitude,
    motion,
    uid,
  }) {
    const cy = height * 0.585;
    const r = 236;
    const phaseOn = (day: number) =>
      moonPhase(new Date(Date.UTC(year, 0, day, 12)));
    const phase = phaseOn(dayOfYear);

    const rays = Array.from({ length: daysInYear }, (_, i) => {
      const day = i + 1;
      const angle = (i / daysInYear) * 2 * Math.PI - Math.PI / 2;
      const isToday = day === dayOfYear;
      // Today's ray starts further in, so it stands out even at new moon.
      const inner = isToday ? 268 : 308;
      const outer = 322 + moonlight(phaseOn(day)) * 118;
      const from = `${n(500 + Math.cos(angle) * inner)} ${n(cy + Math.sin(angle) * inner)}`;
      const to = `${n(500 + Math.cos(angle) * outer)} ${n(cy + Math.sin(angle) * outer)}`;
      const color = isToday ? "#ffc24d" : day < dayOfYear ? LIT : "#3f6284";
      const width = isToday ? 8 : 3.1;
      const lit = motion && day <= dayOfYear;
      return `<path${lit ? ` class="${uid}ray" style="animation-delay:${i * 6}ms"` : ""} d="M${from}L${to}" stroke="${color}" stroke-width="${width}"/>`;
    }).join("");

    const maria = MARIA.map(
      ([x, y, rx, ry]) =>
        `<ellipse cx="${n(x * r)}" cy="${n(y * r)}" rx="${n(rx * r)}" ry="${n(ry * r)}"/>`,
    ).join("");

    const style = motion
      ? `<style>
.${uid}ray{animation:${uid}ray .5s ease-out both}
.${uid}face{animation:${uid}face 2.4s ease-out both}
.${uid}glow{animation:${uid}glow 7s ease-in-out infinite;transform-origin:500px ${n(cy)}px}
@keyframes ${uid}ray{from{opacity:.12}}
@keyframes ${uid}face{from{opacity:0}}
@keyframes ${uid}glow{50%{transform:scale(1.08);opacity:.7}}
</style>`
      : "";

    const glow = 0.1 + moonlight(phase) * 0.4;

    return `${style}<defs>
<radialGradient id="${uid}glow"><stop offset=".4" stop-color="${LIT}" stop-opacity="${n(glow)}"/><stop offset="1" stop-color="${LIT}" stop-opacity="0"/></radialGradient>
<radialGradient id="${uid}disc" cx=".45" cy=".42" r=".62"><stop offset="0" stop-color="#fffaf0"/><stop offset=".7" stop-color="${LIT}"/><stop offset="1" stop-color="#d5cbb2"/></radialGradient>
<filter id="${uid}soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="13"/></filter>
<filter id="${uid}edge" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
<clipPath id="${uid}face"><circle r="${r}"/></clipPath>
<mask id="${uid}lit" maskUnits="userSpaceOnUse" x="${-r - 20}" y="${-r - 20}" width="${2 * r + 40}" height="${2 * r + 40}"><path d="${litShape(phase, r)}" fill="#fff" filter="url(#${uid}edge)"/></mask>
</defs>
<rect width="${WIDTH}" height="${n(height)}" fill="${SKY}"/>
<circle class="${uid}glow" cx="500" cy="${n(cy)}" r="470" fill="url(#${uid}glow)"/>
${rays}
<g transform="translate(500 ${n(cy)})${latitude < 0 ? " rotate(180)" : ""}"><circle r="${r}" fill="#24435f"/><g class="${uid}face"><g mask="url(#${uid}lit)"><g clip-path="url(#${uid}face)"><circle r="${r}" fill="url(#${uid}disc)"/><g fill="#a99f8c" opacity=".55" filter="url(#${uid}soft)">${maria}</g></g></g></g></g>
${text([{ value: daysLeftLabel(daysLeft), fill: "#bfd3e6" }], { x: 500, y: height * 0.925, size: 34 })}`;
  },
};
