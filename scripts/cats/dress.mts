import { noise3, type Paint, smooth, type Thing } from "./groom.mts";
import {
  blend,
  FALLEN,
  partyHat,
  pomeloHat,
  witchHat,
  woolHat,
} from "./hats.mts";
import { flowerCrown, rakhi } from "./props.mts";
import {
  type Axes,
  add,
  bone,
  chain,
  cross,
  curveChain,
  dot,
  egg,
  lathe,
  length,
  moved,
  NONE,
  type Patch,
  type Shape,
  Solid,
  scale,
  sub,
  unit,
  type Vec,
} from "./solid.mts";
import type { Dress, Fit } from "./worn.mts";

/** How a hat sits: where the middle of its rim is, and how it leans. */
interface Seat {
  at: Vec;
  /** Degrees to its own right, to the front, and round its axis. */
  tilt?: number;
  nod?: number;
  turn?: number;
  size?: number;
  /** How wide its rim is, from the middle. A stiff thing has none that bends. */
  rim?: number;
  /** How far the rim sinks into the fur. */
  deep?: number;
}

/**
 * Puts something that was made round its own middle on top of the head. A skull
 * is round and no rim is, so the rim is bent until it lies on it all the way.
 */
export function onHead(
  { face, solid }: Fit,
  thing: Thing,
  { at, tilt = 0, nod = 0, turn = 0, size = 1, rim = 0, deep = 0.3 }: Seat,
): Thing {
  const swing = (a: Vec, b: Vec, degrees: number): [Vec, Vec] => {
    const [sin, cos] = [
      Math.sin((degrees * Math.PI) / 180),
      Math.cos((degrees * Math.PI) / 180),
    ];
    return [
      add(scale(a, cos), scale(b, -sin)),
      add(scale(b, cos), scale(a, sin)),
    ];
  };
  let [r, u, f] = face.axes;
  [r, u] = swing(r, u, tilt);
  [f, u] = swing(f, u, nod);
  [f, r] = swing(f, r, turn);
  const to = face.at(at);
  const by = face.size * size;
  const stiff = (p: Vec): Vec => {
    const d = scale(sub(p, to), 1 / by);
    return [dot(d, r), dot(d, u), dot(d, f)];
  };
  const skull = new Solid(
    solid.shapes.filter(({ tag }) => ["head", "bridge", "eye"].includes(tag)),
  );
  /** How high the fur is under a place in the hat. */
  const under = (x: number, z: number) => {
    let y = 5;
    for (let k = 0; k < 60 && y > -4; k++) {
      const p = add(add(scale(r, x), scale(f, z)), scale(u, y));
      const gap = skull.gap(...add(to, scale(p, by))) / by;
      if (gap < 0.01) break;
      y -= gap * 0.8;
    }
    return y - deep / by;
  };
  const many = 40;
  const low = Array.from({ length: many }, (_, i) => {
    const a = (i / many) * 2 * Math.PI;
    return rim && under(rim * Math.cos(a), rim * Math.sin(a));
  });
  const crest = rim && under(0, 0);
  /** Into the measure of the hat, as it was before its rim gave way. */
  const back = (p: Vec): Vec => {
    const [x, y, z] = stiff(p);
    const a = (Math.atan2(z, x) / (2 * Math.PI) + 1) * many;
    const i = Math.floor(a);
    const here =
      low[i % many] + (low[(i + 1) % many] - low[i % many]) * (a - i);
    // Between the crest and the rim it is round.
    const out = rim && Math.min(1, Math.hypot(x, z) / rim) ** 2;
    const dip = crest + (here - crest) * out;
    return [x, y - dip * smooth(3 + dip, Math.max(0, dip), y), z];
  };
  const most = Math.max(...[crest, ...low].map(Math.abs));
  const { bump } = thing;
  return {
    ...thing,
    shapes: moved(thing.shapes, to, [r, u, f], by).map((s, i) => ({
      ...s,
      reach: s.reach + most * by,
      gap: (x, y, z) => thing.shapes[i].gap(...back([x, y, z])) * by * 0.8,
    })),
    paint: (p, tag) => thing.paint(back(p), tag),
    bump: bump && ((p, tag) => bump(back(p), tag) * by),
  };
}

/** A place on something that lies on the cat, and which way is off its skin. */
interface Spot {
  at: Vec;
  out: Vec;
}

/**
 * Lays a loop round the neck. The fur holds it at the nape, and the rest slides
 * down over the shoulders and the chest until it hangs by its own weight. `long`
 * is its length, and `off` how far its middle stays from the skin: less than it
 * is thick, so that it presses into the fur. It starts and ends in front.
 */
function drape(
  { solid, neck }: Fit,
  { long, off }: { long: number; off: number },
): (t: number) => Spot {
  const count = 48;
  const pitch = long / count;
  const lay = (p: Vec): Vec => {
    const d = solid.gap(...p) - off;
    return d < 0 ? sub(p, scale(solid.normal(...p), d)) : p;
  };
  let ring = Array.from({ length: count }, (_, i): Vec => {
    const a = (i / count) * 2 * Math.PI;
    const out = add(
      scale(neck.front, Math.cos(a)),
      scale(neck.side, Math.sin(a)),
    );
    return add(add(neck.middle, [0, 2, 0]), scale(out, long / 6));
  });
  // Where it lies on the nape, found from behind.
  let held = ring[count / 2];
  for (let i = 0; i < 40; i++)
    held = add(
      held,
      scale(neck.front, 0.7 * Math.max(0, solid.gap(...held) - off)),
    );
  for (let turn = 0; turn < 420; turn++) {
    ring = ring.map(([x, y, z]) => [x, y - 0.06, z]);
    for (let k = 0; k < 6; k++) {
      ring[count / 2] = held;
      for (let i = 0; i < count; i++) {
        const j = (i + 1) % count;
        const way = sub(ring[j], ring[i]);
        const by = scale(way, (0.5 * (length(way) - pitch)) / length(way));
        ring[i] = add(ring[i], by);
        ring[j] = sub(ring[j], by);
      }
    }
    ring = ring.map(lay);
  }
  const outs = ring.map((p) => solid.normal(...p));
  return (t) => {
    const k = (((t % 1) + 1) % 1) * count;
    const i = Math.floor(k) % count;
    const j = (i + 1) % count;
    const mix = (list: Vec[]) =>
      add(scale(list[i], 1 - (k % 1)), scale(list[j], k % 1));
    return { at: mix(ring), out: unit(mix(outs)) };
  };
}

/** A round flower on a string. */
interface Bloom {
  at: Vec;
  axes: Axes;
  size: number;
  turn: number;
}

/**
 * Finds the petal at a place on one of some round flowers: how far up it that
 * is, and how far to its side. `rings` is how many there would be round a whole
 * ball, and `first` how many petals the inmost has.
 */
function petals<T extends Bloom>(blooms: T[], rings: number, first: number) {
  return (p: Vec) => {
    let bloom = blooms[0];
    let off = 1e9;
    for (const b of blooms) {
      const d = length(sub(p, b.at)) - b.size;
      if (d < off) [bloom, off] = [b, d];
    }
    const d = unit(sub(p, bloom.at));
    const [x, y, z] = bloom.axes.map((a) => dot(d, a));
    // One behind the other, and more of them toward the edge.
    const q = (Math.acos(Math.min(1, Math.max(-1, z))) / Math.PI) * rings;
    const turn = Math.atan2(y, x) / (2 * Math.PI) + bloom.turn;
    let ring = Math.floor(q);
    let far = q - ring;
    const edgeOf = (k: number) => {
      const many = first + 3 * Math.min(4, k);
      const wild = noise3(Math.floor(turn * many + k * 0.5), k, bloom.turn, 83);
      const across =
        Math.abs(((((turn * many + k * 0.5) % 1) + 1) % 1) - 0.5) * 2;
      return { top: 1 - 0.5 * across ** 2 - 0.22 * wild, across };
    };
    let { top, across } = edgeOf(ring);
    if (far > top) {
      // Between the tips one sees the ring behind, near its foot.
      ring += 1;
      far = Math.max(0, far - 1 + 0.32);
      ({ top, across } = edgeOf(ring));
    }
    return { bloom, rise: Math.min(1, far / top), across };
  };
}

/** Marigolds on a string, orange and yellow, each a ruff of petals. */
function garland(way: (t: number) => Spot, count: number): Thing {
  const blooms = Array.from({ length: count }, (_, i) => {
    const { at, out: off } = way((i + 0.3 * noise3(i * 5.3, 1, 0, 82)) / count);
    const along = unit(sub(way((i + 0.6) / count).at, at));
    // It lies on its back in the fur, and turns a little to us.
    const out = unit(
      add(sub(off, scale(along, dot(off, along))), [0, 0.1, 0.35]),
    );
    const side = unit(cross(out, along));
    return {
      at,
      axes: [side, cross(out, side), out] as Axes,
      size: 1.42 + 0.3 * noise3(i * 3.1, 0, 0, 81),
      isPale: i % 3 === 1,
      turn: i * 1.7,
    };
  });
  const petal = petals(blooms, 9.5, 5);
  return {
    shapes: blooms.map(({ at, size, axes }) =>
      egg("bloom", at, [size, size, size * 0.7], NONE, { melt: 0.2, axes }),
    ),
    paint: (p): Paint => {
      const { bloom, rise, across } = petal(p);
      const [deep, light] = bloom.isPale
        ? ["#d07a05", "#ffcf3f"]
        : ["#b23c04", "#ff9422"];
      return {
        color: blend(deep, light, 0.05 + 0.95 * rise ** 1.3 - 0.18 * across),
        gloss: 0.04,
      };
    },
    bump: (p) => 0.26 * petal(p).rise,
  };
}

/** Straight down from a place, then in or out until it lies on the skin. */
function below(
  { solid }: Fit,
  [x, y, z]: Vec,
  down: number,
  off: number,
  isLoose = false,
): Spot {
  let at: Vec = [x, y - down, z];
  for (let i = 0; i < 20; i++) {
    const by = off - solid.gap(...at);
    // What hangs loose is pushed out by the chest, but never drawn in.
    if (isLoose && by < 0) break;
    const [a, , c] = solid.normal(...at);
    at = add(at, scale(unit([a, 0, c]), by));
  }
  return { at, out: solid.normal(...at) };
}

/** Right, up and forward of something flat that rests on the chest. */
function flatOn({ out }: Spot): Axes {
  const forward = unit(add(out, [0, 0, 0.6]));
  const up = unit(sub([0, 1, 0], scale(forward, forward[1])));
  return [cross(up, forward), up, forward];
}

/** Into the measure of something that was put on the chest. */
const within = (p: Vec, at: Vec, axes: Axes): Vec => {
  const d = sub(p, at);
  return [dot(d, axes[0]), dot(d, axes[1]), dot(d, axes[2])];
};

/**
 * A twisted cord. It sinks into the fur, more at some places, and there the
 * hair closes over it.
 */
function cordOf(way: (t: number) => Spot, thick: number, seed: number) {
  const line = Array.from({ length: 73 }, (_, i): Spot => {
    const { at, out } = way(i / 72);
    const a = (i / 72) * 2 * Math.PI;
    const wild = noise3(Math.cos(a) * 3.2, Math.sin(a) * 3.2, seed, 84);
    // In front, where something hangs from it, it is drawn out of the fur.
    const deep = thick * (2 * wild - 0.8) * smooth(0.1, 0.5, 1 - Math.cos(a));
    return { at: sub(at, scale(out, Math.max(0, deep))), out };
  });
  return {
    shapes: chain(
      "cord",
      line.map(({ at: [x, y, z] }) => [x, y, z, thick]),
      NONE,
      { melt: 0.05 },
    ),
    /** Counts the strands as they wind round it. */
    twist: (p: Vec, strands: number, pitch: number) => {
      let [best, by] = [1e9, 0];
      let far = 0;
      for (let i = 1; i < line.length; i++) {
        const from = line[i - 1];
        const way = sub(line[i].at, from.at);
        const long = length(way) || 1e-9;
        const d = sub(p, from.at);
        const t = Math.min(1, Math.max(0, dot(d, way) / long ** 2));
        const e = sub(d, scale(way, t));
        const away = length(e);
        if (away < best) {
          const side = scale(cross(way, from.out), 1 / long);
          const turn = Math.atan2(dot(e, side), dot(e, from.out));
          [best, by] = [
            away,
            ((far + t * long) / pitch + turn / (2 * Math.PI)) * strands,
          ];
        }
        far += long;
      }
      return by;
    },
  };
}

/** The roundness of each strand. */
const strand = (by: number) => Math.abs(Math.sin(by * Math.PI));

/** A red cord with a small brass bell. */
function bellCollar(fit: Fit): Thing {
  const way = drape(fit, { long: 29, off: 0.42 });
  const { shapes, twist } = cordOf(way, 0.38, 1);
  const knot = below(fit, way(0).at, 0.12, 0.3);
  const rest = below(fit, knot.at, 1.75, 0.62);
  const axes = flatOn(rest);
  const [side, up, out] = axes;
  const ring = add(rest.at, scale(up, 1.2));
  return {
    shapes: [
      ...shapes,
      egg("knot", knot.at, [0.5, 0.42, 0.4], NONE, { melt: 0.1, axes }),
      // The ring turns its face to us, so that one sees what holds the bell.
      lathe(
        "brass",
        [
          [0.3, -0.01],
          [0.3, 0.01],
        ],
        0.17,
        { middle: ring, axes: [side, out, scale(up, -1)], melt: 0.03 },
      ),
      egg("bell", rest.at, [1, 0.97, 1], NONE, { melt: 0.05, axes }),
    ],
    paint: (p, tag) => {
      if (tag === "cord" || tag === "knot") {
        const deep = tag === "cord" ? strand(twist(p, 3, 1.5)) : 0.8;
        return { color: blend("#8e0f1c", "#d3212f", deep), gloss: 0.25 };
      }
      if (tag === "brass") return { color: "#d9a53a", gloss: 0.7 };
      const [x, y, z] = within(p, rest.at, axes);
      // A slit below, with a round hole at each end, and a seam round it.
      const isOpen =
        (Math.abs(y + 0.36) < 0.075 && Math.abs(x) < 0.55) ||
        Math.hypot(Math.abs(x) - 0.55, y + 0.36) < 0.14;
      const isSeam = Math.abs(y - 0.02) < 0.07;
      if (isOpen) return { color: "#2a1905" };
      if (isSeam) return { color: "#8f6013", gloss: 0.5 };
      // Polished, so it shows the sky above and the dark fur below.
      const sky = smooth(-0.35, 0.75, y - 0.25 * x);
      const glint = smooth(0.3, 0.12, Math.hypot(x + 0.36, y - 0.42));
      return {
        color: blend(blend("#b97a12", "#ffd65c", sky), "#fff3c4", glint),
        gloss: 0.8,
        bright: 0.14 * sky + (z > 0 ? 0.5 * glint : 0),
      };
    },
    bump: (p, tag) => (tag === "cord" ? 0.07 * strand(twist(p, 3, 1.5)) : 0),
  };
}

/** A cord twisted from five colours. */
const FIVE = ["#2f8f5b", "#d9343d", "#f2efe4", "#2c4f9e", "#efb935"];

/** A little stuffed bag with herbs in it, on a cord of five colours. */
function sachet(fit: Fit): Thing {
  const way = drape(fit, { long: 33, off: 0.34 });
  const { shapes, twist } = cordOf(way, 0.36, 2);
  const knot = below(fit, way(0).at, 0.1, 0.35);
  const bag = below(fit, knot.at, 2.3, 0.3);
  const axes = flatOn(bag);
  const [side, up] = axes;
  /** Its two halves lean together, as those of a heart do. */
  const lobes = [-1, 1].map((s) => {
    const a = s * 0.52;
    const long = add(scale(side, Math.sin(a)), scale(up, Math.cos(a)));
    return { s, a, long, across: cross(long, axes[2]) };
  });
  const tip = add(bag.at, scale(up, -2));
  const ends = [-0.4, -0.2, 0, 0.2, 0.4].map((x) => {
    const from = add(tip, [x * 0.35, -0.35, 0]);
    const to = below(fit, add(from, [x, 0, 0]), 2, 0.16, true).at;
    return bone("silk", from, to, 0.13, 0.17, NONE, { melt: 0.03 });
  });
  /** How far inside its outline a place is, seen from the front. */
  const inside = (x: number, y: number) =>
    Math.max(
      ...lobes.map(({ s, a }) => {
        const [u, v] = [x - s * 0.72, y + 0.2];
        const k = Math.hypot(
          (u * Math.cos(a) - v * Math.sin(a)) / 1.32,
          (u * Math.sin(a) + v * Math.cos(a)) / 2.02,
        );
        return (1 - k) * 1.32;
      }),
    );
  return {
    shapes: [
      ...shapes,
      ...lobes.map(({ s, long, across }) =>
        egg(
          "bag",
          add(bag.at, add(scale(side, s * 0.72), scale(up, -0.2))),
          [1.32, 2.02, 0.95],
          NONE,
          { melt: 0.35, axes: [across, long, axes[2]] },
        ),
      ),
      egg("knot", knot.at, [0.46, 0.42, 0.4], NONE, { melt: 0.1, axes }),
      bone("knot", knot.at, add(bag.at, scale(up, 1.2)), 0.16, 0.2, NONE, {
        melt: 0.1,
      }),
      egg("knot", tip, [0.34, 0.34, 0.34], NONE, { melt: 0.1 }),
      ...ends,
    ],
    paint: (p, tag) => {
      if (tag === "cord") {
        const by = twist(p, 5, 2.4);
        return { color: FIVE[((Math.floor(by) % 5) + 5) % 5], gloss: 0.2 };
      }
      if (tag === "knot" || tag === "silk")
        return { color: "#efb935", gloss: 0.3 };
      const [x, y] = within(p, bag.at, axes);
      // A flower stitched in gold, and a gold seam round the edge.
      const r = Math.hypot(x, y - 0.05);
      const petal = 0.72 + 0.24 * Math.cos(5 * Math.atan2(x, y - 0.05));
      const isGold = Math.abs(r - petal) < 0.11 || r < 0.2;
      const isSeam = inside(x, y) < 0.17;
      return {
        color: isGold || isSeam ? "#f0c65a" : "#c42a45",
        gloss: isGold || isSeam ? 0.45 : 0.3,
      };
    },
    bump: (p, tag) => {
      if (tag === "cord") return 0.07 * strand(twist(p, 5, 2.4));
      if (tag !== "bag") return 0;
      // The silk is drawn together at the seam.
      const [x, y] = within(p, bag.at, axes);
      const edge = inside(x, y);
      if (edge < 0.17) return 0.05;
      const fold = Math.sin(Math.atan2(x, y) * 23 + 2 * noise3(x, y, 1, 85));
      return 0.05 * fold * smooth(0.95, 0.25, edge);
    },
  };
}

/** Jasmine buds threaded close together, with roses and a tassel in front. */
function jasmine(fit: Fit): Thing {
  const long = 37;
  const way = drape(fit, { long, off: 0.2 });
  const count = 8 * Math.round(long / 0.68 / 8);
  const thread: Vec[] = [];
  const roses: Bloom[] = [];
  const buds = Array.from({ length: count }, (_, i) => {
    const { at, out: off } = way(i / count);
    const next = way((i + 0.5) / count).at;
    const along = unit(sub(next, at));
    const up = unit(cross(off, along));
    const out = cross(along, up);
    thread.push(at);
    if (i % 8 === 4) {
      const axes: Axes = [along, up, out];
      roses.push({ at, axes, size: 1.12, turn: i * 1.3 });
      return [];
    }
    return Array.from({ length: 6 }, (_, k) => {
      // None below, where it lies in the fur.
      const a = ((k + (i % 2) / 2) / 5.5 - 0.5) * 1.5 * Math.PI;
      const ray = add(scale(out, Math.cos(a)), scale(up, Math.sin(a)));
      const tip = unit(add(ray, scale(along, 0.75)));
      const side = unit(cross(tip, along));
      return egg("bud", add(at, scale(ray, 0.58)), [0.56, 0.26, 0.26], NONE, {
        melt: 0.03,
        axes: [tip, side, cross(tip, side)],
      });
    });
  }).flat();
  const front = below(fit, way(0).at, 0.75, 0.5);
  roses.push({ at: front.at, axes: flatOn(front), size: 1.35, turn: 0.2 });
  // Three strings of buds fall from it, and the chest holds them out.
  const tails = [-1, 0, 1].flatMap((s) => {
    let { at } = below(fit, add(front.at, [s * 0.6, 0, 0]), 0.95, 0.3, true);
    const string = Array.from({ length: s === 0 ? 7 : 5 }, () => {
      at = below(fit, add(at, [s * 0.09, 0, 0]), 0.52, 0.22, true).at;
      return egg("bud", at, [0.26, 0.38, 0.26], NONE, { melt: 0.03 });
    });
    const end = below(fit, at, 0.8, 0.34, true);
    roses.push({ at: end.at, axes: flatOn(end), size: 0.66, turn: s * 1.7 });
    return string;
  });
  const petal = petals(roses, 5.5, 3);
  return {
    shapes: [
      ...buds,
      ...tails,
      ...roses.map(({ at, size, axes }) =>
        egg("rose", at, [size, size, size * 0.8], NONE, { melt: 0.06, axes }),
      ),
    ],
    paint: (p, tag) => {
      if (tag === "rose") {
        const { rise, across } = petal(p);
        const light = 0.1 + 0.9 * rise ** 1.4 - 0.2 * across;
        return { color: blend("#7d0c2c", "#ee5583", light), gloss: 0.08 };
      }
      // A bud is a little green where it sits on the thread.
      const deep = Math.min(...thread.map((q) => length(sub(p, q))));
      const n = noise3(p[0] * 2.2, p[1] * 2.2, p[2] * 2.2, 99);
      return {
        color: blend("#c9d3a0", "#fffdf4", smooth(0.45, 0.85, deep) + 0.1 * n),
        gloss: 0.12,
      };
    },
    bump: (p, tag) => (tag === "rose" ? 0.2 * petal(p).rise : 0),
  };
}

/** Where its paw is in the bowl of powder, and on the pot of butter. */

const PINK = "#e22772";
/** Handfuls of powder that hit it: where, how wide, and which. */
const POWDER: [r: number, u: number, f: number, size: number, color: string][] =
  [
    [-2.4, 46, 7, 6.6, PINK],
    [-7.4, 37.5, 6, 5.2, PINK],
    [1.4, 24.5, 8.5, 7.8, "#ffc92e"],
    [-7.4, 24, 0, 7.8, "#1597ae"],
    [-8.6, 9.5, -3, 7, PINK],
    [-9.5, 2.5, 8, 5, "#ffc92e"],
  ];

/**
 * Powder in the hair: thick where a handful hit, then thinner, and at last
 * single grains. One paw has been in the bowl.
 */
function powder(p: Vec, { tag }: Patch, fit: Fit) {
  const [x, y, z] = fit.face.local(p);
  // It shut its eyes in time, and has licked its nose clean.
  const u = Math.abs(x);
  const eye = Math.hypot((u - 2.5) / 2, y / 1.6);
  const mouth = Math.hypot(u / 2.9, (y + 1.7) / 1.9);
  const clear = z > 2 ? smooth(0.85, 1.35, Math.min(eye, mouth)) : 1;
  const drift = noise3(p[0] * 0.42, p[1] * 0.42, p[2] * 0.42, 91) - 0.5;
  const wisp = noise3(p[0] * 1.5, p[1] * 0.9, p[2] * 1.5, 92) - 0.5;
  const grain = noise3(p[0] * 5, p[1] * 5, p[2] * 5, 93);
  const paw = length(sub(p, fit.paw));
  // Its hind toes are close to the bowl, but stay clean.
  const isDipped =
    tag === "paw" ? paw < 4 || (paw < 6.4 && p[1] > 3.4) : tag === "leg";
  const best = {
    color: PINK,
    by: isDipped ? 1.7 * smooth(11, 2.4, paw + drift * 3 + wisp * 3.5) : 0,
  };
  for (const [r, up, f, size, color] of POWDER) {
    const far = length(sub(p, fit.at(r, up, f))) / size;
    const near = smooth(1.3, 0, far + drift * 0.6 + wisp * 0.45);
    const thin = smooth(1.75, 0.7, far + drift * 0.5);
    const by =
      clear * (0.9 * near ** 1.3 + (grain > 1 - 0.36 * thin ? 0.5 : 0));
    if (by > best.by) Object.assign(best, { color, by });
  }
  if (best.by < 0.02) return null;
  return { ...best, color: blend(best.color, "#ffffff", 0.3 * (0.6 - grain)) };
}

/**
 * The powder that got down to the skin of the paw, between the short hairs: a
 * thin coat that breaks up into grains on its way up the leg.
 */
function dusted({ solid, paw }: Fit): Thing {
  // It is thickest at the toes, which are the deepest in the bowl.
  const middle = paw;
  return {
    shapes: [
      {
        ...NONE,
        tag: "powder",
        middle,
        reach: 8,
        melt: 0.01,
        gap: (x, y, z) => {
          const far = length(sub([x, y, z], middle));
          const wild = noise3(x * 2, y * 2, z * 2, 97) - 0.5;
          const grain = noise3(x * 6, y * 6, z * 6, 98);
          return (
            solid.gap(x, y, z) -
            0.06 +
            0.12 * smooth(0.72, 0.9, grain) +
            0.3 * smooth(4.6, 8, far + 2.2 * wild + 2 * (grain - 0.5)) +
            // Its hind toes are close, but stay clean.
            0.6 * smooth(3.4, 2.6, y) * smooth(3.6, 4.4, far) +
            0.6 * Math.max(0, far - 7)
          );
        },
      },
    ],
    paint: ([x, y, z]) => ({
      color: blend(PINK, "#ffffff", 0.34 * noise3(x * 3, y * 3, z * 3, 100)),
      gloss: 0,
    }),
  };
}

/** Butter on the tip of its nose and on its paw, which give it away. */
function licks({ face, solid, paw }: Fit): Thing {
  /** Something soft that is found by going from a place toward the cat. */
  const dab = (
    from: Vec,
    toward: Vec,
    [wide, tall, thick]: Vec,
    lean: Vec,
  ): Shape => {
    let spot = from;
    for (let i = 0; i < 40; i++)
      spot = add(spot, scale(toward, 0.8 * solid.gap(...spot)));
    const out = solid.normal(...spot);
    const up = unit(sub(lean, scale(out, dot(lean, out))));
    return egg("cream", spot, [wide, tall, thick], NONE, {
      melt: 0.35,
      axes: [cross(up, out), up, out],
    });
  };
  const [right, up, forward] = face.axes;
  const onNose = (x: number, y: number, r: Vec, turn: number) =>
    dab(
      face.at([x, y, 9]),
      scale(forward, -1),
      r,
      add(scale(up, Math.cos(turn)), scale(right, Math.sin(turn))),
    );
  const onPaw = (x: number, y: number, r: Vec, turn: number) =>
    dab(add(paw, [x, y + 3, 5]), unit([0, -0.5, -0.85]), r, [
      Math.sin(turn),
      Math.cos(turn),
      0,
    ]);
  return {
    shapes: [
      // It dipped its nose in the pot: a dab on the tip, drawn out upward.
      onNose(0.06, -1.75, [0.85, 0.5, 0.34], 0),
      onNose(0.22, -1.3, [0.6, 0.56, 0.32], 0.5),
      onNose(0.44, -0.8, [0.27, 0.42, 0.18], 0.7),
      onPaw(0.5, 0.2, [1.5, 1, 0.55], 0.4),
      onPaw(-0.5, 0.6, [1.1, 0.8, 0.45], -0.5),
      onPaw(1.4, -0.5, [0.62, 1, 0.42], 0.2),
      onPaw(0.2, -0.7, [0.3, 0.62, 0.24], 0),
    ],
    paint: () => ({ color: "#ffeab2", gloss: 0.85 }),
    bump: (p) => 0.05 * noise3(p[0] * 2.4, p[1] * 2.4, p[2] * 2.4, 95),
  };
}

/** The hair of its toes is wet with butter. */
function sticky(p: Vec, { tag }: Patch, { paw }: Fit) {
  const far = length(sub(p, paw));
  if (tag !== "paw" || far > 4) return null;
  const wild = noise3(p[0] * 1.3, p[1] * 1.3, p[2] * 1.3, 96) - 0.5;
  return { color: "#ffd491", by: 0.8 * smooth(4, 1.8, far + 2.4 * wild) };
}

/** Goes in from outside, seen from the head, until it lies on the fur. */
function onFur(
  { face, solid }: Fit,
  from: Vec,
  to: Vec,
  off: number,
): { at: Vec; out: Vec } {
  const [far, near] = [face.at(from), face.at(to)];
  const way = unit(sub(near, far));
  const long = length(sub(near, far));
  let t = 0;
  for (let i = 0; i < 80 && t < long; i++) {
    const gap = solid.gap(...add(far, scale(way, t))) - off;
    if (gap < 0.02) break;
    t += gap * 0.7;
  }
  const at = add(far, scale(way, t));
  return { at, out: solid.normal(...at) };
}

/** It lies round the ears: over the brow, below them and behind them. */
const crown = (fit: Fit): Thing =>
  flowerCrown((t) => {
    const a = t * 2 * Math.PI;
    const [side, ahead] = [Math.sin(a), Math.cos(a)];
    const y = 2.5 + (ahead > 0 ? 1.55 : 2.5) * ahead ** 2;
    return onFur(fit, [13 * side, y, 13 * ahead - 0.8], [0, y, -0.8], 0.1);
  }, fit.face.size);

/** The thin rubber thread that keeps a paper hat on, under the chin. */
function elastic(fit: Fit): Thing {
  const { size } = fit.face;
  // Down each side from the rim and on under the chin.
  const side = (way: number) =>
    Array.from({ length: 15 }, (_, i): [number, number, number, number] => {
      const t = i / 14;
      const a = way * (2.62 - 1.92 * t);
      const z = 1.5 + 1.5 * smooth(0.45, 1, t);
      const { at } = onFur(
        fit,
        [12 * Math.sin(a), -12 * Math.cos(a), z],
        [0, 0, z],
        0.38 - 0.9 * smooth(0.86, 1, t),
      );
      return [...at, 0.062 * size];
    });
  return {
    shapes: [-1, 1].flatMap((way) =>
      curveChain("thread", side(way), NONE, { melt: 0.02, steps: 2 }),
    ),
    paint: () => ({ color: "#f3ead4", gloss: 0.2 }),
  };
}

/** Tied round a wrist, with its flower toward us and its ends on the wood. */
function bracelet({ solid, wrist }: Fit): Thing {
  const { middle, along } = wrist;
  const out = unit(add(wrist.out, [0, 0.3, 0]));
  const side = cross(along, out);
  const way = (turn: number): Spot => {
    const a = turn * 2 * Math.PI;
    const ray = add(scale(out, Math.cos(a)), scale(side, Math.sin(a)));
    // From the bone out to the skin, but not into the other paw.
    let far = 0.6;
    while (far < 2.2 && solid.gap(...add(middle, scale(ray, far))) < -0.03)
      far += 0.04;
    return { at: add(middle, scale(ray, far)), out: ray };
  };
  const [x, , z] = middle;
  return rakhi(way, along, [
    [
      [x + 0.1, 0.14, z + 0.9],
      [x + 0.8, 0.12, z + 2.4],
      [x + 1.9, 0.12, z + 2.6],
      [x + 2.7, 0.16, z + 4],
    ],
    [
      [x - 0.1, 0.14, z + 0.9],
      [x - 0.2, 0.12, z + 3.2],
      [x - 1.2, 0.12, z + 5.2],
      [x - 1.3, 0.12, z + 7.4],
      [x - 2, 0.16, z + 8.6],
    ],
  ]);
}

/** One worn thing for each festival, and a way to hold itself that fits it. */
export const DRESSES = {
  // Caught with a paw on the bauble, it looks up at us.
  christmas: {
    things: (fit) => [
      onHead(fit, woolHat(), {
        at: [0.4, 4.5, 0.4],
        tilt: 9,
        nod: 8,
        size: 0.98,
        rim: 2.62,
      }),
    ],
  },
  // It has slipped down to the side that the head lies on.
  christmasNap: {
    things: (fit) => [
      onHead(fit, woolHat(FALLEN), {
        at: [-0.9, 4.4, 0.6],
        tilt: -10,
        nod: 8,
        size: 0.96,
        rim: 2.62,
      }),
    ],
  },
  party: {
    things: (fit) => [
      onHead(fit, partyHat(), {
        at: [0.2, 4.5, 0.5],
        tilt: 7,
        nod: 6,
        size: 1.05,
        rim: 2.5,
      }),
      elastic(fit),
    ],
  },
  // It looks up at the lanterns in the sky.
  lamps: {
    things: (fit) => [garland(drape(fit, { long: 38, off: 0.1 }), 18)],
  },
  // Caught with a paw in the bowl.
  colors: {
    things: (fit) => [dusted(fit)],
    dye: powder,
  },
  lanterns: {
    things: (fit) => [bellCollar(fit)],
  },
  pot: {
    things: (fit) => [licks(fit)],
    dye: sticky,
  },
  witch: {
    things: (fit) => [
      onHead(fit, witchHat(), {
        at: [0, 4.05, 0.6],
        tilt: -3,
        nod: 6,
        size: 1.3,
        rim: 2.4,
        deep: -0.35,
      }),
    ],
  },
  sachet: {
    things: (fit) => [sachet(fit)],
  },
  jasmine: {
    things: (fit) => [jasmine(fit)],
  },
  pomelo: {
    things: (fit) => [
      onHead(fit, pomeloHat(), {
        at: [0, 4.4, 0.4],
        tilt: -4,
        nod: 8,
        size: 0.84,
        rim: 3.9,
        deep: -0.6,
      }),
    ],
  },
  flowers: {
    things: (fit) => [crown(fit)],
  },
  thread: {
    things: (fit) => [bracelet(fit)],
  },
} satisfies Record<string, Dress>;
