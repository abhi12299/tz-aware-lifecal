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

/**
 * How far off the lamps on the wall are, in metres. Each has a little more room
 * than the one before it, or the far ones would hide each other.
 */
const ROW = [2, 2.31, 2.67, 3.08, 3.56, 4.1];
/** In the rain two of them get a cover of clay with holes, and go on burning. */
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
    const { uid } = evening;
    const wall = onNear(parapet, (own, near) => drawWall(own, near, scene));
    // The shade that the words stand on lies over it, and would turn yellow
    // flowers green, so most of it is there once more above that.
    const again = onNear(
      parapet,
      () =>
        `<use href="#${uid}wall" opacity=".6"/><use href="#${uid}garland" opacity=".6"/>`,
    );
    return [
      ...(isDark ? flying(scene) : []),
      { defs: glowOf(evening), land: isDark ? drawLamps(evening) : "" },
      wall,
      { over: again.land },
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

/** All that is on the wall, from the far end to us. */
function drawWall(
  evening: Evening,
  wall: Parapet,
  { isDark, isFalling }: Scene,
): string {
  const { isEve, isRaining, hour, seed, uid } = evening;
  // Clay lamps burn down in the night, and some are only lit on the day itself.
  const left = hour < 12 ? 0.25 + 0.75 * ease(3, 0, hour) : 1;
  const lamps = ROW.map((away, i): Diya => {
    const isCovered = isRaining && COVERED.includes(i);
    const isBurning =
      isCovered ||
      (!isRaining && hash(i, 1, seed + 700) <= left && !(isEve && i % 2 === 1));
    return {
      spot: onTop(wall, away),
      isLit: isDark && isBurning,
      isCovered,
    };
  });
  // One more stands on the post, like a mark at the end of the row.
  lamps.push({
    spot: onPost(wall),
    isLit: isDark && !isRaining,
    isCovered: false,
  });
  const lit = lamps.filter(({ isLit }) => isLit);
  const between = (i: number, across: number) => {
    const { x, y, metre } = onTop(
      wall,
      0.45 * ROW[i] + 0.55 * ROW[i + 1],
      across,
    );
    const at = { x, y: y - 0.018 * metre, metre };
    return flower(evening, at, i % 2 === 1, 0.72);
  };
  const loose = [between(0, 0.2), between(1, 0.3), "", between(3, 0.4)];
  return (
    `<defs>${diyaShapes(evening)}${flowerShapes(evening)}</defs><g id="${uid}wall">` +
    besideWords(
      evening,
      wall,
      plaster(evening, wall) + pools(evening, wall, lit),
    ) +
    (!isFalling
      ? rangoli(evening, wall, ROW[0], 0.25) +
        rangoli(evening, wall, ROW[2], 0.2)
      : "") +
    `<g id="${uid}garland">${garland(evening, wall)}</g>` +
    lamps
      .map((one, i) => (loose[i] ?? "") + drawDiya(evening, one))
      .reverse()
      .join("") +
    "</g>"
  );
}

type Corner = [x: number, y: number];

/** Lets the light on the wall fade beside long words, as the wall itself does. */
function besideWords(
  { uid }: Evening,
  { words, from }: Parapet,
  light: string,
): string {
  if (!words || words.right + 74 < from) return light;
  const [end, top] = [words.right + 18, words.top - 44];
  // Each strip takes away a part of what the ones above it have left.
  const strips = Array.from(
    { length: 8 },
    (_, i) => `<path d="M0 ${n(top + 5 * i)}H${n(end + 56)}V9999H0Z"/>`,
  ).join("");
  return `<linearGradient id="${uid}beside" gradientUnits="userSpaceOnUse" x1="${n(end)}" x2="${n(end + 56)}" y1="0" y2="0"><stop offset="0"/><stop offset="1" stop-opacity="0"/></linearGradient><mask id="${uid}words" maskUnits="userSpaceOnUse" x="600" y="${n(top - 200)}" width="410" height="500"><path d="M0 0H1010V9999H0Z" fill="#fff"/><g fill="url(#${uid}beside)" fill-opacity=".34">${strips}</g></mask><g mask="url(#${uid}words)">${light}</g>`;
}

/**
 * The side of the wall by day. It goes into the shade below a little later than
 * all else there, so that the garland hangs before something pale and warm.
 */
function plaster(evening: Evening, wall: Parapet): string {
  const { uid, horizon, k, strength } = evening;
  if (strength >= 1) return "";
  const color = paint(evening, "#ffd99c", horizon, { lit: 0.45, open: 1.1 });
  const { side, slab } = facesOf(wall);
  const { low } = wall;
  const high = horizon + 45 * k;
  const [far, near] = side;
  const down: Corner[] = [far, near, [near[0], low], [far[0], low]];
  return `<linearGradient id="${uid}plaster" gradientUnits="userSpaceOnUse" x1="0" y1="${n(high)}" x2="0" y2="${n(low)}"><stop offset="0" stop-color="${color}" stop-opacity=".6"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient><g fill="url(#${uid}plaster)" fill-opacity="${n(1 - strength)}"><path d="${outline(down)}"/><path d="${outline(slab)}"/></g>`;
}

const outline = (corners: Corner[]) =>
  `M${corners.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;

/** Warm light on the top of the wall and on its side, inside their edges. */
function pools({ uid, strength }: Evening, wall: Parapet, lit: Diya[]): string {
  if (lit.length === 0) return "";
  const { top, slab, side, post, cap } = facesOf(wall);
  const clip = (id: string, corners: Corner[]) =>
    `<clipPath id="${uid}${id}"><path d="${outline(corners)}"/></clipPath>`;
  const oval = (
    id: string,
    down: number,
    [rx, ry]: [across: number, up: number],
    share: number,
  ) =>
    `<g clip-path="url(#${uid}${id})" fill="url(#${uid}warm)" fill-opacity="${n(share * strength)}">${lit.map(({ spot: { x, y, metre } }) => `<ellipse cx="${n(x)}" cy="${n(y + down * metre)}" rx="${n(rx * metre)}" ry="${n(Math.min(ry * metre, wall.low - y - down * metre))}"/>`).join("")}</g>`;
  return (
    `<radialGradient id="${uid}warm"><stop offset="0" stop-color="#ffc070" stop-opacity=".9"/><stop offset=".45" stop-color="#ff9d48" stop-opacity=".42"/><stop offset="1" stop-color="#ff8a3a" stop-opacity="0"/></radialGradient>` +
    clip("top", top) +
    clip("edge", slab) +
    clip("side", side) +
    clip("post", post) +
    clip("cap", cap) +
    oval("post", 0.1, [0.4, 0.4], 0.55) +
    oval("cap", 0, [0.4, 0.2], 0.9) +
    oval("side", 0.1, [0.34, 0.24], 0.36) +
    oval("edge", 0.02, [0.3, 0.14], 0.62) +
    oval("top", 0, [0.24, 0.08], 1)
  );
}
