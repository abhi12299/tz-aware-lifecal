import { landscape, lightAt } from "./landscape";
import { clamp, daysLeftLabel, n, seededRandom, text, WIDTH } from "./svg";
import type { Design } from "./types";

export const horizon: Design = {
  name: "Long day",
  description:
    "The whole year as one day. The sun rises on 1 January and sets on 31 December, and each month adds a ridge to the view.",
  draw({ height, month, dayOfYear, daysInYear, daysLeft, motion, uid }) {
    const progress = (dayOfYear - 1) / (daysInYear - 1);
    const light = lightAt(progress);
    const land = landscape({ height, month, light, motion, uid });

    const sunAt = (p: number) => ({
      x: 110 + p * 780,
      y: height * (0.615 - Math.sin(p * Math.PI) * 0.235),
    });
    const sun = sunAt(progress);

    const arc = Array.from({ length: 61 }, (_, i) => sunAt(i / 60));
    const path = `M${arc.map((p) => `${n(p.x)} ${n(p.y)}`).join("L")}`;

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
</defs>
<rect width="${WIDTH}" height="${n(height)}" fill="url(#${uid}sky)"/>
${darkness > 0 ? `<g fill="#fff" opacity="${n(darkness * 0.85)}">${stars}</g>` : ""}
<path d="${path}" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="3" stroke-linecap="round" stroke-dasharray="0.1 15"/>
<g class="${uid}sun"><circle class="${uid}halo" cx="${n(sun.x)}" cy="${n(sun.y)}" r="290" fill="url(#${uid}halo)"/><circle cx="${n(sun.x)}" cy="${n(sun.y)}" r="56" fill="${light.sun}"/></g>
${land.ridges}
${text([{ value: daysLeftLabel(daysLeft), fill: "#ffffff" }], { x: 500, y: height * 0.925, size: 34 })}`;
  },
};
