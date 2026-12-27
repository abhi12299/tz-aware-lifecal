import type { Terrain } from "@/lib/terrain/terrain";
import { groundLight, type Scenery, sceneLine, scenery } from "./scenery";
import { colorAt, mix, n, seededRandom, WIDTH } from "./svg";

type Stops = [number, string][];
type LightPart = "high" | "middle" | "low" | "sun" | "far" | "near";
export type Light = Record<LightPart, string>;

/**
 * Light from dawn (0) through noon (about 0.45) to nightfall (1), with full
 * night at either end.
 */
const LIGHT: Record<LightPart, Stops> = {
  high: [
    [-0.15, "#070a1d"],
    [0, "#1c2350"],
    [0.12, "#2b5a92"],
    [0.35, "#1f6fb0"],
    [0.6, "#2a699f"],
    [0.69, "#365c97"],
    [0.78, "#3b4c85"],
    [0.9, "#2b2657"],
    [1, "#10122f"],
    [1.15, "#070a1d"],
  ],
  middle: [
    [-0.15, "#121a3f"],
    [0, "#6a4d8c"],
    [0.12, "#7fabc9"],
    [0.35, "#5fa8d8"],
    [0.6, "#84afc6"],
    [0.69, "#c0a3b4"],
    [0.78, "#cf8270"],
    [0.9, "#a13f63"],
    [1, "#33285f"],
    [1.15, "#121a3f"],
  ],
  low: [
    [-0.15, "#26305f"],
    [0, "#f3a78c"],
    [0.12, "#fbdcae"],
    [0.35, "#d3ecf1"],
    [0.6, "#f8e5b8"],
    [0.78, "#ffc772"],
    [0.9, "#ff8d50"],
    [1, "#a0466a"],
    [1.15, "#26305f"],
  ],
  sun: [
    [0, "#ffd9b8"],
    [0.35, "#fffdf2"],
    [0.6, "#fff3cf"],
    [0.9, "#ffd08a"],
    [1, "#ff9d6e"],
  ],
  far: [
    [-0.15, "#232c54"],
    [0, "#b0708c"],
    [0.12, "#7c9dc0"],
    [0.35, "#7bb0d2"],
    [0.6, "#86aeb8"],
    [0.69, "#b08e9c"],
    [0.78, "#b87c74"],
    [0.9, "#98506a"],
    [1, "#6b3658"],
    [1.15, "#232c54"],
  ],
  near: [
    [-0.15, "#080b1c"],
    [0, "#2a2150"],
    [0.12, "#1c3659"],
    [0.35, "#143c58"],
    [0.6, "#1f4556"],
    [0.78, "#352c4c"],
    [0.9, "#221b40"],
    [1, "#0c0f28"],
    [1.15, "#080b1c"],
  ],
};

export function lightAt(position: number): Light {
  const parts = Object.keys(LIGHT) as LightPart[];
  return Object.fromEntries(
    parts.map((part) => [part, colorAt(LIGHT[part], position)]),
  ) as Light;
}

/** Where the farthest ridge sits, as a share of the height. */
const FARTHEST = 0.63;

function ridgeLine(
  index: number,
  height: number,
  relief: number,
): [x: number, y: number][] {
  const random = seededRandom(index * 97 + 13);
  const waves = [1.3, 2.7, 5.3, 11, 23].map((frequency, i) => ({
    frequency: frequency * (0.8 + random() * 0.5),
    phase: random() * Math.PI * 2,
    size: 1 / (i + 1) ** 1.35,
  }));
  const base = height * (FARTHEST + 0.262 * (index / 11) ** 0.92);
  // Far ridges are tall and jagged, near ones low and smooth.
  const scale = height * (0.034 - index * 0.0013) * relief;
  return Array.from({ length: 101 }, (_, i) => {
    const x = i / 100;
    const lift = waves.reduce(
      (sum, w, k) =>
        sum +
        Math.sin(x * w.frequency * Math.PI * 2 + w.phase) *
          w.size *
          (k > 2 ? 1 - index / 14 : 1),
      0,
    );
    return [x * (WIDTH + 80) - 40, base - lift * scale];
  });
}

/**
 * Twelve ridges, one a month. Months gone by are land and months to come are
 * only outlines, so the view fills in as the year does.
 */
export function landscape({
  height,
  month,
  light,
  motion,
  uid,
  relief = () => 1,
  terrain,
  darkness = 0,
  isSnowing = false,
  source = null,
}: {
  height: number;
  month: number;
  light: Light;
  motion: boolean;
  uid: string;
  /** Scales how rugged each ridge is. */
  relief?: (index: number) => number;
  /** What the land is like. Left out, it is a range of nameless hills. */
  terrain?: Terrain | null;
  darkness?: number;
  isSnowing?: boolean;
  source?: Parameters<typeof scenery>[0]["source"];
}): {
  defs: string;
  ridges: string;
  style: string;
  /** Where the land meets the sky at x. */
  skyline: (x: number) => number;
} {
  const ground = terrain
    ? groundLight(light, terrain, darkness, isSnowing)
    : light;
  const colorOf = (index: number) =>
    mix(ground.far, ground.near, (index / 11) ** 0.8);
  const lines = Array.from({ length: 12 }, (_, i) =>
    terrain
      ? sceneLine(terrain.scene, i, height)
      : ridgeLine(i, height, relief(i)),
  );
  const scene: Scenery | null = terrain
    ? scenery({
        terrain,
        lines,
        height,
        light: ground,
        air: light.far,
        colorOf,
        darkness,
        source,
        motion,
        uid,
      })
    : null;
  const ridges = lines
    .map((points, i) => {
      const line = `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}V${n(height + 200)}H-40Z`;
      const fill = i === month - 1 ? `url(#${uid}front)` : colorOf(i);
      const shape =
        i < month
          ? `<path d="${line}" fill="${fill}"/>`
          : `<path d="${line}" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="2"/>`;
      const all = shape + (scene?.on[i] ?? "");
      return motion
        ? `<g class="${uid}ridge" style="animation-delay:${i * 70}ms">${all}</g>`
        : all;
    })
    .join("");
  const frontTop = FARTHEST - 0.03 + 0.262 * ((month - 1) / 11) ** 0.92;

  return {
    defs: `<linearGradient id="${uid}sky" x1="0" y1="0" x2="0" y2="1"><stop offset=".08" stop-color="${light.high}"/><stop offset=".42" stop-color="${light.middle}"/><stop offset=".66" stop-color="${light.low}"/></linearGradient>
<linearGradient id="${uid}front" gradientUnits="userSpaceOnUse" x1="0" y1="${n(frontTop * height)}" x2="0" y2="${n(height * 0.92)}"><stop offset="0" stop-color="${colorOf(month - 1)}"/><stop offset="1" stop-color="${ground.near}"/></linearGradient>`,
    ridges: scene ? scene.behind + ridges + scene.front : ridges,
    skyline: (x) => {
      const share = (x + 40) / (WIDTH + 80);
      return Math.min(
        ...lines
          .slice(0, month)
          .map((line) => line[Math.round(share * (line.length - 1))][1]),
        ...(scene?.tops ?? [])
          .filter(([left, right]) => x >= left && x <= right)
          .map(([, , top]) => top),
      );
    },
    style: `${scene?.style ?? ""}.${uid}ridge{animation:${uid}rise 1.4s cubic-bezier(.23,1,.32,1) both}
@keyframes ${uid}rise{from{transform:translateY(${n(height * 0.09)}px);opacity:0}}`,
  };
}
