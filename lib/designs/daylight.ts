import { yearProgress } from "@/lib/calendar/date";
import { hoursOfLight } from "@/lib/calendar/sky";
import { daysLeftLabel, n, text, WIDTH } from "./svg";
import type { Design } from "./types";

const NIGHT = "#1f1a4a";

/** From the edge of night inwards: sun altitude, colour lived, colour ahead. */
const BANDS = [
  { altitude: -18, past: "#4a2f86", future: "#272158" },
  { altitude: -12, past: "#8f3f94", future: "#2d2663" },
  { altitude: -6, past: "#e0607e", future: "#342c6f" },
  { altitude: -0.833, past: "url(#sun)", future: "#3d347d" },
];

/**
 * The screen is 24 hours wide and the year runs down it. Each day is a sliver
 * as wide as its daylight, so the outline is the shape of the year at the
 * viewer's latitude: a barrel in Delhi, an hourglass in Sydney.
 */
export const daylight: Design = {
  name: "Daylight",
  description:
    "Your year as hours of sun. Each day is as wide as its daylight where you live, with dusk glowing at the edges.",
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
    const top = height * 0.315;
    const bottom = height * 0.85;
    const y = (day: number) =>
      top + ((day - 1) / (daysInYear - 1)) * (bottom - top);
    const today = y(dayOfYear);

    const shape = (altitude: number) => {
      const edge = Array.from({ length: daysInYear }, (_, i) => ({
        y: y(i + 1),
        half: (hoursOfLight(i + 1, latitude, altitude) / 48) * WIDTH,
      }));
      const right = edge.map((p) => `${n(500 + p.half)} ${n(p.y)}`);
      const left = edge.map((p) => `${n(500 - p.half)} ${n(p.y)}`).reverse();
      return `M${right.join("L")}L${left.join("L")}Z`;
    };
    const shapes = BANDS.map((band) => ({ ...band, d: shape(band.altitude) }));
    const layer = (key: "past" | "future") =>
      shapes
        .map(
          (s) =>
            `<path d="${s.d}" fill="${s[key].replace("#sun", `#${uid}sun`)}"/>`,
        )
        .join("");

    // A rib at the start of each month, like the frame of a paper lantern.
    const ribs = Array.from({ length: 11 }, (_, i) => {
      const day = yearProgress({ year, month: i + 2, day: 1 }).dayOfYear;
      const half = (hoursOfLight(day, latitude, -18) / 48) * WIDTH;
      return `M${n(500 - half)} ${n(y(day))}H${n(500 + half)}`;
    }).join("");

    const style = motion
      ? `<style>
.${uid}past{animation:${uid}fill 2.6s cubic-bezier(.65,0,.25,1) both;transform-origin:0 ${n(top)}px}
.${uid}line{animation:${uid}fall 2.6s cubic-bezier(.65,0,.25,1) both}
.${uid}halo{animation:${uid}breathe 5s ease-in-out 2.6s infinite;transform-origin:500px ${n(today)}px}
@keyframes ${uid}fill{from{transform:scaleY(0)}}
@keyframes ${uid}fall{from{transform:translateY(${n(top - today)}px)}}
@keyframes ${uid}breathe{50%{transform:scale(1.35);opacity:.55}}
</style>`
      : "";

    return `${style}<defs>
<linearGradient id="${uid}sun" gradientUnits="userSpaceOnUse" x1="0" y1="${n(top)}" x2="0" y2="${n(bottom)}"><stop offset="0" stop-color="#ffe7b3"/><stop offset=".25" stop-color="#ffd27a"/><stop offset=".48" stop-color="#ffab4a"/><stop offset=".75" stop-color="#ffc774"/><stop offset="1" stop-color="#ffe3b0"/></linearGradient>
<radialGradient id="${uid}halo"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".3" stop-color="#fff3d6" stop-opacity=".5"/><stop offset="1" stop-color="#ffe2a8" stop-opacity="0"/></radialGradient>
<clipPath id="${uid}past"><rect class="${uid}past" x="0" y="${n(top)}" width="${WIDTH}" height="${n(today - top)}"/></clipPath>
</defs>
<rect width="${WIDTH}" height="${n(height)}" fill="${NIGHT}"/>
${layer("future")}
<g clip-path="url(#${uid}past)">${layer("past")}</g>
<path d="${ribs}" stroke="${NIGHT}" stroke-opacity=".3" stroke-width="2.5"/>
<g class="${uid}line"><rect x="0" y="${n(today - 1.5)}" width="${WIDTH}" height="3" fill="#fff"/><circle class="${uid}halo" cx="500" cy="${n(today)}" r="110" fill="url(#${uid}halo)"/><circle cx="500" cy="${n(today)}" r="24" fill="#fff"/></g>
${text([{ value: daysLeftLabel(daysLeft), fill: "#cfc6f5" }], { x: 500, y: height * 0.925, size: 34 })}`;
  },
};
