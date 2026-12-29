import type { Weather } from "@/lib/weather/forecast";
import { behindClock } from "./clock";
import { CLOUD_MARGIN, cloudPicture } from "./clouds";
import type { Light } from "./landscape";
import { channels, clamp, mix, n, seededRandom, valueAt, WIDTH } from "./svg";

const HOUR = 3_600_000;
/** The most that cloud dims the Sun, Moon, planets and stars behind it. */
const VEIL = 0.25;
/** How far falling rain leans, across for each unit down. */
const LEAN = -0.16;

/** Daylight through cloud: greyer, and darker under a storm. */
export function lightUnder(light: Light, weather: Weather): Light {
  const { cover, falling, strength } = weather;
  const grey = 0.72 * cover ** 1.6;
  const gloom =
    falling === "storm" ? 0.34 : falling === "rain" ? 0.2 * strength : 0;
  const dull = (color: string) => {
    const [r, g, b] = channels(color);
    const level = Math.round(0.3 * r + 0.59 * g + 0.11 * b)
      .toString(16)
      .padStart(2, "0");
    return mix(
      mix(color, `#${level}${level}${level}`, grey * 0.8),
      "#1c2433",
      gloom,
    );
  };
  const under = Object.fromEntries(
    Object.entries(light).map(([part, color]) => [part, dull(color)]),
  ) as Light;
  // Snow settles on the far hills. The near ones stay dark, behind the words.
  if (falling === "snow")
    under.far = mix(under.far, mix(under.low, "#e6f0ff", 0.55), 0.45);
  return under;
}

/** How thick the air over the land is, up to 1 in fog, and its colour there. */
export function mistIn(
  { name, isFoggy, isHazy, falling, strength }: Weather,
  light: Light,
  darkness: number,
): { color: string; strength: number } | null {
  if (!isFoggy && !isHazy && !falling) return null;
  return {
    color: mix(
      light.low,
      mistColor(light, darkness, DRY_AIR[name]),
      isFoggy ? 1 : isHazy ? 0.8 * (1 - 0.65 * darkness) : 0.4 * strength,
    ),
    strength: isFoggy ? 1 : isHazy ? 0.45 : 0.15 + 0.2 * strength,
  };
}

/** What hangs in the air when it is neither water nor clear. */
const DRY_AIR: Record<string, string> = {
  Hazy: "#cdc0aa",
  Smoky: "#b79c86",
  Dusty: "#d2a26c",
};

function mistColor(light: Light, darkness: number, dry?: string): string {
  // Dust glows in the colours of a low Sun, and is dull under a high one.
  const [red, , blue] = channels(light.low);
  const dull = 0.7 - 0.42 * clamp((red - blue) / 140, 0, 1);
  return mix(
    dry ? mix(light.low, dry, dull) : mix(light.low, "#dfe5ea", 0.5),
    mix(light.middle, "#7d88a8", 0.45),
    darkness,
  );
}

/** A part of the drawing that nothing may fall across. */
export type Box = [left: number, top: number, right: number, bottom: number];

/** How haze thickens from its top to the land, as [place, opacity]. */
const HAZE: [number, number][] = [
  [0, 0],
  [0.4, 0.3],
  [0.8, 0.7],
  [1, 0.8],
];
/** Where it starts and how far down it goes, as shares of the height. */
const HAZE_TOP = 0.24;
const HAZE_TALL = 0.44;

/** What haze makes of a colour of the sky at one height. */
export function throughHaze(
  color: string,
  weather: Weather,
  { light, darkness, place }: { light: Light; darkness: number; place: number },
): string {
  if (!weather.isHazy) return color;
  const opacity = valueAt(HAZE, (place - HAZE_TOP) / HAZE_TALL);
  return mix(
    color,
    mistColor(light, darkness, DRY_AIR[weather.name]),
    opacity * (1 - 0.65 * darkness),
  );
}

/** From side to side, the most open part of the picture for a bolt. */
function widestGap(near: { from: number; to: number }[]): [number, number] {
  const inOrder = [...near].sort((a, b) => a.from - b.from);
  let start = 100;
  let best: [number, number] = [100, 100];
  for (const { from, to } of [...inOrder, { from: 990, to: 990 }]) {
    // The last one is chosen if two are as wide.
    if (from - 90 - start >= best[1] - best[0]) best = [start, from - 90];
    start = Math.max(start, to + 90);
  }
  return best;
}

/**
 * Everything the weather puts in the picture, in three layers. `behind` goes
 * behind the Sun, Moon, planets and stars, so that weather never hides them.
 * `veil` is a thin wash of the same cloud to go over them, and `front` goes in
 * front of the hills, down to where the words begin.
 */
export function drawWeather({
  weather,
  light,
  darkness,
  height,
  scale,
  floor,
  source,
  keepClear,
  near = [],
  now,
  motion,
  uid,
}: {
  weather: Weather;
  light: Light;
  /** 0 by day, 1 at night. */
  darkness: number;
  height: number;
  /** Pixels per unit of the drawing. */
  scale: number;
  /** Where the words begin. */
  floor: number;
  /** The Sun or Moon, whichever lights the clouds. */
  source: { x: number; y: number; color: string };
  /** Names, the Moon and the planets, which rain and snow go round. */
  keepClear: Box[];
  /** From side to side, what stands or lies close to us. */
  near?: { from: number; to: number }[];
  now: Date;
  motion: boolean;
  uid: string;
}): {
  defs: string;
  style: string;
  behind: string;
  veil: string;
  front: string;
} {
  const { cover, falling, strength, isFoggy, isHazy } = weather;
  const isStorm = falling === "storm";
  const random = seededRandom(Math.floor(now.getTime() / HOUR));
  const defs: string[] = [];
  const style: string[] = [];
  const behind: string[] = [];
  const front: string[] = [];
  let veil = "";

  if (cover > 0.06) {
    const lit = mix(
      mix(light.low, "#f1f5fa", 0.5),
      mix(light.middle, "#8f9bc0", 0.4),
      darkness,
    );
    const {
      width,
      height: tall,
      link,
    } = cloudPicture({
      horizon: height * 0.68,
      cover,
      now,
      lit: isStorm ? mix(lit, "#39435a", 0.5) : lit,
      shade: mix(
        mix(light.middle, "#46546a", isStorm ? 0.8 : 0.5),
        mix(light.high, "#141a30", 0.5),
        darkness,
      ),
      glow: source.color,
      source,
      density: isStorm ? 0.96 : 0.88,
      scale,
    });
    behind.push(
      `<image id="${uid}clouds" class="${uid}clouds" x="${-CLOUD_MARGIN}" y="0" width="${width}" height="${tall}" preserveAspectRatio="none" href="${link}"/>`,
    );
    // Laid over itself, cloud looks no different. Only what is between shows it.
    if (!isFoggy)
      veil = `<use href="#${uid}clouds" opacity="${n(VEIL * cover)}"/>`;
    if (motion)
      style.push(
        `.${uid}clouds{animation:${uid}drift 50s ease-in-out infinite alternate}@keyframes ${uid}drift{from{transform:translateX(-90px)}to{transform:translateX(90px)}}`,
      );
  }

  if (isStorm) {
    // One bolt, from the cloud down to the hills, with thinner forks off it.
    let forks: string[] = [];
    let all: [x: number, y: number][] = [];
    let chance = random;
    const bolt = (x: number, y: number, end: number, step: number): string => {
      let [atX, atY] = [x, y];
      let path = `M${n(x)} ${n(y)}`;
      let slant = 0;
      while (atY < end) {
        slant = slant * 0.6 + (chance() - 0.5) * 0.9;
        atX += (slant + (chance() - 0.5) * 0.9) * step;
        atY += step * (0.4 + chance() * 0.8);
        path += `L${n(atX)} ${n(atY)}`;
        all.push([atX, atY]);
        if (step > 20 && chance() < 0.17)
          forks.push(bolt(atX, atY, atY + 70 + chance() * 170, step * 0.6));
      }
      return path;
    };
    // On the other side from the Sun or Moon, to stay clear of it.
    let x = (source.x > 500 ? 180 : 620) + random() * 200;
    const top = height * 0.34;
    let path = bolt(x, top, height * 0.64, 27);
    // It never comes down on what people have put out. If that is on its side,
    // it strikes in the open part of the picture, as far from the Sun as it can,
    // and rather not behind a name or a planet.
    const isNear = ([x]: [number, number]) =>
      near.some(({ from, to }) => x > from - 45 && x < to + 45);
    const isBehind = ([x, y]: [number, number]) =>
      keepClear.some(
        ([left, up, right, down]) =>
          x > left - 14 && x < right + 14 && y > up - 14 && y < down + 14,
      );
    const strikes = () =>
      100 * all.filter(isNear).length + all.filter(isBehind).length;
    if (all.some(isNear)) {
      // The rain and all else stay where they are without a holiday.
      chance = seededRandom(Math.floor(now.getTime() / HOUR) + 1);
      const [low, high] = widestGap(near);
      let best = { x, path, forks, hits: strikes() };
      for (let i = 0; i < 24 && best.hits > 0; i++) {
        [forks, all] = [[], []];
        const places = [chance(), chance()].map((t) => low + t * (high - low));
        x = places.sort(
          (a, b) => Math.abs(b - source.x) - Math.abs(a - source.x),
        )[0];
        path = bolt(x, top, height * 0.64, 27);
        const hits = strikes();
        if (hits < best.hits) best = { x, path, forks, hits };
      }
      ({ x, path, forks } = best);
    }
    defs.push(
      `<radialGradient id="${uid}flash"><stop offset="0" stop-color="#e6ebff" stop-opacity=".62"/><stop offset=".4" stop-color="#aab8f0" stop-opacity=".22"/><stop offset="1" stop-color="#aab8f0" stop-opacity="0"/></radialGradient>`,
    );
    defs.push(
      `<filter id="${uid}soft" filterUnits="userSpaceOnUse" x="${n(x - 420)}" y="${n(top - 60)}" width="840" height="${n(height * 0.31 + 120)}"><feGaussianBlur stdDeviation="4"/></filter>`,
    );
    const strokes = [
      `<path d="${path}" stroke="#b4c2ff" stroke-width="13" stroke-opacity=".5" filter="url(#${uid}soft)"/>`,
      `<path d="${forks.join("")}" stroke="#dfe6ff" stroke-width="1.3" stroke-opacity=".8"/>`,
      `<path d="${path}" stroke="#fff" stroke-width="2.6"/>`,
    ];
    behind.push(
      `<g class="${uid}bolt"><ellipse cx="${n(x)}" cy="${n(top + 40)}" rx="430" ry="330" fill="url(#${uid}flash)"/><g fill="none" stroke-linejoin="round" stroke-linecap="round">${strokes.join("")}</g></g>`,
    );
    if (motion)
      style.push(
        `.${uid}bolt{animation:${uid}bolt 7s linear infinite}@keyframes ${uid}bolt{0%,4%{opacity:1}6%{opacity:.2}8%{opacity:.9}16%,97%{opacity:0}100%{opacity:1}}`,
      );
  }

  if (isHazy) {
    // Haze pales the sky low down. It lies behind the Sun and all the others.
    const color = mistColor(light, darkness, DRY_AIR[weather.name]);
    defs.push(
      `<linearGradient id="${uid}haze" x1="0" y1="0" x2="0" y2="1">${HAZE.map(
        ([place, opacity]) =>
          `<stop offset="${place}" stop-color="${color}" stop-opacity="${n(opacity * (1 - 0.65 * darkness))}"/>`,
      ).join("")}</linearGradient>`,
    );
    behind.push(
      `<rect y="${n(height * HAZE_TOP)}" width="${WIDTH}" height="${n(height * HAZE_TALL)}" fill="url(#${uid}haze)"/>`,
    );
  }

  if (isFoggy || falling) {
    // Mist gathers over the hills: thick in fog, a haze behind rain or snow.
    const color = mistColor(light, darkness);
    // Over the sky it stays thin, for the same reason. The valleys hold the
    // rest of it, between the hills.
    const stops = isFoggy
      ? [0.05, 0.1, 0.22, 0.2, 0]
      : [0, 0.04, 0.06 + 0.08 * strength, 0.06 + 0.1 * strength, 0];
    const at = [0, 0.45, 0.8, 0.91, 1];
    // Darker toward the top, or the white clock would be lost in it.
    const high = mix(color, mix("#5d6a76", "#1c2338", darkness), 0.92);
    const tint = (place: number) =>
      mix(high, color, clamp((place - 0.35) / 0.4, 0, 1));
    if (isFoggy) {
      defs.push(
        `<linearGradient id="${uid}murk" x1="0" y1="0" x2="0" y2="1">${at
          .map(
            (place) =>
              `<stop offset="${place}" stop-color="${tint(place)}" stop-opacity="${n(0.55 + 0.4 * place)}"/>`,
          )
          .join("")}</linearGradient>`,
      );
      behind.push(
        `<rect width="${WIDTH}" height="${n(floor)}" fill="url(#${uid}murk)"/>`,
      );
    }
    defs.push(
      `<linearGradient id="${uid}mist" x1="0" y1="0" x2="0" y2="1">${stops
        .map(
          (opacity, i) =>
            `<stop offset="${at[i]}" stop-color="${tint(at[i])}" stop-opacity="${n(opacity)}"/>`,
        )
        .join("")}</linearGradient>`,
    );
    front.push(
      `<rect width="${WIDTH}" height="${n(floor)}" fill="url(#${uid}mist)"/>`,
    );
  }

  if (falling) {
    const isSnow = falling === "snow";
    const drop = floor + 120;
    const count = Math.round(
      isSnow ? 90 + 130 * strength : 130 + 330 * strength,
    );
    const pieces = Array.from({ length: count }, () => {
      const y = random() * drop;
      const x = random() * (WIDTH + 260) - y * LEAN * 0.5 - 130;
      // Few are close by: those are longer, wider and easier to see.
      const near = random() ** 1.7;
      const length = 18 + 30 * near;
      // Fade out toward the words, so nothing falls across them.
      const fade = motion ? 1 : clamp((floor - y) / 140, 0, 1);
      if (fade === 0) return "";
      if (
        !motion &&
        keepClear.some(
          ([left, top, right, bottom]) =>
            x > left &&
            x + length * LEAN < right &&
            y + (isSnow ? 7 : length) > top &&
            y - 7 < bottom,
        )
      )
        return "";
      // The clock is up there, and has to be read through it.
      const seen = motion ? 1 : fade * (1 - 0.75 * behindClock(x, y, height));
      if (isSnow) {
        // Sparse at the top, so the clock stays clear.
        const calm = motion ? 1 : clamp(0.25 + y / (height * 0.4), 0, 1);
        return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(2.6 + 4.2 * near)}" fill-opacity="${n((0.3 + 0.28 * near) * seen * calm)}"/>`;
      }
      return `<path d="M${n(x)} ${n(y)}l${n(length * LEAN)} ${n(length)}" stroke-width="${n(1.2 + 0.9 * near)}" stroke-opacity="${n((0.24 + 0.3 * near) * seen)}"/>`;
    }).join("");
    if (isSnow)
      defs.push(
        `<radialGradient id="${uid}flake"><stop offset=".2" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`,
      );
    // Each streak fades in from its upper end.
    else
      defs.push(
        `<linearGradient id="${uid}streak" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="${mix("#ffffff", light.low, 0.25)}"/></linearGradient>`,
      );
    const paint = isSnow
      ? `fill="url(#${uid}flake)"`
      : `fill="none" stroke="url(#${uid}streak)" stroke-linecap="round"`;
    if (motion) {
      const slide = isSnow ? 0 : drop * LEAN;
      defs.push(
        `<linearGradient id="${uid}fall" x1="0" y1="0" x2="0" y2="1"><stop offset=".86" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient><mask id="${uid}falling" maskUnits="userSpaceOnUse" x="0" y="0" width="${WIDTH}" height="${n(floor)}"><rect width="${WIDTH}" height="${n(floor)}" fill="url(#${uid}fall)"/></mask>`,
      );
      // Two copies, one above the other, so the loop has no seam.
      front.push(
        `<g mask="url(#${uid}falling)"><g class="${uid}falling" ${paint}>${pieces}<g transform="translate(${n(-slide)} ${n(-drop)})">${pieces}</g></g></g>`,
      );
      style.push(
        `.${uid}falling{animation:${uid}falling ${isSnow ? 14 : 1.1}s linear infinite}@keyframes ${uid}falling{to{transform:translate(${n(slide)}px,${n(drop)}px)}}`,
      );
    } else front.push(`<g ${paint}>${pieces}</g>`);
  }

  return {
    defs: defs.join(""),
    style: style.join("\n"),
    behind: behind.join(""),
    veil,
    front: front.join(""),
  };
}
