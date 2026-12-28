import { ease } from "../noise";
import { pngLink } from "../png";
import { clamp, n } from "../svg";
import { Canvas, hash, noise2, type Rgb, type Veil } from "./canvas";
import type { Look } from "./country";
import { growthOf } from "./growth";
import { blend, type Lamp, under } from "./light";
import {
  fill,
  LENS,
  type Near,
  type NearPlace,
  shadeAt,
  type Words,
} from "./near";
import { bush, drawPalm, fir, LEAF, NEEDLE, stroke } from "./trees";
import type { View } from "./view";

/**
 * Open ground below us, with a house on one side, trees on the other and a wall
 * behind. It is about a hundred metres off, so there is room on it for what is
 * as large as a house, such as a bonfire. By the sea it ends in a shore.
 */
export interface Yard extends Near {
  /** The middle of the open ground, and the units of a metre there. */
  middle: { x: number; foot: number; metre: number };
  /** The corner of the roof of the house, where a line can end. */
  corner: { x: number; y: number };
  /**
   * The place as a picture, in the light of the hour and of a fire in its
   * middle, if there is one. It lies over the shade that the words stand on, or
   * nobody could see the ground.
   */
  picture: (fire: Fire | null) => string;
}

export interface Fire {
  /** Red, green and blue as shares, and how strong it is from 0 to 1. */
  color: Rgb;
  strength: number;
  /** At this many metres from it there is half of its light. */
  reach: number;
}

/** We stand so many metres above the ground. */
const HIGH = 17;
/** The left edge of the picture, and the row of its first dots. */
const LEFT = 664;
const TOP = 34;
/** Where the middle is, in units below the horizon. That is 92 metres off. */
const MIDDLE = 838;
const DOWN = 160;
/** On a short screen the next line of words is higher up. */
const SHORT = { below: 0.9, down: 146, end: 0.744, lift: 0.014 };
const TALL = { down: DOWN, end: 0.758, lift: 0.018 };
/** The corner of the house next to us, and its sizes in metres. */
const HOUSE = { x: 930, down: 140, deep: 9.5 };
const WALL = { from: 726, down: 113, tall: 1.8 };
/**
 * The shore that ends the ground by the sea. It begins at the end of the wall,
 * and is the farthest to the left at `left`. Its corner is so wide and deep.
 */
const SHORE = { left: 676, wide: 116, deep: 46 };

const SNOW: Rgb = [238, 243, 250];
const EARTH: Rgb = [168, 134, 98];
const SAND: Rgb = [222, 200, 160];
const PLASTER: Rgb = [226, 198, 164];
const BRICK: Rgb = [178, 126, 98];
const STONE: Rgb = [150, 146, 138];
const ROOF: Rgb = [142, 78, 62];
const GLASS: Rgb = [70, 78, 88];
const BARK: Rgb = [116, 92, 70];
const FOAM: Rgb = [232, 238, 240];

export const yard: NearPlace<Yard> = {
  busy: [720, 950],
  isLater: true,
  // By the sea it is at the end of the beach, and not in the open water.
  minds({ spots: { sea }, at }) {
    const x = at(MIDDLE);
    return sea && x > sea.from && x < sea.to ? 12 : 0;
  },
  draw(bare, words) {
    const { k } = bare;
    const height = bare.horizon / 0.665;
    const { down, end, lift } = k < SHORT.below ? SHORT : TALL;
    // Without a line about the weather all other words are higher up by this.
    const up = words ? 0 : lift * height;
    const horizon = bare.horizon - up;
    const view = { ...bare, horizon };
    const metre = (down / HIGH) * k;
    const foot = horizon + down * k;
    const middle = { x: MIDDLE, foot, metre };
    const eaves = isHilly(view.look) ? 5.1 : 6.6;
    return {
      from: 700,
      to: 1010,
      foot,
      metre,
      down: HIGH,
      high: { from: HOUSE.x - 40, to: 1010, top: horizon + 60 * k },
      words,
      middle,
      corner: { x: HOUSE.x, y: horizon + (1 - eaves / HIGH) * HOUSE.down * k },
      picture: (fire) =>
        paintYard(view, { down, end: end * height - up, words, fire }),
    };
  },
};

/** Houses there are low, with a sloping roof. */
const isHilly = ({ scene }: Look) => scene === "hills" || scene === "mountains";

/** A point on the ground, in metres: to the right of us, and away from us. */
interface Spot {
  across: number;
  away: number;
}

/** Where something is on the ground that is seen at that place. */
const spotAt = (x: number, down: number): Spot => {
  const away = (HIGH * LENS) / down;
  return { across: ((x - 500) * away) / LENS, away };
};

interface Tree extends Spot {
  kind: "broad" | "fir" | "palm";
  x: number;
  down: number;
  /** In metres. */
  tall: number;
}

/** Trees that grow in such a land, first the ones behind the wall. */
function treesOf({ scene, trees, isWarm, cover, seed }: Look): Tree[] {
  const kind =
    scene === "coast" && isWarm ? "palm" : trees === "fir" ? "fir" : "broad";
  const sizes = { broad: 7, fir: 11, palm: 9 };
  const places = [
    [762, 108],
    [806, 106],
    [874, 107],
    [748, 122],
    [724, 137],
  ];
  return (
    places
      .map(([x, down], i) => ({
        ...spotAt(x, down),
        kind: kind as Tree["kind"],
        x,
        down,
        tall: sizes[kind] * (0.8 + 0.35 * hash(i, 5, seed + 31)),
      }))
      // In the desert only two of them have found water.
      .filter((_, i) => cover !== "bare" || kind === "palm" || i > 2)
  );
}

/** The shore: from the wall to the left, and in a bend below the middle. */
interface Shore {
  /** Where the wall begins. */
  wall: number;
  left: number;
  /** Where the bend is, across and in units below the horizon. */
  mid: number;
  bend: number;
}

function shoreFor(words: Words | null, end: number): Shore {
  // Beside long words it is farther to the right.
  const left = clamp((words?.right ?? 0) + 72, SHORE.left, MIDDLE - 60);
  return {
    wall: Math.max(WALL.from, left + 22),
    left,
    mid: left + SHORE.wide,
    // Its waves need some room, or the picture would cut them off.
    bend: end - 9 - SHORE.deep,
  };
}

/** How wide it is there from `mid` to the left, above the bend. */
const wideAt = ({ wall, left, mid, bend }: Shore, down: number) =>
  mid -
  left -
  (wall - 3 - left) * clamp((bend - down) / (bend - WALL.down), 0, 1) ** 1.7;

/** All that the parts of the place need to know. */
interface Site {
  view: View;
  veil: Veil;
  trees: Tree[];
  fire: (Fire & Spot) | null;
  /** Its end by the sea. */
  shore: Shore | null;
  /** The light that a thing stands in there. */
  lampAt: (spot: Spot) => Lamp;
}

function paintYard(
  view: View,
  {
    down,
    end,
    words,
    fire,
  }: { down: number; end: number; words: Words | null; fire: Fire | null },
): string {
  const { horizon, k, lamp } = view;
  const { scale, air } = view.canvas;
  const top = Math.round((horizon + TOP * k) * scale);
  const rows = Math.round(end * scale) - top;
  const canvas = new Canvas(scale, top, rows, air, 1);
  const burning = fire && { ...fire, ...spotAt(MIDDLE, down) };
  const shore =
    view.look.scene === "coast" ? shoreFor(words, (end - horizon) / k) : null;
  const site: Site = {
    view: { ...view, canvas, spots: undefined },
    veil: new Float32Array(rows).fill(0.03 + 0.5 * view.look.haze),
    trees: treesOf(view.look).filter(
      ({ x, down }) => !shore || x > shore.mid - wideAt(shore, down) + 12,
    ),
    fire: burning,
    shore,
    lampAt: (spot) => (burning ? firelight(lamp, burning, spot) : lamp),
  };
  paintGround(site);
  if (shore) paintShore(site, shore);
  paintWall(site);
  for (const [i, tree] of site.trees.entries()) paintTree(site, tree, i);
  paintHouse(site);
  return cutOut(site, end, words, fire ? 0.12 : 0.34);
}

/** How much light of a fire there is so many metres from it. */
const shareOf = ({ strength, reach }: Fire, off: number) =>
  (2.1 * strength) / (1 + (off / reach) ** 2);

/** The light of the hour, and that of the fire on top of it. */
function firelight(lamp: Lamp, fire: Fire & Spot, spot: Spot): Lamp {
  const [dx, dz] = [fire.across - spot.across, spot.away - fire.away];
  const off = Math.hypot(dx, dz);
  const much = shareOf(fire, off);
  return {
    right: dx / Math.hypot(dx, dz, 4),
    // It stands high over the ground near it, and shines flat over the rest.
    up: 5 / Math.hypot(off, 5),
    away: -dz / Math.hypot(dx, dz, 4),
    direct: lamp.direct.map((v, i) => 0.6 * v + fire.color[i] * much) as Rgb,
    sky: lamp.sky,
  };
}

/**
 * Trodden earth in the middle with grass around it, or sand, or snow. If it ends
 * in a shore it goes on as far as that can be.
 */
function paintGround({ view, veil, trees, fire, shore }: Site) {
  const { canvas, horizon, k, look, lamp } = view;
  const { scale } = canvas;
  const { sky, direct } = lamp;
  const isSand = look.scene === "coast" || look.scene === "desert";
  const growth = growthOf(look);
  const middle = fire ?? spotAt(MIDDLE, DOWN);
  const snowy = (color: Rgb) => blend(color, SNOW, look.white * 0.9);
  const [earth, burnt, grass, dry] = [
    isSand ? SAND : EARTH,
    [118, 96, 78] as Rgb,
    growth.grass,
    growth.dry,
  ].map(snowy);
  const shadowAt = shadowsOf(trees, fire);
  const top = canvas.row(horizon + WALL.down * k);
  // Three dots at a time, for this runs for all of the ground. No new arrays
  // are made here, because that would take longer than all the rest.
  for (let y = Math.max(0, Math.floor(top)); y < canvas.rows; y++) {
    const down = (canvas.y(y) - horizon) / k;
    const away = (HIGH * LENS) / down;
    const cover = clamp(y + 1 - top, 0, 1);
    // Farther to the left there is only the sea.
    const from = shore ? shore.mid - 1.2 * wideAt(shore, down) : LEFT;
    for (let x = Math.floor(from * scale); x < canvas.width; x += 3) {
      const at = x / scale;
      const across = ((at - 500) * away) / LENS;
      const patch = noise2(across / 4.2 + 40, away / 4.2, 21);
      // Between the trees on the left nobody can see where it ends.
      const seen = shore
        ? cover
        : cover * ease(672, 716, at + 36 * (patch - 0.5));
      if (seen === 0) continue;
      const off = Math.hypot(across - middle.across, away - middle.away);
      const fine = noise2(across * 1.7 + 90, away / 1.5, 22) - 0.5;
      const green = isSand
        ? 0.35 * ease(0.62, 0.8, patch) * ease(9, 16, off)
        : ease(5, 11, off + 7 * (patch - 0.5)) * ease(0.2, 0.55, patch);
      const pale = clamp(0.9 * (patch - 0.3), 0, 1);
      // Ash and burnt grass right around the wood.
      const ash = 0.6 * ease(4.6, 2.6, off);
      const much = fire ? shareOf(fire, off) : 0;
      const up = fire ? 5 / Math.hypot(off, 5) : lamp.up;
      const shade = shadowAt(across, away);
      const rough = 1 + (0.16 + 0.34 * green) * fine;
      const lit = (0.06 + 0.78 * up) * rough * shade;
      const open = 0.66 * rough * (0.75 + 0.25 * shade);
      const tone = (i: number) => {
        const bare = earth[i] + (burnt[i] - earth[i]) * ash;
        const blade = grass[i] + (dry[i] - grass[i]) * pale;
        const shine = fire ? 0.6 * direct[i] + fire.color[i] * much : direct[i];
        return (bare + (blade - bare) * green) * (sky[i] * open + shine * lit);
      };
      const [red, blue] = [tone(0), tone(2)];
      // Red comes to its end first, and pale sand by a fire would turn green.
      const by = Math.min(1, 244 / Math.max(red, 1));
      const [r, g, b] = [red * by, tone(1) * by, blue * by];
      for (let i = 0; i < 3; i++) canvas.dot(x + i, y, r, g, b, seen, veil[y]);
    }
  }
}

/**
 * Cuts the ground off at the sea: wet sand, then a line of foam. The shore goes
 * from the end of the wall to the left, and in a bend below the open ground.
 */
function paintShore({ view, veil, lampAt }: Site, shore: Shore) {
  const { canvas, horizon, k } = view;
  const { data, scale, width } = canvas;
  const { mid, bend } = shore;
  const first = Math.floor(canvas.row(horizon + WALL.down * k));
  for (let y = Math.max(0, first); y < canvas.rows; y++) {
    const down = (canvas.y(y) - horizon) / k;
    // Units of a metre there, across and away from us.
    const [across, away] = [down / HIGH, down ** 2 / (HIGH * LENS)];
    const wide = wideAt(shore, down);
    const v = Math.max(0, (down - bend) / SHORE.deep);
    for (let x = Math.floor(LEFT * scale); x < width; x++) {
      const at = x / scale;
      const u = Math.max(0, (mid - at) / wide);
      const i = (y * width + x) * 4;
      const plain = Math.hypot(u, v);
      // Nothing changes well inside, and there is nothing far outside.
      if (plain < 0.6 && v === 0) break;
      if (plain < 0.6) continue;
      if (plain > 1.3) {
        data.fill(0, i, i + 4);
        continue;
      }
      const wave =
        0.2 * (noise2(at / 58, down / 16, 27) - 0.5) +
        0.05 * (noise2(at / 13, down / 5, 29) - 0.5);
      const s = plain + wave;
      // How much that changes over a unit and over a metre, and so how far it
      // is to the sea.
      const [du, dv] = [u / s / wide, v / s / SHORE.deep];
      const unit = Math.hypot(du, dv);
      const metre = Math.hypot(du * across, dv * away);
      const [units, metres] = [(1 - s) / unit, (1 - s) / metre];
      const cover = clamp(units * scale + 0.5, 0, 1);
      const wet = cover * (1 - 0.3 * ease(3.2, 0.2, metres));
      for (let c = 0; c < 3; c++) data[i + c] *= wet;
      data[i + 3] *= cover;
      // One line at the sand, and a thin one that is broken, farther out.
      const gap = (1.2 * metre) / unit;
      if (units > 1.5 || units < -gap - 3) continue;
      const broken = noise2(at / 9 + 7, down / 4, 28);
      const foam =
        clamp(1.5 - Math.abs(units + 0.8), 0, 1) * (0.2 + 0.9 * broken) +
        0.5 *
          clamp(1.2 - Math.abs(units + gap + 1.5), 0, 1) *
          ease(0.45, 0.6, broken);
      if (foam < 0.03) continue;
      const [r, g, b] = under(FOAM, lampAt(spotAt(at, down)), 0.42, 0.62);
      canvas.dot(x, y, r, g, b, Math.min(1, foam), veil[y]);
    }
  }
}

/** How much light trunks leave on the ground. Those by a fire throw shade away. */
function shadowsOf(trees: Tree[], fire: Spot | null) {
  const trunks = trees.map(({ across, away }) => {
    const [dx, dz] = fire ? [across - fire.across, away - fire.away] : [0, 0];
    const long = Math.hypot(dx, dz) || 1;
    return { across, away, ux: dx / long, uz: dz / long };
  });
  return (across: number, away: number): number => {
    let light = 1;
    for (const trunk of trunks) {
      const dx = across - trunk.across;
      const dz = away - trunk.away;
      if (Math.abs(dx) < 2.4 && Math.abs(dz) < 2.4)
        light *= 0.62 + 0.38 * ease(0.4, 2.4, Math.hypot(dx, dz));
      if (!fire) continue;
      const along = dx * trunk.ux + dz * trunk.uz;
      if (along < 0 || along > 16) continue;
      const aside = Math.abs(dx * trunk.uz - dz * trunk.ux);
      const wide = 0.7 + 0.05 * along;
      if (aside < wide)
        light *= 1 - 0.6 * ease(wide, wide - 0.35, aside) * ease(16, 4, along);
    }
    return light;
  };
}

function paintTree({ view, veil, lampAt }: Site, tree: Tree, i: number) {
  const { canvas, horizon, k, look } = view;
  const { x, down, tall, kind } = tree;
  const metre = (down / HIGH) * k;
  const foot = horizon + down * k;
  const lamp = lampAt(tree);
  const own = { ...view, lamp };
  const seed = look.seed + i * 7;
  if (kind === "palm") {
    const lean = (hash(i, 6, seed) - 0.5) * 34;
    return drawPalm(own, veil, x, down, (tall * down) / HIGH, lean, seed);
  }
  const wood = under(BARK, lamp, 0.5, 0.6);
  const stem = foot - 0.5 * tall * metre;
  const wide = 0.055 * tall * metre;
  stroke(canvas, [x, foot, x, stem], [wide, 0.6 * wide], wood, veil);
  const tint = 0.85 + 0.3 * hash(i, 5, seed);
  if (kind === "fir") {
    const leaf = NEEDLE.map((v) => v * tint) as Rgb;
    return fir(own, veil, x, foot - 0.8 * metre, tall * metre, leaf, seed);
  }
  const leaf = LEAF.map((v) => v * tint) as Rgb;
  bush(
    own,
    veil,
    x,
    foot - 0.42 * tall * metre,
    0.42 * tall * metre,
    leaf,
    seed,
  );
}

/** From one point on the ground to another, and between two heights. */
interface Face {
  a: Spot;
  b: Spot;
  from?: number;
  to: number;
  color: Rgb;
  /** Share of the light that falls on it. */
  facing: number;
}

/** Where a point is in the picture that is `up` metres over the ground. */
const seenAt = (
  { horizon, k }: Pick<View, "horizon" | "k">,
  { across, away }: Spot,
  up: number,
): [x: number, y: number] => [
  500 + (across * LENS) / away,
  horizon + (((HIGH - up) * LENS) / away) * k,
];

/** An upright wall, in strips, for the light on it changes along the way. */
function paintFace({ view, veil, lampAt }: Site, face: Face) {
  const { a, b, from = 0, to, color, facing } = face;
  const parts = 14;
  const at = (t: number): Spot => ({
    across: a.across + (b.across - a.across) * t,
    away: a.away + (b.away - a.away) * t,
  });
  for (let i = 0; i < parts; i++) {
    const [p, q] = [at(i / parts), at((i + 1) / parts)];
    if (seenAt(view, p, 0)[0] > 1004) break;
    const lamp = lampAt(p);
    // Strips overlap a little, or the ground would show between them.
    const more = i < parts - 1 ? 0.6 : 0;
    const [x0, y0] = seenAt(view, p, from);
    const [x1, y1] = seenAt(view, q, from);
    const [, y2] = seenAt(view, q, to);
    const [, y3] = seenAt(view, p, to);
    const tone = under(color, lamp, facing * (0.35 + 0.4 * lamp.up), 0.62);
    fill(
      view.canvas,
      [
        [x0, y0],
        [x1 + more, y1],
        [x1 + more, y2],
        [x0, y3],
      ],
      tone,
      veil,
    );
  }
}

/** The wall at the back of the ground: brick, or stones in the hills. */
function paintWall(site: Site) {
  const { look } = site.view;
  const face = {
    a: spotAt(site.shore?.wall ?? WALL.from, WALL.down),
    b: spotAt(HOUSE.x - 34, WALL.down),
    facing: 1.1,
  };
  const { tall } = WALL;
  const color = isHilly(look)
    ? STONE
    : look.scene === "plains"
      ? BRICK
      : PLASTER;
  paintFace(site, { ...face, to: tall, color });
  const rim = blend(color, SNOW, 0.35);
  paintFace(site, { ...face, from: tall, to: tall + 0.16, color: rim });
}

/**
 * The house next to it. One wall faces the open ground, and one faces us. It has
 * a flat roof with a water tank in the plains, and a sloping one in the hills.
 */
function paintHouse(site: Site) {
  const { view, veil, lampAt } = site;
  const { white } = view.look;
  const isLow = isHilly(view.look);
  const near = spotAt(HOUSE.x, HOUSE.down);
  const far = { across: near.across, away: near.away + HOUSE.deep };
  const right = { across: near.across + 14, away: near.away };
  const tall = isLow ? 5.4 : 6.8;
  const color = isLow ? blend(PLASTER, SNOW, 0.35) : PLASTER;
  const shape = (corners: [x: number, y: number][], tone: Rgb) =>
    fill(view.canvas, corners, tone, veil);
  const see = (spot: Spot, up: number) => seenAt(view, spot, up);
  if (!isLow) {
    const back = { across: right.across, away: far.away };
    const top = blend(under([176, 160, 140], view.lamp, 0.5, 0.7), SNOW, white);
    shape(
      [see(near, tall), see(right, tall), see(back, tall), see(far, tall)],
      top,
    );
    const tank = { across: near.across + 4.4, away: near.away + 5 };
    const end = { across: tank.across + 1.7, away: tank.away };
    const dark: Rgb = [66, 70, 78];
    paintFace(site, {
      a: tank,
      b: end,
      from: tall,
      to: tall + 1.6,
      color: dark,
      facing: 1,
    });
  }
  paintFace(site, { a: far, b: near, to: tall, color, facing: 1.5 });
  paintFace(site, { a: near, b: right, to: tall, color, facing: 0.95 });
  if (isLow) {
    const mid = near.away + HOUSE.deep / 2;
    const ridge = { across: near.across, away: mid };
    const gable = under(color, lampAt(ridge), 0.85, 0.62);
    shape([see(far, tall), see(ridge, tall + 2.5), see(near, tall)], gable);
    const eave = { across: near.across - 0.5, away: near.away - 0.5 };
    const out = { across: ridge.across - 0.5, away: mid };
    const tiles = blend(ROOF, SNOW, 0.9 * white);
    shape(
      [
        see(eave, tall - 0.2),
        see({ ...right, away: eave.away }, tall - 0.2),
        see({ ...right, away: mid }, tall + 2.6),
        see(out, tall + 2.6),
      ],
      under(tiles, lampAt(near), 0.42, 0.75),
    );
  } else {
    const rim = blend(color, SNOW, 0.4 + 0.5 * white);
    const edge = { from: tall, to: tall + 0.5, color: rim };
    paintFace(site, { ...edge, a: far, b: near, facing: 1.5 });
    paintFace(site, { ...edge, a: near, b: right, facing: 0.95 });
  }
  paintOpenings(site, near, isLow);
}

/** Windows on both walls, some with light inside, and a door to the ground. */
function paintOpenings(
  { view, veil, lampAt }: Site,
  near: Spot,
  isLow: boolean,
) {
  const { canvas, look, darkness } = view;
  const pane = (a: Spot, b: Spot, [low, top]: number[], isLit: boolean) => {
    const see = (spot: Spot, up: number) => seenAt(view, spot, up);
    const lamp = lampAt(a);
    const wood = under(blend(PLASTER, SNOW, 0.5), lamp, 0.8, 0.9);
    const glass = blend(
      under(GLASS, lamp, 0.25, 0.7),
      [255, 196, 112],
      isLit ? 0.88 * darkness : 0,
    );
    const slope = (s: number, more: number): [number, number][] => {
      const [x0, y0] = see(a, low);
      const [x1, y1] = see(b, low);
      const [, y2] = see(b, top);
      const [, y3] = see(a, top);
      return [
        [x0 - s, y0 + more],
        [x1 + s, y1 + more],
        [x1 + s, y2 - s],
        [x0 - s, y3 - s],
      ];
    };
    fill(canvas, slope(0.9, 0.9), wood, veil);
    fill(canvas, slope(0, 0), glass, veil);
  };
  const isLit = (i: number) => hash(i, 3, look.seed + 77) < 0.55;
  const floors = isLow
    ? [[1, 2.4]]
    : [
        [0.95, 2.35],
        [4.1, 5.5],
      ];
  floors.forEach((floor, row) => {
    for (let i = 0; i < 3; i++) {
      const a = { ...near, across: near.across + 1.5 + 2.9 * i };
      const b = { ...a, across: a.across + 1.25 };
      pane(a, b, floor, isLit(row * 3 + i));
    }
    for (const [i, deep] of [2, 6].entries()) {
      const isDoor = row === 0 && i === 0;
      const a = { ...near, away: near.away + deep + 1.5 };
      const b = { ...near, away: near.away + deep };
      pane(a, b, isDoor ? [0, 2.1] : floor, isDoor || isLit(9 + row * 2 + i));
    }
  });
}

/** Only this place, which goes over into the dark where nothing marks its end. */
function cutOut(
  { view, shore }: Site,
  end: number,
  words: Words | null,
  /** How far it goes into the shade that is around it. */
  shade: number,
): string {
  const { canvas, horizon, k } = view;
  const { data, width, rows, scale } = canvas;
  const from = Math.round(LEFT * scale);
  const wide = width - from;
  const pixels = new Uint8ClampedArray(wide * rows * 4);
  const start = Math.max(LEFT, (words?.right ?? 0) + 8);
  const ground = horizon + WALL.down * k;
  for (let y = 0; y < rows; y++) {
    const at = canvas.y(y);
    const low =
      (shore ? 1 : 1 - ease(end - 48 * k, end - 1, at)) *
      (1 - shade * ease(horizon + TOP * k, end, at));
    const under = ease(ground, ground + 14 * k, at);
    for (let x = 0; x < wide; x++) {
      const i = (y * width + x + from) * 4;
      const o = (y * wide + x) * 4;
      const cover = data[i + 3];
      if (cover < 0.01) continue;
      const across = (x + from) / scale;
      const uneven = 30 * (noise2(across / 22, at / 9, 23) - 0.5);
      const side = shore ? 1 : ease(start, start + 74, across + uneven);
      const free = words ? 1 - shadeAt(words, across, at) : 1;
      const seen = cover * low * free * (1 - under + under * side);
      if (seen < 0.02) continue;
      // Steps that nobody can see pack much smaller.
      for (let c = 0; c < 3; c++)
        pixels[o + c] = Math.round(data[i + c] / cover / 6) * 6;
      pixels[o + 3] = Math.round(51 * seen) * 5;
    }
  }
  const link = pngLink(wide, rows, pixels, true);
  return `<image x="${n(from / scale)}" y="${n(canvas.top / scale)}" width="${n(wide / scale)}" height="${n(rows / scale)}" preserveAspectRatio="none" href="${link}"/>`;
}
