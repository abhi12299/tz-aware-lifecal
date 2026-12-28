import { hash } from "../land/canvas";
import { facesOf, onPost, onTop, type Parapet, parapet } from "../land/parapet";
import { ease } from "../noise";
import { n } from "../svg";
import { type Diya, diyaShapes, drawDiya } from "./diya";
import { drawFireworks, placeFireworks } from "./fireworks";
import { drawLamps } from "./lamps";
import { drawLanterns, drawRoofLight, placeLanterns } from "./lanterns";
import { type Evening, glowOf } from "./lights";
import { flower, flowerShapes, garland } from "./marigold";
import { paint } from "./paint";
import { rangoli } from "./rangoli";
import type { Festive, Layer, Scene, When } from "./scene";
import { AGAIN, lightOver } from "./shade";

/**
 * How far off the lamps on the wall are, in metres. Each has a little more room
 * than the one before it, or the far ones would hide each other.
 */
const ROW = [2, 2.31, 2.67, 3.08, 3.56, 4.1];
/** In rain or snow two of them get a cover of clay with holes, and go on burning. */
const COVERED = [1, 3];

/** At daybreak after the last evening the wall is as empty as always. */
const isOut = (
  { isDay, isEve }: Pick<When, "isDay" | "isEve">,
  minute: number,
) => isDay || isEve || minute < 5 * 60;

/** Diwali: clay lamps on the wall of our terrace, and lanterns in the sky. */
export const diwali: Festive = {
  isShown: (when) => isOut(when, when.minute),
  place: (now, minute) => (isOut(now, minute) ? parapet : null),
  draw(scene) {
    const { evening, isDark, onNear } = scene;
    const pale = onNear(parapet, (own, near) => plaster(own, near, 1));
    const wall = onNear(parapet, (own, near) => drawWall(own, near, scene));
    return [
      ...(isDark ? flying(scene) : []),
      { defs: glowOf(evening), land: isDark ? drawLamps(evening) : "" },
      pale,
      // The shade that the words stand on would make it dull, so it goes above.
      { over: wall.land },
    ];
  },
};

/** How many lanterns are in the sky. Most go up after dinner. */
function lanternsAt(minute: number, isEve: boolean): number {
  if (minute < 12 * 60) return minute < 60 && !isEve ? 4 : 0;
  if (isEve) return minute < 22 * 60 ? 6 : 3;
  if (minute < 18 * 60 + 30) return 9;
  return minute < 22 * 60 + 30 ? 17 : 10;
}

/** Lanterns have the best places in the sky. The fireworks are far behind. */
function flying({
  evening,
  sky,
  minute,
  isDry,
  isEve,
  altitude,
}: Scene): Layer[] {
  if (!isDry || !evening.spots.isHome) return [];
  // The first go up when it begins to get dark. Paper is never see-through.
  const count = altitude < -3 ? lanternsAt(minute, isEve) : 0;
  const lanterns = placeLanterns(sky, evening.spots, count);
  const layers: Layer[] = [];
  if (altitude < -6 && !isEve && (minute >= 12 * 60 || minute < 60)) {
    const discs = [
      ...sky.taken.discs,
      ...lanterns.map((one) => ({ ...one, radius: 1.5 * one.radius })),
    ];
    const show = {
      ...sky,
      taken: { ...sky.taken, discs },
      minute,
      count: minute < 60 ? 1 : 3,
      isJoined: true,
    };
    const fireworks = placeFireworks(show).map((one) => ({
      ...one,
      radius: 0.62 * one.radius,
      strength: 0.8 * one.strength,
    }));
    const drawn = drawFireworks(show, fireworks);
    if (drawn) layers.push({ defs: drawn.defs, sky: drawn.body, fireworks });
  }
  const drawn = drawLanterns(sky, lanterns);
  if (drawn)
    layers.push({
      defs: drawn.defs,
      sky: drawn.body,
      land: drawRoofLight(sky, lanterns),
      lanterns,
    });
  return layers;
}

/** The lamps on the wall, from us to the far end. */
function lampsOn(
  { isEve, isFalling, hour, seed }: Evening,
  wall: Parapet,
  { isDark }: Scene,
): Diya[] {
  // Clay lamps burn down in the night, and some are only lit on the day itself.
  const left = hour < 12 ? 0.25 + 0.75 * ease(3, 0, hour) : 1;
  const row = ROW.map((away, i): Diya => {
    const isCovered = isFalling && COVERED.includes(i);
    const isBurning =
      isCovered ||
      (!isFalling && hash(i, 1, seed + 700) <= left && !(isEve && i % 2 === 1));
    return {
      spot: onTop(wall, away),
      isLit: isDark && isBurning,
      isCovered,
    };
  });
  // One more stands on the post, like a mark at the end of the row.
  const last = { spot: onPost(wall), isLit: isDark && !isFalling };
  return [...row, { ...last, isCovered: false }];
}

/** All that is on the wall, from the far end to us. */
function drawWall(evening: Evening, wall: Parapet, scene: Scene): string {
  const lamps = lampsOn(evening, wall, scene);
  const between = (i: number, across: number) => {
    const { x, y, metre } = onTop(
      wall,
      0.45 * ROW[i] + 0.55 * ROW[i + 1],
      across,
    );
    const at = { x, y: y - 0.018 * metre, metre };
    return flower(evening, at, i % 2 === 1, "loose");
  };
  const loose = [between(0, 0.2), between(1, 0.3), "", between(3, 0.4)];
  return (
    `<defs>${diyaShapes(evening, true)}${flowerShapes(evening, true)}</defs>` +
    plaster(evening, wall, AGAIN) +
    pools(
      evening,
      wall,
      lamps.filter(({ isLit }) => isLit),
    ) +
    besideWords(evening, wall) +
    (scene.isFalling
      ? ""
      : rangoli(evening, wall, ROW[0], 0.25) +
        rangoli(evening, wall, ROW[2], 0.2)) +
    garland(evening, wall) +
    lamps
      .map((one, i) => (loose[i] ?? "") + drawDiya(evening, one, true))
      .reverse()
      .join("")
  );
}

type Corner = [x: number, y: number];

/**
 * The shade beside long words goes over the light on the wall as well, as
 * `shadeAt` lays it over the wall itself. By day the wall there is pale and has
 * its shade already, so it needs less.
 */
function besideWords(
  { uid, near, strength }: Evening,
  { words, from }: Parapet,
): string {
  if (!words || words.right + 56 < from) return "";
  const [x, y] = [words.right + 18, words.top - 44];
  const [end, low, foot] = [x + 56, y + 38, y + 150];
  const more = 2.2 - 1.1 * strength;
  const stops = Array.from({ length: 9 }, (_, i) => {
    const open = Math.min(1, more * ease(0, 1, i / 8));
    return `<stop offset="${n(i / 8)}" stop-color="${near}" stop-opacity="${n(1 - open)}"/>`;
  }).join("");
  // Four parts with sharp sides, so that no line shows where they meet.
  const part = (id: string, d: string) =>
    `<path d="${d}" fill="${id ? `url(#${uid}${id})` : near}"/>`;
  return (
    `<linearGradient id="${uid}beside" gradientUnits="userSpaceOnUse" x1="${n(x)}" x2="${n(end)}" y1="0" y2="0">${stops}</linearGradient>` +
    `<linearGradient id="${uid}over" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${n(low)}" y2="${n(y)}">${stops}</linearGradient>` +
    `<radialGradient id="${uid}corner" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${n(x)} ${n(low)}) scale(56 38)">${stops}</radialGradient>` +
    `<g shape-rendering="crispEdges">${part("over", `M${n(from)} ${n(y)}H${n(x)}V${n(low)}H${n(from)}Z`)}${part("corner", `M${n(x)} ${n(y)}H${n(end)}V${n(low)}H${n(x)}Z`)}${part("beside", `M${n(x)} ${n(low)}H${n(end)}V${n(foot)}H${n(x)}Z`)}${part("", `M${n(from)} ${n(low)}H${n(x)}V${n(foot)}H${n(from)}Z`)}</g>`
  );
}

/**
 * The side of the wall by day. It goes into the shade below a little later than
 * all else there, so that the garland hangs before something pale and warm.
 */
function plaster(evening: Evening, wall: Parapet, share: number): string {
  const { uid, horizon, k, strength } = evening;
  if (strength >= 1) return "";
  const color = paint(evening, "#ffd99c", horizon, { lit: 0.45, open: 1.1 });
  const { side, slab } = facesOf(wall);
  const [far, near] = side;
  const { low } = wall;
  const down: Corner[] = [far, near, [near[0], low], [far[0], low]];
  // It is there below the shade and above it, and both use one gradient.
  const gradient =
    share === 1
      ? `<linearGradient id="${uid}plaster" gradientUnits="userSpaceOnUse" x1="0" y1="${n(horizon + 45 * k)}" x2="0" y2="${n(low)}"><stop offset="0" stop-color="${color}" stop-opacity=".6"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient>`
      : "";
  return `${gradient}<g fill="url(#${uid}plaster)" fill-opacity="${n((1 - strength) * share)}"><path d="${outline(down)}"/><path d="${outline(slab)}"/></g>`;
}

const outline = (corners: Corner[]) =>
  `M${corners.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;

/** Warm light on the top of the wall and on its side, inside their edges. */
function pools(evening: Evening, wall: Parapet, lit: Diya[]): string {
  const { uid, strength } = evening;
  const faces = facesOf(wall);
  const oval = (
    id: keyof typeof faces,
    down: number,
    [rx, ry]: [across: number, up: number],
    bright: number,
  ) => {
    const corners = faces[id];
    const across = corners.map(([x]) => x);
    const [from, to] = [Math.min(...across), Math.max(...across)];
    // Only the lamps whose light falls on this face at all.
    const spots = lit
      .map(({ spot }) => ({ ...spot, y: spot.y + down * spot.metre }))
      .filter(({ x, metre }) => x + rx * metre > from && x - rx * metre < to);
    if (spots.length === 0) return "";
    const ovals = spots.map(
      ({ x, y, metre }) =>
        `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx * metre)}" ry="${n(Math.min(ry * metre, wall.low - y))}"/>`,
    );
    const { y } = spots[spots.length >> 1];
    const stop = (at: number, color: string, share: number) =>
      `<stop offset="${at}" stop-color="${color}" stop-opacity="${n(lightOver(evening, share * bright, y))}"/>`;
    return `<radialGradient id="${uid}on${id}">${stop(0, "#ffc070", 0.9)}${stop(0.45, "#ff9d48", 0.42)}<stop offset="1" stop-color="#ff8a3a" stop-opacity="0"/></radialGradient><clipPath id="${uid}${id}"><path d="${outline(corners)}"/></clipPath><g clip-path="url(#${uid}${id})" fill="url(#${uid}on${id})" fill-opacity="${n(strength)}">${ovals.join("")}</g>`;
  };
  return (
    oval("post", 0.1, [0.4, 0.4], 0.5) +
    oval("cap", 0, [0.4, 0.2], 0.76) +
    oval("side", 0.1, [0.34, 0.24], 0.31) +
    oval("slab", 0.02, [0.3, 0.14], 0.46) +
    oval("top", 0, [0.24, 0.08], 0.88)
  );
}
