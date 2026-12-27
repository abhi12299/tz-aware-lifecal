import type { Scene, Terrain } from "@/lib/terrain/terrain";
import type { Light } from "./landscape";
import { channels, clamp, mix, n, seededRandom, WIDTH } from "./svg";

type Line = [x: number, y: number][];

/** Where each scene's farthest land sits, as a share of the height. */
const TOP: Record<Scene, number> = {
  // The sea is flat, so the Sun sets into it where it truly would.
  coast: 0.6635,
  plains: 0.648,
  hills: 0.642,
  mountains: 0.632,
  desert: 0.646,
};
const BOTTOM = 0.892;
const STEPS = 200;

/** What each scene's ground is made of, and how much of that shows. */
const GROUND: Record<Scene, [color: string, amount: number]> = {
  coast: ["#3f7f9c", 0.3],
  plains: ["#93a04e", 0.42],
  hills: ["#5d8f57", 0.46],
  mountains: ["#7288a0", 0.12],
  desert: ["#d6894a", 0.66],
};

const lightness = ([r, g, b]: number[]) => 0.3 * r + 0.59 * g + 0.11 * b;

/** Turns a colour toward another without making it lighter or darker. */
function tint(color: string, toward: string, amount: number): string {
  const from = channels(color);
  const to = channels(toward);
  const scale = lightness(from) / lightness(to);
  return `#${from
    .map((c, i) =>
      Math.round(clamp(c + (to[i] * scale - c) * amount, 0, 255))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

export function groundLight(
  light: Light,
  terrain: Terrain,
  darkness: number,
  isSnowing: boolean,
): Light {
  const { scene, isFrozen } = terrain;
  // Falling snow has already whitened the light on the land.
  if (isSnowing && scene !== "coast") return light;
  if (isFrozen && scene !== "coast")
    return {
      ...light,
      far: mix(light.far, mix(light.low, "#e6f0ff", 0.55), 0.55),
    };
  const [color, full] = GROUND[scene];
  // Colours fade to blue in the dark.
  const amount = full * (1 - 0.4 * darkness);
  const far = scene === "coast" ? mix(light.low, light.high, 0.62) : light.far;
  return {
    ...light,
    // Or the far peaks would melt into the night sky behind them.
    far: tint(
      scene === "mountains" ? mix(far, light.near, 0.3 * darkness) : far,
      color,
      amount,
    ),
    near: tint(light.near, color, amount * 0.6),
  };
}

const wave = (t: number) => Math.sin(t * 2 * Math.PI);
/** Rises gently to a sharp crest, then falls away, like a dune. */
const dune = (t: number) => {
  const skewed = t + 0.13 * wave(t);
  return 1 - Math.abs(Math.sin(skewed * Math.PI)) ** 0.85;
};

/** One of the twelve lines of land, the farthest first. */
export function sceneLine(scene: Scene, index: number, height: number): Line {
  const random = seededRandom(index * 131 + scene.length * 977 + 7);
  const [a, b, c, d] = [random(), random(), random(), random()];
  const top = TOP[scene];
  const base = height * (top + (BOTTOM - top) * (index / 11) ** 0.92);
  const near = index / 11;
  const lift = (x: number): number => {
    switch (scene) {
      case "coast":
        if (index === 0) return 0;
        return (
          0.0011 *
          (1 + 2.4 * near) *
          (wave(x * (9 - 5 * near) + a) + 0.6 * wave(x * (15 - 8 * near) + b))
        );
      case "plains":
        return (
          0.0052 *
          (wave(x * (0.7 + 0.5 * c) + a) + 0.45 * wave(x * (1.7 + d) + b))
        );
      case "hills":
        return (
          (0.0145 - 0.006 * near) *
          (wave(x * (1.05 + 0.6 * c) + a) +
            0.5 * wave(x * (2.3 + d) + b) +
            0.16 * wave(x * 5.2 + c))
        );
      case "desert":
        return (
          (0.026 - 0.012 * near) *
          (dune(x * (1.25 + 0.5 * c) + a) +
            0.42 * dune(x * (2.6 + d) + b) -
            0.55)
        );
      default: {
        // Peaks: sharp crests of many sizes, tallest at the back.
        const size = index < 2 ? 0.052 - 0.014 * index : 0.03 - 0.013 * near;
        return (
          size *
          (dune(x * (2.3 + c) + a) +
            0.5 * dune(x * (3.9 + d) + b) +
            0.22 * dune(x * 9.3 + c) +
            0.1 * dune(x * 21 + d) -
            0.62)
        );
      }
    }
  };
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const x = i / STEPS;
    return [x * (WIDTH + 80) - 40, base - lift(x) * height];
  });
}

const heightAt = (line: Line, x: number) =>
  line[clamp(Math.round(((x + 40) / (WIDTH + 80)) * STEPS), 0, STEPS)][1];

type Tree = (
  x: number,
  y: number,
  size: number,
  random: () => number,
) => string;

const roundTree: Tree = (x, y, size, random) => {
  const blob = (dx: number, dy: number, r: number) =>
    `M${n(x + dx - r)} ${n(y + dy)}a${n(r)} ${n(r * 0.88)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r * 0.88)} 0 1 0 ${n(-2 * r)} 0Z`;
  const lean = (random() - 0.5) * size * 0.2;
  return (
    `M${n(x - size * 0.05)} ${n(y + 3)}h${n(size * 0.1)}V${n(y - size * 0.5)}h${n(-size * 0.1)}Z` +
    blob(lean, -size * 0.66, size * 0.34) +
    blob(lean - size * 0.24, -size * 0.5, size * 0.24) +
    blob(lean + size * 0.25, -size * 0.48, size * 0.23)
  );
};

const pine: Tree = (x, y, size) =>
  [0, 0.27, 0.52]
    .map((up, i) => {
      const half = size * (0.25 - 0.06 * i);
      return `M${n(x - half)} ${n(y + 3 - size * up)}L${n(x)} ${n(y - size * (up + 0.48))}L${n(x + half)} ${n(y + 3 - size * up)}Z`;
    })
    .join("");

const palm: Tree = (x, y, size, random) => {
  const lean = (random() - 0.4) * size * 0.5;
  const [topX, topY] = [x + lean, y - size];
  const w = size * 0.028;
  const trunk = `M${n(x - w * 1.5)} ${n(y + 4)}Q${n(x + lean * 0.15)} ${n(y - size * 0.55)} ${n(topX - w)} ${n(topY)}L${n(topX + w)} ${n(topY)}Q${n(x + lean * 0.15 + 2.4 * w)} ${n(y - size * 0.55)} ${n(x + w * 1.5)} ${n(y + 4)}Z`;
  const fronds = [-172, -146, -112, -72, -36, -8, 22, 158]
    .map((degrees) => {
      const angle = ((degrees + (random() - 0.5) * 12) * Math.PI) / 180;
      const long = size * (0.4 + random() * 0.08);
      const endX = topX + Math.cos(angle) * long;
      const endY = topY + Math.sin(angle) * long * 0.7 + long * 0.34;
      const midX = topX + Math.cos(angle) * long * 0.58;
      const midY = topY + Math.sin(angle) * long * 0.85 - long * 0.1;
      const thick = size * 0.058;
      return `M${n(topX)} ${n(topY)}Q${n(midX)} ${n(midY - thick)} ${n(endX)} ${n(endY)}Q${n(midX)} ${n(midY + thick)} ${n(topX)} ${n(topY)}Z`;
    })
    .join("");
  return trunk + fronds;
};

/** Trees along a line, bunched into woods with gaps between them. */
function woods(
  line: Line,
  tree: Tree,
  { count, size, seed }: { count: number; size: number; seed: number },
): string {
  const random = seededRandom(seed);
  const groves = Array.from({ length: 5 }, () => random() * WIDTH);
  return Array.from({ length: count }, () => {
    const grove = groves[Math.floor(random() * groves.length)];
    const x = grove + (random() + random() + random() - 1.5) * 150;
    const tall = size * (0.65 + random() * 0.6);
    return x < -20 || x > WIDTH + 20
      ? ""
      : tree(x, heightAt(line, x), tall, random);
  }).join("");
}

/** Buildings against the sky, with some windows lit after dark. */
function skyline(
  line: Line,
  {
    height,
    from,
    to,
    seed,
    tallest,
  }: {
    height: number;
    from: number;
    to: number;
    seed: number;
    tallest: number;
  },
): { shape: string; windows: string; tops: [number, number, number][] } {
  const random = seededRandom(seed);
  const middle = from + (to - from) * (0.35 + random() * 0.3);
  const tops: [number, number, number][] = [];
  let shape = "";
  let windows = "";
  for (let x = from; x < to; ) {
    const wide = 15 + random() * 24;
    const central = Math.exp(-(((x - middle) / ((to - from) * 0.24)) ** 2));
    const tall =
      height * tallest * (0.13 + (0.22 + 0.65 * central) * random() ** 1.25);
    const ground = heightAt(line, x + wide / 2) + 14;
    const top = ground - 14 - tall;
    shape += `M${n(x)} ${n(ground)}V${n(top)}h${n(wide)}V${n(ground)}Z`;
    const kind = random();
    if (tall > height * tallest * 0.45) {
      if (kind < 0.3)
        shape += `M${n(x + wide * 0.44)} ${n(top + 1)}L${n(x + wide / 2)} ${n(top - tall * 0.24)}L${n(x + wide * 0.56)} ${n(top + 1)}Z`;
      else if (kind < 0.65)
        shape += `M${n(x + wide * 0.2)} ${n(top + 1)}v${n(-tall * 0.09)}h${n(wide * 0.6)}v${n(tall * 0.09)}Z`;
    }
    tops.push([x, x + wide, top]);
    for (let wy = top + 7; wy < ground - 22; wy += 8.5)
      for (let wx = x + 4; wx < x + wide - 5; wx += 6.5)
        if (random() < 0.3) windows += `M${n(wx)} ${n(wy)}h2.6v3.4h-2.6Z`;
    x += wide + (random() < 0.3 ? random() * 16 : -2);
  }
  return { shape, windows, tops };
}

/** White caps on the peaks that stand tallest, with a ragged lower edge. */
function snowCaps(line: Line, height: number, seed: number): string {
  const random = seededRandom(seed);
  const ys = line.map(([, y]) => y);
  const highest = Math.min(...ys);
  const snowline = highest + (Math.max(...ys) - highest) * 0.5;
  let path = "";
  let run: Line = [];
  const close = () => {
    if (run.length > 2) {
      const lower = run
        .map(([x, y]): [number, number] => {
          const deep = Math.min(snowline - y, height * 0.016);
          return [x, y + deep * (0.35 + 0.65 * random())];
        })
        .reverse();
      path += `M${[...run, ...lower].map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;
    }
    run = [];
  };
  for (const point of line) {
    if (point[1] < snowline) run.push(point);
    else close();
  }
  close();
  return path;
}

/** The shaded side of each dune, falling away to the right of its crest. */
function duneShade(line: Line, height: number): string {
  let path = "";
  for (let i = 3; i < line.length - 3; i++) {
    const isCrest = line[i][1] < line[i - 1][1] && line[i][1] <= line[i + 1][1];
    if (!isCrest) continue;
    let end = i;
    while (end < line.length - 1 && line[end + 1][1] > line[end][1]) end++;
    const drop = line[end][1] - line[i][1];
    if (drop < height * 0.004) continue;
    const slope = line.slice(i, end + 1).map(([x, y]) => `${n(x)} ${n(y)}`);
    const [x, y] = line[i];
    path += `M${slope.join("L")}Q${n(x + (line[end][0] - x) * 0.35)} ${n(y + drop * 1.15)} ${n(x - drop * 0.25)} ${n(y + drop * 2.1)}Q${n(x + drop * 0.35)} ${n(y + drop * 0.9)} ${n(x)} ${n(y)}Z`;
  }
  return path;
}

export interface Scenery {
  /** Drawn behind every line of land. */
  behind: string;
  /** Drawn on top of the line with that number. */
  on: Record<number, string>;
  /** Drawn in front of all the land. */
  front: string;
  style: string;
  /** Tops of buildings as [left, right, top], for things that stay above. */
  tops: [number, number, number][];
}

export function scenery({
  terrain,
  lines,
  height,
  light,
  air,
  colorOf,
  darkness,
  source,
  motion,
  uid,
}: {
  terrain: Terrain;
  lines: Line[];
  height: number;
  light: Light;
  /** The colour distance fades things to. */
  air: string;
  colorOf: (index: number) => string;
  /** 0 by day, 1 at night. */
  darkness: number;
  /** The Sun or Moon, when it is up and shines on the water. */
  source: { x: number; color: string; strength: number } | null;
  motion: boolean;
  uid: string;
}): Scenery {
  const { scene, isCity, isTropical, hasSnow, isFrozen, isAtSea } = terrain;
  const on: Record<number, string> = {};
  const add = (index: number, markup: string) => {
    on[index] = (on[index] ?? "") + markup;
  };
  const fill = (d: string, color: string, opacity = 1) =>
    d
      ? `<path d="${d}" fill="${color}"${opacity < 1 ? ` fill-opacity="${n(opacity)}"` : ""}/>`
      : "";
  const tops: Scenery["tops"] = [];
  let behind = "";
  let front = "";
  let style = "";

  if (isCity) {
    // By the sea the city keeps to one shore, and leaves the other open.
    const [from, to] = scene === "coast" ? [560, 1040] : [-30, 1030];
    const rows = [
      { seed: 41, tallest: 0.068, haze: 0.5 },
      { seed: 97, tallest: 0.045, haze: 0.16 },
    ];
    for (const { seed, tallest, haze } of rows) {
      const {
        shape,
        windows,
        tops: own,
      } = skyline(lines[0], {
        height,
        from,
        to,
        seed,
        tallest,
      });
      behind +=
        fill(
          shape,
          mix(mix(air, light.low, haze), light.near, darkness * (0.75 - haze)),
        ) + fill(windows, "#ffd58f", darkness * (haze > 0.3 ? 0.5 : 0.85));
      tops.push(...own);
    }
  }

  if (scene === "coast") {
    if (source) {
      // The path of light on the water, wider and more broken nearer to us.
      const random = seededRandom(23);
      const start = height * TOP.coast;
      let dashes = "";
      for (let y = start + 4; y < height * 0.726; y += 5 + (y - start) * 0.02) {
        const spread = 16 + (y - start) * 0.42;
        for (let i = 0; i < 4; i++) {
          const x = source.x + (random() + random() - 1) * spread;
          const wide = (9 + (y - start) * 0.16) * (0.4 + random());
          dashes += `M${n(x - wide)} ${n(y)}h${n(2 * wide)}`;
        }
      }
      front += `<path class="${uid}glint" d="${dashes}" fill="none" stroke="${source.color}" stroke-width="2.6" stroke-linecap="round" stroke-opacity="${n(0.55 * source.strength)}"/>`;
      if (motion)
        style += `.${uid}glint{animation:${uid}glint 4s ease-in-out infinite}@keyframes ${uid}glint{50%{opacity:.55}}`;
    }
    // Foam on a few of the swells.
    for (const i of [2, 3, 4]) {
      const random = seededRandom(i * 7);
      let foam = "";
      for (let k = 0; k < 7; k++) {
        const at = Math.floor(random() * (STEPS - 24));
        const run = lines[i].slice(at, at + 6 + Math.floor(random() * 16));
        foam += `M${run.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}`;
      }
      add(
        i,
        `<path d="${foam}" fill="none" stroke="${mix(light.low, "#ffffff", 0.5)}" stroke-width="2" stroke-linecap="round" stroke-opacity="${n(0.42 - 0.24 * darkness)}"/>`,
      );
    }
    const sand = isFrozen
      ? mix(mix(light.far, light.near, 0.35), "#e6f0ff", 0.25 * (1 - darkness))
      : tint(mix(light.far, light.near, 0.45), "#d9b27c", 0.75);
    if (isAtSea) return { behind: "", on, front, style, tops: [] };
    const shore = `M-40 ${n(height * 0.704)}C120 ${n(height * 0.704)} 210 ${n(height * 0.722)} 330 ${n(height * 0.741)}S760 ${n(height * 0.79)} 1060 ${n(height * 0.9)}`;
    front +=
      `<path d="${shore}V${n(height + 200)}H-40Z" fill="${sand}"/>` +
      `<path d="${shore}" fill="none" stroke="${mix(light.low, "#ffffff", 0.6)}" stroke-width="5" stroke-opacity="${n(0.6 - 0.3 * darkness)}"/>`;
    const shade = mix(light.near, "#05070f", 0.25);
    if (isTropical) {
      const random = seededRandom(11);
      front += fill(
        palm(66, height * 0.722, height * 0.066, random) +
          palm(128, height * 0.728, height * 0.05, random) +
          palm(18, height * 0.726, height * 0.043, random),
        shade,
      );
    } else if (!isCity) {
      // A lighthouse on a low headland.
      const y = height * 0.6655;
      const tall = height * 0.034;
      const [x, top] = [856, y - height * 0.009 - tall];
      const land = `M700 ${n(y)}C760 ${n(y - height * 0.003)} 790 ${n(y - height * 0.01)} 860 ${n(y - height * 0.0105)}S980 ${n(y - height * 0.016)} 1040 ${n(y - height * 0.017)}V${n(y + 3)}H700Z`;
      const tower = `M${x - 7} ${n(y - height * 0.008)}L${x - 4.5} ${n(top)}h9L${x + 7} ${n(y - height * 0.008)}ZM${x - 6.5} ${n(top)}v-3h13v3ZM${x - 3.5} ${n(top - 3)}v-9h7v9ZM${x - 5} ${n(top - 12)}L${x} ${n(top - 19)}L${x + 5} ${n(top - 12)}Z`;
      behind += fill(land + tower, mix(colorOf(3), light.low, 0.15));
      if (darkness > 0.3) {
        const lamp = top - 7.5;
        behind +=
          `<linearGradient id="${uid}beam"><stop offset="0" stop-color="#ffeebb" stop-opacity="0"/><stop offset="1" stop-color="#ffeebb" stop-opacity=".34"/></linearGradient><path d="M${x} ${n(lamp)}L${x - 520} ${n(lamp - 42)}V${n(lamp + 24)}Z" fill="url(#${uid}beam)" fill-opacity="${n(darkness)}"/>` +
          `<circle cx="${x}" cy="${n(lamp)}" r="4.5" fill="#fff3cf" fill-opacity="${n(darkness)}"/>`;
      }
    }
  }

  if (scene === "plains" && !isFrozen) {
    add(
      0,
      fill(
        woods(lines[0], roundTree, { count: 70, size: 13, seed: 3 }),
        colorOf(0),
      ),
    );
    add(
      1,
      fill(
        woods(lines[1], roundTree, { count: 34, size: 26, seed: 8 }),
        colorOf(1),
      ),
    );
    add(
      2,
      fill(
        woods(lines[2], roundTree, { count: 15, size: 46, seed: 21 }),
        colorOf(2),
      ),
    );
  }
  if (scene === "hills" && !isFrozen) {
    const tree = isTropical ? roundTree : pine;
    add(
      1,
      fill(woods(lines[1], tree, { count: 60, size: 20, seed: 5 }), colorOf(1)),
    );
    add(
      2,
      fill(
        woods(lines[2], tree, { count: 46, size: 32, seed: 14 }),
        colorOf(2),
      ),
    );
    add(
      3,
      fill(
        woods(lines[3], tree, { count: 26, size: 48, seed: 33 }),
        colorOf(3),
      ),
    );
  }
  if (scene === "desert")
    for (const i of [0, 1, 2, 3, 4])
      add(i, fill(duneShade(lines[i], height), light.near, 0.2 + 0.03 * i));
  if (scene === "mountains" && hasSnow) {
    const white = mix(
      mix(light.low, "#ffffff", 0.62),
      light.middle,
      darkness * 0.62,
    );
    add(0, fill(snowCaps(lines[0], height, 2), white, 0.85));
    add(
      1,
      fill(snowCaps(lines[1], height, 9), mix(white, colorOf(1), 0.25), 0.7),
    );
  }

  return { behind, on, front, style, tops };
}
