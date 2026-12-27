import { landscape, lightAt } from "./landscape";
import {
  CAPTION,
  clamp,
  daysLeftLabel,
  mix,
  n,
  seededRandom,
  text,
  WIDTH,
} from "./svg";
import type { Design } from "./types";

export const horizon: Design = {
  name: "Long day",
  description:
    "The whole year as one day. The sun rises on 1 January and sets on 31 December, and each month adds a ridge to the view.",
  draw({ height, year, month, dayOfYear, daysInYear, daysLeft, motion, uid }) {
    const progress = (dayOfYear - 1) / (daysInYear - 1);
    const light = lightAt(progress);
    const land = landscape({ height, month, light, motion, uid });

    const sunAt = (p: number) => ({
      x: 110 + p * 780,
      y: height * (0.615 - Math.sin(p * Math.PI) * 0.235),
    });
    const sun = sunAt(progress);

    // The year's path, stronger where it has been, with a point for the first
    // of each month.
    const arc = (from: number, to: number) => {
      const points = Array.from({ length: 61 }, (_, i) =>
        sunAt(from + ((to - from) * i) / 60),
      );
      return `M${points.map((p) => `${n(p.x)} ${n(p.y)}`).join("L")}`;
    };
    const isPale = progress > 0.12 && progress < 0.72;
    const ink = isPale ? light.near : "#ffffff";
    const [past, ahead] = isPale ? [0.6, 0.34] : [0.75, 0.36];
    const months = Array.from({ length: 12 }, (_, i) => {
      const start = Date.UTC(year, i, 1) - Date.UTC(year, 0, 1);
      const p = start / 86_400_000 / (daysInYear - 1);
      const { x, y } = sunAt(p);
      if (Math.hypot(x - sun.x, y - sun.y) < 72) return "";
      return `<circle cx="${n(x)}" cy="${n(y)}" r="5" fill-opacity="${p <= progress ? past + 0.2 : ahead + 0.14}"/>`;
    }).join("");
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
${land.style}
.${uid}sun{animation:${uid}travel 3.2s cubic-bezier(.45,.05,.2,1) both}
.${uid}halo{animation:${uid}breathe 6s ease-in-out infinite;transform-origin:${n(sun.x)}px ${n(sun.y)}px}
.${uid}star{animation:${uid}twinkle 3.4s ease-in-out infinite}
@keyframes ${uid}travel{${travel}}
@keyframes ${uid}breathe{50%{transform:scale(1.14)}}
@keyframes ${uid}twinkle{50%{opacity:.25}}
</style>`
      : "";

    return `${style}<defs>
${land.defs}
<radialGradient id="${uid}halo"><stop offset="0" stop-color="${light.sun}" stop-opacity=".75"/><stop offset=".35" stop-color="${light.sun}" stop-opacity=".22"/><stop offset="1" stop-color="${light.sun}" stop-opacity="0"/></radialGradient>
<radialGradient id="${uid}disc"><stop offset="0" stop-color="${mix("#fffbea", light.sun, 0.3)}"/><stop offset=".6" stop-color="${light.sun}"/><stop offset="1" stop-color="${mix(light.sun, "#ff9f45", 0.42)}"/></radialGradient>
</defs>
<rect width="${WIDTH}" height="${n(height)}" fill="url(#${uid}sky)"/>
${darkness > 0 ? `<g fill="#fff" opacity="${n(darkness * 0.85)}">${stars}</g>` : ""}
<g fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-dasharray="0.1 15"><path d="${arc(0, progress)}" stroke-opacity="${past}"/><path d="${arc(progress, 1)}" stroke-opacity="${ahead}"/></g>
<g fill="${ink}">${months}</g>
<g class="${uid}sun"><circle class="${uid}halo" cx="${n(sun.x)}" cy="${n(sun.y)}" r="290" fill="url(#${uid}halo)"/><circle cx="${n(sun.x)}" cy="${n(sun.y)}" r="56" fill="url(#${uid}disc)"/></g>
${land.ridges}
${text([{ value: daysLeftLabel(daysLeft), fill: "#ffffff" }], { x: 500, y: height * CAPTION.y, size: CAPTION.size })}`;
  },
};
