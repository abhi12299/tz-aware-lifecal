import {
  clamp,
  colorAt,
  daysLeftLabel,
  mix,
  n,
  seededRandom,
  text,
  WIDTH,
} from "./svg";
import type { Design } from "./types";

type Stops = [number, string][];

/** Light through the year: dawn on 1 January, nightfall on 31 December. */
const COLORS: Record<
  "high" | "middle" | "low" | "sun" | "far" | "near",
  Stops
> = {
  high: [
    [0, "#1c2350"],
    [0.12, "#2b5a92"],
    [0.35, "#1f6fb0"],
    [0.6, "#2a699f"],
    [0.69, "#365c97"],
    [0.78, "#3b4c85"],
    [0.9, "#2b2657"],
    [1, "#10122f"],
  ],
  middle: [
    [0, "#6a4d8c"],
    [0.12, "#7fabc9"],
    [0.35, "#5fa8d8"],
    [0.6, "#84afc6"],
    [0.69, "#c0a3b4"],
    [0.78, "#cf8270"],
    [0.9, "#a13f63"],
    [1, "#33285f"],
  ],
  low: [
    [0, "#f3a78c"],
    [0.12, "#fbdcae"],
    [0.35, "#d3ecf1"],
    [0.6, "#f8e5b8"],
    [0.78, "#ffc772"],
    [0.9, "#ff8d50"],
    [1, "#a0466a"],
  ],
  sun: [
    [0, "#ffd9b8"],
    [0.35, "#fffdf2"],
    [0.6, "#fff3cf"],
    [0.9, "#ffd08a"],
    [1, "#ff9d6e"],
  ],
  far: [
    [0, "#b0708c"],
    [0.12, "#7c9dc0"],
    [0.35, "#7bb0d2"],
    [0.6, "#86aeb8"],
    [0.69, "#b08e9c"],
    [0.78, "#b87c74"],
    [0.9, "#98506a"],
    [1, "#6b3658"],
  ],
  near: [
    [0, "#2a2150"],
    [0.12, "#1c3659"],
    [0.35, "#143c58"],
    [0.6, "#1f4556"],
    [0.78, "#352c4c"],
    [0.9, "#221b40"],
    [1, "#0c0f28"],
  ],
};

function ridge(index: number, base: number, height: number): string {
  const random = seededRandom(index * 97 + 13);
  const waves = [1.3, 2.7, 5.3, 11, 23].map((frequency, i) => ({
    frequency: frequency * (0.8 + random() * 0.5),
    phase: random() * Math.PI * 2,
    size: 1 / (i + 1) ** 1.35,
  }));
  // Far ridges are tall and jagged, near ones low and smooth.
  const relief = height * (0.034 - index * 0.0013);
  const points = Array.from({ length: 101 }, (_, i) => {
    const x = i / 100;
    const lift = waves.reduce(
      (sum, w, k) =>
        sum +
        Math.sin(x * w.frequency * Math.PI * 2 + w.phase) *
          w.size *
          (k > 2 ? 1 - index / 14 : 1),
      0,
    );
    return `${n(x * (WIDTH + 80) - 40)} ${n(base - lift * relief)}`;
  });
  return `M${points.join("L")}V${n(height + 200)}H-40Z`;
}

export const horizon: Design = {
  name: "Long day",
  description:
    "The whole year as one day. The sun rises on 1 January and sets on 31 December, and each month adds a ridge to the view.",
  draw({ height, month, dayOfYear, daysInYear, daysLeft, motion, uid }) {
    const progress = (dayOfYear - 1) / (daysInYear - 1);
    const at = (part: keyof typeof COLORS) => colorAt(COLORS[part], progress);

    const farthest = height * 0.63;
    const sunAt = (p: number) => ({
      x: 110 + p * 780,
      y: height * (0.615 - Math.sin(p * Math.PI) * 0.235),
    });
    const sun = sunAt(progress);

    const arc = Array.from({ length: 61 }, (_, i) => sunAt(i / 60));
    const path = `M${arc.map((p) => `${n(p.x)} ${n(p.y)}`).join("L")}`;

    // Ridges for months gone by are land; months to come are only outlines.
    const ridges = Array.from({ length: 12 }, (_, i) => {
      const depth = i / 11;
      const line = ridge(i, farthest + height * 0.262 * depth ** 0.92, height);
      const color = mix(at("far"), at("near"), depth ** 0.8);
      const isFront = i === month - 1;
      const shape =
        i < month
          ? `<path d="${line}" fill="${isFront ? `url(#${uid}front)` : color}"/>`
          : `<path d="${line}" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="2"/>`;
      return motion
        ? `<g class="${uid}ridge" style="animation-delay:${i * 70}ms">${shape}</g>`
        : shape;
    }).join("");
    const frontDepth = (month - 1) / 11;
    const frontTop = 0.6 + 0.262 * frontDepth ** 0.92;
    const frontColor = mix(at("far"), at("near"), frontDepth ** 0.8);

    const darkness = clamp((Math.abs(progress - 0.46) - 0.38) / 0.12, 0, 1);
    const random = seededRandom(2024);
    const stars = Array.from({ length: 70 }, (_, i) => {
      const x = random() * WIDTH;
      const y = random() ** 1.3 * height * 0.5;
      const r = 1 + random() * 1.9;
      const twinkle =
        motion && i % 5 === 0
          ? ` class="${uid}star" style="animation-delay:${i * 90}ms"`
          : "";
      return `<circle${twinkle} cx="${n(x)}" cy="${n(y)}" r="${n(r)}"/>`;
    }).join("");

    const travel = Array.from({ length: 13 }, (_, i) => {
      const p = sunAt((progress * i) / 12);
      return `${n((i / 12) * 100)}%{transform:translate(${n(p.x - sun.x)}px,${n(p.y - sun.y)}px)}`;
    }).join("");
    const style = motion
      ? `<style>
.${uid}ridge{animation:${uid}rise 1.4s cubic-bezier(.23,1,.32,1) both}
.${uid}sun{animation:${uid}travel 3.2s cubic-bezier(.45,.05,.2,1) both}
.${uid}halo{animation:${uid}breathe 6s ease-in-out infinite;transform-origin:${n(sun.x)}px ${n(sun.y)}px}
.${uid}star{animation:${uid}twinkle 3.4s ease-in-out infinite}
@keyframes ${uid}rise{from{transform:translateY(${n(height * 0.09)}px);opacity:0}}
@keyframes ${uid}travel{${travel}}
@keyframes ${uid}breathe{50%{transform:scale(1.14)}}
@keyframes ${uid}twinkle{50%{opacity:.25}}
</style>`
      : "";

    return `${style}<defs>
<linearGradient id="${uid}sky" x1="0" y1="0" x2="0" y2="1"><stop offset=".08" stop-color="${at("high")}"/><stop offset=".42" stop-color="${at("middle")}"/><stop offset=".66" stop-color="${at("low")}"/></linearGradient>
<linearGradient id="${uid}front" gradientUnits="userSpaceOnUse" x1="0" y1="${n(frontTop * height)}" x2="0" y2="${n(height * 0.92)}"><stop offset="0" stop-color="${frontColor}"/><stop offset="1" stop-color="${at("near")}"/></linearGradient>
<radialGradient id="${uid}halo"><stop offset="0" stop-color="${at("sun")}" stop-opacity=".75"/><stop offset=".35" stop-color="${at("sun")}" stop-opacity=".22"/><stop offset="1" stop-color="${at("sun")}" stop-opacity="0"/></radialGradient>
</defs>
<rect width="${WIDTH}" height="${n(height)}" fill="url(#${uid}sky)"/>
${darkness > 0 ? `<g fill="#fff" opacity="${n(darkness * 0.85)}">${stars}</g>` : ""}
<path d="${path}" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="3" stroke-linecap="round" stroke-dasharray="0.1 15"/>
<g class="${uid}sun"><circle class="${uid}halo" cx="${n(sun.x)}" cy="${n(sun.y)}" r="290" fill="url(#${uid}halo)"/><circle cx="${n(sun.x)}" cy="${n(sun.y)}" r="56" fill="${at("sun")}"/></g>
${ridges}
${text([{ value: daysLeftLabel(daysLeft), fill: "#ffffff" }], { x: 500, y: height * 0.925, size: 34 })}`;
  },
};
