import type { PlanetName } from "@/lib/astronomy/ephemeris";
import { JUPITER } from "./jupiter-map";
import { litShape } from "./moon-face";
import { clamp, n } from "./svg";

const RAD = Math.PI / 180;

/** Glow, and a size that lets each one show what it is known for. */
const LOOKS: Record<PlanetName, { glow: string; radius: number }> = {
  Mercury: { glow: "#d9d2c8", radius: 8 },
  Venus: { glow: "#fffbe8", radius: 13 },
  Mars: { glow: "#ff9a6b", radius: 11 },
  Jupiter: { glow: "#ffe9c4", radius: 17 },
  Saturn: { glow: "#f3d99a", radius: 12 },
};

/** Edges of Saturn's two bright rings, in Saturn radii, and their colours. */
const RINGS: [inner: number, outer: number, color: string][] = [
  [1.26, 1.5, "#8d7c5f"],
  [1.53, 1.94, "#f0dcae"],
  [2.04, 2.27, "#c9b48a"],
];
/** Rings seen edge-on all but vanish, so they are never drawn flatter. */
const LEAST_OPEN = 13;
/** Likewise the thinnest crescent, as a share of the way from new to new. */
const LEAST_LIT = 0.1;

/** How far a planet reaches from its middle, rings included. */
export function planetReach(name: PlanetName): number {
  const { radius } = LOOKS[name];
  return name === "Saturn" ? radius * RINGS[2][1] : radius;
}

/** Markings on a disc of radius 1, with north at the top. */
const MARKINGS: Record<"Mercury" | "Venus" | "Mars", string> = {
  Mercury: `<circle r="1" fill="#b3aaa0"/><g fill="#857c73"><circle cx="-.35" cy="-.3" r=".26"/><circle cx=".3" cy=".35" r=".2"/><circle cx=".45" cy="-.4" r=".13"/><circle cx="-.4" cy=".45" r=".14"/><circle cx="0" cy=".05" r=".1"/></g><g fill="#e6dfd6"><circle cx=".12" cy="-.55" r=".09"/><circle cx="-.1" cy=".62" r=".1"/><circle cx=".62" cy=".08" r=".08"/></g>`,
  Venus: `<circle r="1" fill="#fffaea"/><g fill="none" stroke="#f4e5bd" stroke-width=".2" stroke-linecap="round"><path d="M-.9-.42Q-.1-.12 .9-.5"/><path d="M-.95 .16Q0 .34 .95 .06"/><path d="M-.8 .64Q0 .76 .8 .54"/></g>`,
  Mars: `<circle r="1" fill="#e2905c"/><circle cx="-.15" cy="-.35" r=".55" fill="#f2b07a" fill-opacity=".55"/><g fill="#b0623f"><path d="M.16-.4Q.36-.3 .42-.02Q.7 .1 1 .06V.36Q.6 .46 .24 .34Q-.16 .5-.62 .36Q-.86 .34-1 .2V.06Q-.6 .02-.28 .14Q.04 .16 .14 .02Q.08-.2 .16-.4Z"/><ellipse cx="-.1" cy="-.68" rx=".5" ry=".09"/></g><ellipse cx=".46" cy=".62" rx=".22" ry=".12" fill="#f6c9a0" fill-opacity=".8"/>`,
};

/** Half of a flat ring, seen at a slant. */
function halfRing(
  inner: number,
  outer: number,
  open: number,
  side: "top" | "bottom",
): string {
  const [out, back] = side === "top" ? [1, 0] : [0, 1];
  return `M${n(-outer)} 0A${n(outer)} ${n(outer * open)} 0 0 ${out} ${n(outer)} 0H${n(inner)}A${n(inner)} ${n(inner * open)} 0 0 ${back} ${n(-inner)} 0Z`;
}

function saturn(r: number, lean: number, id: string): string {
  const open = Math.sin(Math.max(Math.abs(lean), LEAST_OPEN) * RAD);
  const half = (side: "top" | "bottom", shade: number) =>
    RINGS.map(
      ([inner, outer, color], i) =>
        `<path d="${halfRing(inner * r, outer * r, open, side)}" fill="${color}" fill-opacity="${i === 0 ? 0.45 : shade}"/>`,
    ).join("");
  // The near half of the rings hangs below the middle when north leans to us.
  const [far, near] =
    lean >= 0 ? (["top", "bottom"] as const) : (["bottom", "top"] as const);
  const dip = near === "bottom" ? 1 : -1;
  const band = (y: number, width: number, color: string) =>
    `<path d="M${-r} ${n(y * r)}Q0 ${n((y + dip * open * 0.7) * r)} ${r} ${n(y * r)}" stroke="${color}" stroke-width="${n(width * r)}"/>`;
  return `${half(far, 0.85)}<g clip-path="url(#${id}-disc)"><circle r="${r}" fill="#ecd29a"/><g fill="none">${band(-0.62, 0.3, "#c9ab74")}${band(-0.2, 0.14, "#d3b67e")}${band(0.12, 0.22, "#f8e7bd")}${band(0.5, 0.18, "#cfb078")}${band(0.8, 0.24, "#b99a66")}</g><path d="${halfRing(1.2 * r, 1.5 * r, open, near)}" fill="#5c4526" fill-opacity=".5"/><circle r="${r}" fill="url(#${id}-edge)"/></g>${half(near, 1)}`;
}

/**
 * One planet, drawn hundreds of times bigger than it looks so that you can tell
 * which it is. Tilt, phase and brightness are the real ones. Which face it
 * shows is not: Jupiter's Great Red Spot and the dark lands of Mars are always
 * turned this way.
 */
export function drawPlanet({
  name,
  x,
  y,
  magnitude,
  phase,
  sunward,
  north,
  lean,
  night,
  id,
}: {
  name: PlanetName;
  x: number;
  y: number;
  magnitude: number;
  phase: number;
  /** Where the Sun is, in degrees clockwise from the top. */
  sunward: number;
  /** Where the north pole points, and how far it leans toward us. */
  north: number;
  lean: number;
  /** Colour of the side in the dark. */
  night: string;
  id: string;
}): { defs: string; body: string } {
  const { glow, radius: r } = LOOKS[name];
  // 1 is Venus at its best, 0 is the faintest that is drawn.
  const shine = clamp((2 - magnitude) / 6.4, 0, 1);
  const halo = r * (2.1 + 2.6 * shine);
  // A crescent glows from its lit side, not from the middle of the disc.
  const unlit = (1 - Math.cos(phase * RAD)) / 2;
  const glowAt = {
    x: Math.sin(sunward * RAD) * r * unlit,
    y: -Math.cos(sunward * RAD) * r * unlit,
  };
  const edge = r / halo;
  const defs = [
    `<radialGradient id="${id}-glow"><stop offset="0" stop-color="${glow}" stop-opacity="${n(0.24 + 0.56 * shine)}"/><stop offset="${n(edge * 0.95)}" stop-color="${glow}" stop-opacity="${n(0.24 + 0.56 * shine)}"/><stop offset="${n(edge + (1 - edge) * 0.35)}" stop-color="${glow}" stop-opacity="${n(0.07 + 0.17 * shine)}"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient>`,
    `<radialGradient id="${id}-edge"><stop offset=".55" stop-color="#1a0f08" stop-opacity="0"/><stop offset=".85" stop-color="#1a0f08" stop-opacity=".16"/><stop offset="1" stop-color="#1a0f08" stop-opacity=".5"/></radialGradient>`,
  ];
  const place = `translate(${n(x)} ${n(y)})`;
  const turned = `rotate(${n(north)})`;

  const globe = () => {
    if (name === "Jupiter") {
      defs.push(
        `<pattern id="${id}-map" patternUnits="userSpaceOnUse" x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}"><image href="${JUPITER}" width="${2 * r}" height="${2 * r}"/></pattern>`,
      );
      return `<ellipse rx="${r}" ry="${n(r * 0.94)}" fill="url(#${id}-map)" transform="${turned}"/>`;
    }
    if (name === "Saturn") {
      defs.push(
        `<clipPath id="${id}-disc"><ellipse rx="${r}" ry="${n(r * 0.92)}"/></clipPath>`,
      );
      return `<g transform="${turned}">${saturn(r, lean, id)}</g>`;
    }
    // The nearer planets go through phases, like the Moon.
    const lit = `rotate(${n(sunward - 90)})`;
    const shape = litShape(clamp((180 - phase) / 360, LEAST_LIT, 0.5), r);
    defs.push(
      `<clipPath id="${id}-disc"><path d="${shape}" transform="${lit}"/></clipPath>`,
    );
    const cap =
      name === "Mars"
        ? `<ellipse cy="${lean >= 0 ? -0.86 : 0.86}" rx=".42" ry=".17" fill="#fff"/>`
        : "";
    return `<g clip-path="url(#${id}-disc)"><g transform="${turned} scale(${r})">${MARKINGS[name]}${cap}</g><circle r="${r}" fill="url(#${id}-edge)" opacity="${n(1 - unlit)}"/></g>`;
  };
  const body = globe();
  const dark =
    unlit > 0.1 ? `<circle r="${r}" fill="${night}" fill-opacity=".42"/>` : "";
  return {
    defs: defs.join(""),
    body: `<g transform="${place}"><circle cx="${n(glowAt.x)}" cy="${n(glowAt.y)}" r="${n(halo)}" fill="url(#${id}-glow)"/>${dark}${body}</g>`,
  };
}
