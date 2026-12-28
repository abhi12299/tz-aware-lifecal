import { moonlight, moonPhase } from "@/lib/calendar/sky";
import { moonPicture } from "./moon-disc";
import { CAPTION, clamp, daysLeftLabel, n, text, WIDTH } from "./svg";
import type { Design } from "./types";

const SKY = "#15304a";
const LIT = "#f6efdc";
/** The side in the dark, a little lighter than the sky so it can be found. */
const SHADOW = "#1b3850";
/** Dots from the middle of the Moon to its edge. */
const MAPPED = 128;

export const moon: Design = {
  name: "Moonlight",
  description:
    "The Moon as it looks now. Around it, one ray for each night of the year, as long as the Moon was bright.",
  draw({
    height,
    scale,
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

    // The map of the Moon is about this fine, so more dots would show no more.
    const dots = clamp(Math.round(r * scale), 32, MAPPED);
    const { size, link } = moonPicture({
      radius: dots,
      north: 0,
      sunward: phase < 0.5 ? 90 : 270,
      elongation: 180 - Math.abs(180 - phase * 360),
      color: LIT,
      sky: SHADOW,
      night: 1,
    });
    const wide = (size / 2 / dots) * r;

    const glow = 0.1 + moonlight(phase) * 0.4;

    return `${style}<defs>
<radialGradient id="${uid}glow"><stop offset=".4" stop-color="${LIT}" stop-opacity="${n(glow)}"/><stop offset="1" stop-color="${LIT}" stop-opacity="0"/></radialGradient>
</defs>
<rect width="${WIDTH}" height="${n(height)}" fill="${SKY}"/>
<circle class="${uid}glow" cx="500" cy="${n(cy)}" r="470" fill="url(#${uid}glow)"/>
${rays}
<g transform="translate(500 ${n(cy)})${latitude < 0 ? " rotate(180)" : ""}"><circle r="${r}" fill="${SHADOW}"/><image class="${uid}face" x="${n(-wide)}" y="${n(-wide)}" width="${n(2 * wide)}" height="${n(2 * wide)}" href="${link}"/><circle r="${r}" fill="none" stroke="#a9cbe6" stroke-opacity=".28" stroke-width="1.5"/></g>
${text([{ value: daysLeftLabel(daysLeft), fill: "#bfd3e6" }], { x: 500, y: height * CAPTION.y, size: CAPTION.size })}`;
  },
};
