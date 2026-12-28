import { hash } from "../land/canvas";
import type { Place } from "../land/places";
import { mix, n } from "../svg";
import { type Evening, light, stringColor } from "./lights";
import { lightOn, paint } from "./paint";
import { METRES } from "./sizes";

const BAUBLES = ["#d8412f", "#f1e8d4", "#e8b54a", "#d8412f", "#cfd6de"];
/** Rows of branches from the top down, as shares of its height. */
const ROWS = [0.17, 0.3, 0.43, 0.56, 0.69, 0.82, 0.95];

/**
 * The tree that a town sets up on its square: by day with balls on it, after
 * dark with lights that also fall on the paving. Trees nearer to us stand in
 * front of it.
 */
export function drawTownTree(evening: Evening, square: Place): string {
  const { seed, strength, uid, spots } = evening;
  const { from, to, foot, metre } = square;
  const x = (from + to) / 2;
  const tall = METRES.tree.tall * metre;
  const wide = METRES.tree.wide * metre;
  const top = foot - tall;
  const tone = (color: string, y: number, way: number, open = 0.9) =>
    paint(evening, square, color, y, { lit: lightOn(evening, way), open });

  // Its shadow falls away from the light, and is darkest where it stands.
  const { lamp } = spots;
  const away = Math.max(
    -1.6,
    Math.min(1.6, -lamp.right / Math.max(0.3, lamp.up)),
  );
  const cast = 0.3 * (1 - strength);
  const shadow =
    `<ellipse cx="${n(x + away * 0.32 * tall)}" cy="${n(foot + 0.012 * tall)}" rx="${n(wide * 0.5 + Math.abs(away) * 0.3 * tall)}" ry="${n(0.06 * tall)}" fill="#0b1418" fill-opacity="${n(cast)}"/>` +
    `<ellipse cx="${n(x)}" cy="${n(foot + 0.01 * tall)}" rx="${n(wide * 0.42)}" ry="${n(0.05 * tall)}" fill="#0b1418" fill-opacity="${n(0.34 + 0.1 * strength)}"/>`;
  const pool = `<ellipse cx="${n(x)}" cy="${n(foot + 0.02 * tall)}" rx="${n(wide * 1.7)}" ry="${n(0.24 * tall)}" fill="url(#${uid}pool)" fill-opacity="${n(strength)}"/>`;

  /** One row of branches, drooping at both ends, over the one below it. */
  const branches = [...ROWS].reverse().map((t, i) => {
    const half = (wide / 2) * t * (0.94 + 0.12 * hash(i, 3, seed));
    const y = top + t * tall;
    const up = Math.max(top, y - 0.24 * tall);
    const side = (way: number, color: string) => {
      const steps = 4;
      let edge = "";
      for (let s = 0; s <= steps; s++) {
        const out = half * (1 - s / steps);
        const drop = 0.018 * tall * (1 - s / steps);
        edge += `L${n(x + way * out)} ${n(y + drop)}`;
        if (s < steps)
          edge += `L${n(x + way * out * (1 - 0.13 / (1 - s / steps + 0.2)))} ${n(y - 0.02 * tall)}`;
      }
      return `<path d="M${n(x)} ${n(up)}${edge}Z" fill="${tone(color, y, way, 0.62 + 0.3 * (1 - t))}"/>`;
    };
    return side(-1, "#4a8a55") + side(1, "#3f7a4c");
  });
  const trunk = `<path d="M${n(x)} ${n(foot - 0.08 * tall)}V${n(foot)}" stroke="${tone("#6a523e", foot, 0)}" stroke-width="${n(0.055 * tall)}"/>`;
  const stand = `<path d="M${n(x - 0.09 * tall)} ${n(foot + 0.4)}H${n(x + 0.09 * tall)}" stroke="${tone("#8a5a40", foot, 0)}" stroke-width="${n(0.035 * tall)}" stroke-linecap="round"/>`;

  const spot = (i: number, count: number) => {
    const t = 0.1 + 0.84 * ((i + 0.5) / count) ** 0.62;
    const turn = i * 2.4 + hash(i, 8, seed);
    return {
      x: x + Math.sin(turn) * wide * 0.37 * t,
      y: top + t * tall,
      isBack: Math.cos(turn) < -0.5,
    };
  };
  const balls = Array.from({ length: 26 }, (_, i) => {
    const { isBack, ...at } = spot(i, 26);
    if (isBack) return "";
    const color = tone(BAUBLES[i % BAUBLES.length], at.y, 0, 1.05);
    return `<circle cx="${n(at.x)}" cy="${n(at.y)}" r="${n(Math.max(0.55, (METRES.bauble / 2) * metre))}" fill="${color}"/>`;
  });
  const star = (METRES.star / 2) * metre;
  const plain = `<g fill-opacity="${n(1 - 0.8 * strength)}">${balls.join("")}<path transform="translate(${n(x)} ${n(top - star * 0.4)})" d="M0 ${n(-star)}L${n(star * 0.3)} ${n(-star * 0.3)}L${n(star)} 0L${n(star * 0.3)} ${n(star * 0.3)}L0 ${n(star)}L${n(-star * 0.3)} ${n(star * 0.3)}L${n(-star)} 0L${n(-star * 0.3)} ${n(-star * 0.3)}Z" fill="${tone("#f2c65c", top, 0, 1.1)}"/></g>`;
  let lit = "";
  if (strength > 0.03) {
    const lights = Array.from({ length: 44 }, (_, i) => {
      const { isBack, ...at } = spot(i, 44);
      return light(evening, at, {
        color: stringColor(i),
        wide: 0.78,
        glow: 3.7,
        far: square.away,
        dim: (isBack ? 0.5 : 0.95) * (0.8 + 0.2 * hash(i, 3, seed)),
      });
    });
    lit =
      `<ellipse cx="${n(x)}" cy="${n(top + 0.55 * tall)}" rx="${n(wide * 0.9)}" ry="${n(0.7 * tall)}" fill="url(#${uid}pool)" fill-opacity="${n(0.5 * strength)}"/>` +
      lights.join("") +
      light(
        evening,
        { x, y: top - star * 0.4 },
        { color: "#fff1c9", wide: 1.5, glow: 11 },
      );
  }
  const posts = drawPosts(evening, square);
  const box = [from - 60, top - 12, to + 60, foot + 40] as const;
  return (
    pool +
    posts +
    shadow +
    stand +
    trunk +
    branches.join("") +
    plain +
    lit +
    spots.front([...box])
  );
}

/** Lamp posts around the square, with a string of bulbs from one to the next. */
function drawPosts(evening: Evening, square: Place): string {
  const { strength, seed } = evening;
  const { from, to, foot, metre, away } = square;
  const middle = (from + to) / 2;
  // Two at the back and two at the front, where things look a little larger.
  const posts = [
    { x: middle - 15 * metre, down: -0.7 },
    { x: middle - 7.6 * metre, down: -2 },
    { x: middle + 7.6 * metre, down: -2 },
    { x: middle + 15 * metre, down: -0.7 },
  ].map(({ x, down }) => {
    const y = foot + down * metre;
    return { x, foot: y, top: y - METRES.post.tall * metre };
  });
  const iron = posts.map(({ x, foot: y, top }) => {
    const color = mix(
      paint(evening, square, "#4a4d52", y),
      "#8b7a66",
      0.15 * strength,
    );
    return `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(0.9 * metre)}" ry="${n(0.22 * metre)}" fill="#0b1418" fill-opacity=".3"/><path d="M${n(x)} ${n(top)}V${n(y)}" stroke="${color}" stroke-width="${n(Math.max(0.6, METRES.post.wide * metre))}"/>`;
  });
  const strings = posts.slice(1).map((post, i) => {
    const before = posts[i];
    const sag = 0.8 * metre;
    const count = Math.round((post.x - before.x) / (1.1 * metre));
    const at = (t: number) => ({
      x: before.x + (post.x - before.x) * t,
      y: before.top + (post.top - before.top) * t + sag * 4 * t * (1 - t),
    });
    const line = `<path d="M${n(before.x)} ${n(before.top)}Q${n((before.x + post.x) / 2)} ${n((before.top + post.top) / 2 + 2 * sag)} ${n(post.x)} ${n(post.top)}" fill="none" stroke="${paint(evening, square, "#2f6a45", before.top)}" stroke-width="${n(0.2 * metre)}"/>`;
    if (strength < 0.03) return line;
    const bulbs = Array.from({ length: count }, (_, j) =>
      light(evening, at((j + 0.5) / count), {
        color: stringColor(j + i),
        wide: 0.62,
        glow: 3.2,
        far: away,
        dim: 0.8 + 0.2 * hash(j, 4, seed + i),
      }),
    );
    return line + bulbs.join("");
  });
  return iron.join("") + strings.join("");
}
