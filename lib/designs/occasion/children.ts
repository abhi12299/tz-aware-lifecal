import { hash } from "../land/canvas";
import { LENS, type NearPlace, type Outline } from "../land/near";
import {
  facesOf,
  onPost,
  onSide,
  onTop,
  type Parapet,
  parapet,
  type Spot,
} from "../land/parapet";
import { mix, n } from "../svg";
import type { Evening } from "./lights";
import { castOf, lightOn, paint } from "./paint";
import { isFree, type Point, type Taken } from "./room";
import type { Festive, Scene } from "./scene";
import { figuresOf } from "./streamers";

/**
 * Children's Day in Korea, Taiwan and elsewhere: large pinwheels in painted pots
 * on the wall of our terrace, balloons on its post, and chalk drawings below.
 */

/** Sizes in metres. */
const METRES = {
  pot: { tall: 0.085, wide: 0.115 },
  stick: 0.01,
  /** Small ones, 24 cm high with the neck. */
  balloon: 0.18,
  plane: 0.26,
};

interface Pinwheel {
  /** How far off it stands, and half its width. */
  away: number;
  half: number;
  /** The front of its paper, and the back that is folded over. */
  papers: [front: string, back: string][];
  pot: [clay: string, dots: string];
}

/** Paper and paint that have been in the sun: no pure colour, and no white. */
const RED = "#c8463c";
const YELLOW = "#e3b44a";
const BLUE = "#3f76b0";
const GREEN = "#3f9166";
const PINK = "#d47396";
const VIOLET = "#79589f";
const ORANGE = "#d9833f";
const TEAL = "#3a9293";
const CREAM = "#ece2cb";

const PINWHEELS: Pinwheel[] = [
  {
    ...{ away: 2.36, half: 0.13 },
    papers: [
      [RED, YELLOW],
      [YELLOW, ORANGE],
      [BLUE, "#9dbfd8"],
      [GREEN, "#a9c795"],
    ],
    pot: ["#4a78a6", CREAM],
  },
  {
    ...{ away: 2.98, half: 0.125 },
    papers: [
      [PINK, "#ebc6cc"],
      [VIOLET, "#bfa8d2"],
    ],
    pot: ["#d3a349", "#b0483c"],
  },
  {
    ...{ away: 3.7, half: 0.12 },
    papers: [
      [ORANGE, "#ead09a"],
      [TEAL, "#a9d0c6"],
    ],
    pot: ["#b8564a", CREAM],
  },
];

const BALLOONS: { at: [number, number]; color: string }[] = [
  { at: [-0.13, 0.29], color: RED },
  { at: [0.05, 0.33], color: YELLOW },
  { at: [-0.05, 0.45], color: BLUE },
];

/** The wall of our terrace on the side where all of this has room. */
const playWall: NearPlace<Parapet> = {
  ...parapet,
  heights: [
    {
      outline({ horizon, k }): Outline {
        const [balloons, low, high, wall] = [92, 52, 80, -50].map(
          (up) => horizon - up * k,
        );
        return [
          [650, balloons],
          [722, balloons],
          [722.1, low],
          [820, low],
          [820.1, high],
          [925, high],
          [925.1, wall],
          [1000, wall],
        ];
      },
      draw: parapet.draw,
    },
  ],
};

export const children: Festive = {
  place: () => playWall,
  draw(scene) {
    const { evening, isDry, isFalling, isFlying, onNear } = scene;
    return [
      { defs: shadeOf(evening) },
      onNear(playWall, (own, wall) =>
        drawWall(own, wall, { isDry, isFalling }),
      ),
      ...(isFlying ? [{ sky: drawPlane(scene) }] : []),
    ];
  },
};

type Tone = (color: string, lit?: number) => string;

/** A colour in the light of the hour, and after dark in that of our door. */
function toneOf(evening: Evening, y: number): Tone {
  return (color, lit = lightOn(evening, 0)) =>
    mix(
      paint(evening, color, y, { lit }),
      mix(color, "#8a5228", 0.24),
      0.84 * evening.strength,
    );
}

/** How much light a side has that looks that way: across, and down. */
function sideLight(evening: Evening, right: number, down: number): number {
  const { lamp } = evening.spots;
  const toward = right * lamp.right - down * Math.max(0.35, lamp.up);
  return Math.max(0.06, lightOn(evening, 0) * (0.9 + 0.5 * toward));
}

/** From the side in the light to the one in the shade, within any shape. */
const shadeOf = ({ uid, spots: { lamp }, strength }: Evening) => {
  const [a, b] = lamp.right < 0 ? [0, 1] : [1, 0];
  const dark = n(0.36 * (1 - 0.25 * strength));
  return (
    `<linearGradient id="${uid}side" x1="${a}" y1="0" x2="${b}" y2=".25"><stop offset=".2" stop-color="#231a30" stop-opacity="0"/><stop offset="1" stop-color="#231a30" stop-opacity="${dark}"/></linearGradient>` +
    `<radialGradient id="${uid}round" cx="${a ? ".68" : ".32"}" cy=".28" r=".92"><stop offset=".1" stop-color="#fff2dc" stop-opacity=".2"/><stop offset=".4" stop-color="#231a30" stop-opacity="0"/><stop offset="1" stop-color="#231a30" stop-opacity="${n(0.52 * (1 - 0.2 * strength))}"/></radialGradient>`
  );
};

const place = ({ x, y }: Point) => `${n(x)} ${n(y)}`;
const outline = (corners: [x: number, y: number][]) =>
  `M${corners.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;

function drawWall(
  evening: Evening,
  wall: Parapet,
  { isDry, isFalling }: Pick<Scene, "isDry" | "isFalling">,
): string {
  const { strength } = evening;
  const wheels = placeWheels(evening, wall);
  return (
    (strength > 0 ? doorlight(evening, wall) : "") +
    // Rain washes chalk away, and nobody leaves balloons out in it.
    (isFalling ? "" : drawChalk(evening, wall)) +
    (isDry ? drawBalloons(evening, wall, wheels) : "") +
    [...wheels]
      .reverse()
      .map((one, i) => drawPinwheel(evening, one, i))
      .join("")
  );
}

/** Warm light from the open door behind us, on all sides that we see. */
function doorlight(evening: Evening, wall: Parapet): string {
  const { uid, strength } = evening;
  const { top, slab, side, post, cap } = facesOf(wall);
  const face = (corners: [number, number][], share: number) =>
    `<path d="${outline(corners)}" fill="url(#${uid}door)" fill-opacity="${n(share * strength)}"/>`;
  const { y } = onTop(wall, wall.far);
  const { low, words } = wall;
  const [farEnd, nearEnd] = [side[0], side[1]];
  const down: typeof side = [
    farEnd,
    nearEnd,
    [nearEnd[0], low],
    [farEnd[0], low],
  ];
  // Beside long words the light ends above them, like the wall itself.
  const isBeside = words && words.right + 40 > wall.from;
  const end = isBeside ? Math.min(low, words.top - 4) : low;
  return (
    `<linearGradient id="${uid}door" gradientUnits="userSpaceOnUse" x1="0" y1="${n(y)}" x2="0" y2="${n(end)}"><stop offset="0" stop-color="#ffc788"/><stop offset=".45" stop-color="#f3a864" stop-opacity=".72"/><stop offset="1" stop-color="#e08a4a" stop-opacity="0"/></linearGradient>` +
    face(post, 0.42) +
    face(cap, 0.7) +
    face(down, 0.4) +
    face(slab, 0.52) +
    face(top, 0.78)
  );
}

interface Placed extends Pinwheel {
  at: Spot;
  hub: Point;
  /** Half its width in units. None if there is only room for its pot. */
  r: number;
}

/** Each stands where no planet, no name and neither Sun nor Moon is behind it. */
function placeWheels({ taken, strength }: Evening, wall: Parapet): Placed[] {
  const placed: Placed[] = [];
  const big: Taken = { ...taken, stars: [], lines: [] };
  // By day the only lines are the dotted ways of the Sun and the Moon.
  const skies = strength > 0 ? [figuresOf(taken), big] : [big];
  for (const one of PINWHEELS) {
    const sized = (size: number, shifts: number[]) =>
      shifts.map((shift): Placed => {
        const at = onTop(wall, Math.max(2.2, one.away + shift));
        const r = one.half * size * at.metre;
        const high = METRES.pot.tall * at.metre + 1.38 * r;
        return { ...one, at, r, hub: { x: at.x, y: at.y - high } };
      });
    const isApart = ({ at, r }: Placed) =>
      placed.every((other) => Math.abs(at.x - other.at.x) > r + other.r - 9);
    // A large one before a dotted line is better than a small one beside it.
    const best = [1, 0.8, 0.62]
      .flatMap((size) => [
        ...skies.map((sky) => ({ sky, size, shifts: [0, 0.1, -0.1] })),
        { sky: big, size, shifts: [0.26, -0.26, 0.4] },
      ])
      .map(({ sky, size, shifts }) =>
        sized(size, shifts).find(
          (p) => isApart(p) && isFree(sky, p.hub, p.r, p.r),
        ),
      )
      .find((found) => found);
    placed.push(best ?? { ...sized(1, [0])[0], r: 0 });
  }
  return placed;
}

/** One pinwheel on its stick in a painted pot. */
function drawPinwheel(
  evening: Evening,
  { at, hub, r, papers, pot }: Placed,
  i: number,
): string {
  const { strength, seed, hour } = evening;
  const { x, y, metre } = at;
  const tone = toneOf(evening, hub.y);
  // They turn in the wind, so each hour finds them in another place. The stick
  // is always seen between two blades.
  const turn = 5 + 34 * hash(Math.floor(hour), i + 3, seed + 821);
  const blade = (d: string, color: string, quarter: number) =>
    `<path d="${d}" transform="rotate(${90 * quarter})" fill="${color}"/>`;
  const p = (...values: number[]) => values.map((v) => n(v * r)).join(" ");
  // A square of paper, cut from its corners. Every second tip is at the hub.
  const back = `M0 0L${p(0, -0.98)}Q${p(0.46, -1.06)} ${p(0.74, -0.68)}Q${p(0.5, -0.24)} 0 0Z`;
  const fold = `M0 0C${p(0.02, -0.4)} ${p(0.26, -0.72)} ${p(0.74, -0.68)}Q${p(0.5, -0.24)} 0 0Z`;
  const crease = `M0 0L${p(0, -0.98)}Q${p(0.16, -0.6)} 0 0Z`;
  const blades = [0, 1, 2, 3]
    .map((quarter) => {
      const [front, other] = papers[quarter % papers.length];
      // Each blade is bent, so those toward the light are brighter.
      const way = ((90 * quarter + turn + 24) * Math.PI) / 180;
      const lit = sideLight(evening, Math.sin(way), -Math.cos(way));
      return (
        blade(back, tone(front, lit), quarter) +
        blade(crease, tone(mix(front, "#1a1030", 0.26), lit), quarter) +
        blade(fold, tone(other, 0.85 * lit), quarter)
      );
    })
    .join("");
  const pin = `<circle r="${n(0.095 * r)}" fill="${tone(CREAM)}"/><circle r="${n(0.045 * r)}" fill="${tone("#8f3a32")}"/>`;
  const wide = Math.max(1.6, METRES.stick * metre);
  const rim = y - METRES.pot.tall * metre;
  const stick = `<path d="M${n(x)} ${n(rim)}L${place(hub)}" stroke="${tone("#d9ccb2")}" stroke-width="${n(wide)}"/><path d="M${n(x + 0.3 * wide)} ${n(rim)}L${n(hub.x + 0.3 * wide)} ${n(hub.y)}" stroke="#3a2a30" stroke-opacity=".3" stroke-width="${n(0.4 * wide)}"/>`;
  const aside = castOf(evening) * 0.11 * metre;
  const shadow = `<ellipse cx="${n(x + aside)}" cy="${n(y - 0.004 * metre)}" rx="${n((0.062 + 0.02 * Math.abs(castOf(evening))) * metre)}" ry="${n(0.016 * metre)}" fill="#1d1a22" fill-opacity="${n(0.34 - 0.1 * strength)}"/>`;
  const potted = drawPot(evening, at, pot, i);
  if (r === 0) return shadow + potted;
  return (
    shadow +
    stick +
    potted +
    `<g transform="translate(${place(hub)})rotate(${n(turn)})">${blades}${pin}</g>`
  );
}

/** A small pot with dots that a child painted on it, and grass inside. */
function drawPot(
  evening: Evening,
  { x, y, metre }: Spot,
  [clay, dots]: Pinwheel["pot"],
  salt: number,
): string {
  const { uid } = evening;
  const tone = toneOf(evening, y);
  const { tall, wide } = METRES.pot;
  const [w, h] = [(wide / 2) * metre, tall * metre];
  const top = y - h;
  const grass = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8 - 0.5;
    const lean = 0.05 * (hash(i, salt, 31) - 0.5) + 0.05 * t;
    const long = 0.035 + 0.04 * hash(i, salt, 32);
    return `M${n(x + 1.5 * t * w)} ${n(top + 1)}q${n(0.2 * lean * metre)} ${n(-0.7 * long * metre)} ${n(lean * metre)} ${n(-long * metre)}`;
  }).join("");
  const body = `M${n(x - 0.9 * w)} ${n(top + 0.2 * h)}L${n(x - 0.68 * w)} ${n(y - 0.03 * h)}Q${n(x)} ${n(y + 0.1 * h)} ${n(x + 0.68 * w)} ${n(y - 0.03 * h)}L${n(x + 0.9 * w)} ${n(top + 0.2 * h)}Z`;
  const rim = `M${n(x - w)} ${n(top)}H${n(x + w)}V${n(top + 0.24 * h)}H${n(x - w)}Z`;
  const spotsOn = [-0.52, 0, 0.52]
    .flatMap((t, i) => [
      { x: x + t * w, y: top + (i === 1 ? 0.5 : 0.46) * h },
      ...(i < 2 ? [{ x: x + (t + 0.26) * 0.86 * w, y: top + 0.76 * h }] : []),
    ])
    .map(
      (p) =>
        `<circle cx="${n(p.x)}" cy="${n(p.y)}" r="${n(0.095 * w)}" fill="${tone(dots)}"/>`,
    )
    .join("");
  return (
    `<path d="${grass}" fill="none" stroke="${tone("#6b9150")}" stroke-width="${n(0.009 * metre)}" stroke-linecap="round"/>` +
    `<path d="${body}" fill="${tone(clay)}"/>` +
    spotsOn +
    `<path d="${rim}" fill="${tone(mix(clay, CREAM, 0.2))}"/>` +
    // The rim throws a little shade, and one side of the pot has less light.
    `<path d="M${n(x - 0.9 * w)} ${n(top + 0.24 * h)}H${n(x + 0.9 * w)}l${n(-0.03 * w)} ${n(0.1 * h)}H${n(x - 0.87 * w)}Z" fill="#231a30" fill-opacity=".2"/>` +
    `<path d="${body}${rim}" fill="url(#${uid}side)"/>`
  );
}

/** From side to side of the landmark, as in a mirror if the wall is. */
function landmarkOf({ spots: { landmark, near } }: Evening): [number, number] {
  if (!landmark) return [-1, -1];
  const { from, to } = landmark;
  return near?.isFlipped ? [1000 - to, 1000 - from] : [from, to];
}

/** Three balloons on strings that are tied around the post. */
function drawBalloons(
  evening: Evening,
  wall: Parapet,
  wheels: Placed[],
): string {
  const { uid, taken, hour, seed, spots } = evening;
  const { x, y, metre } = onPost(wall);
  const w = (METRES.balloon / 2) * metre;
  const { post } = facesOf(wall);
  // The pot before the post must not hide the knot.
  const knot = { x: post[0][0] + 0.09 * metre, y: y + 0.09 * metre };
  const wind = 0.08 + 0.14 * hash(Math.floor(hour), 5, seed + 822);
  const [from, to] = landmarkOf(evening);
  const ways = [-wind, 0, 0.1, 0.2].flatMap((lean) =>
    [1, 0.8].map((share) =>
      BALLOONS.map(({ at: [dx, up], color }) => ({
        x: x + (dx + lean * up) * metre,
        y: y - (0.29 * share + up - 0.29) * metre,
        color,
      })),
    ),
  );
  const fits = (all: (typeof ways)[number], sky: Taken) =>
    all.every(
      (p) =>
        isFree(sky, p, 1.1 * w) && (p.x + w < from - 6 || p.x - w > to + 6),
    );
  const isApart = (all: (typeof ways)[number]) =>
    all.every((p) =>
      wheels.every(
        ({ hub, r }) => Math.hypot(p.x - hub.x, p.y - hub.y) > 1.05 * w + r,
      ),
    );
  // They may hide a small star, like the wall, but no line and no disc. It is
  // best if no pinwheel is before them.
  const skies = [taken, figuresOf(taken)];
  const placed = [ways.filter(isApart), ways]
    .flatMap((some) => skies.map((sky) => some.find((all) => fits(all, sky))))
    .find((found) => found);
  if (!placed) return "";
  const tone = toneOf(evening, y - metre * 0.5);
  const strings = placed
    .map(
      (p) =>
        `M${n(p.x)} ${n(p.y + 1.4 * w)}Q${n(p.x + 0.3 * (knot.x - p.x) + 0.02 * metre)} ${n((p.y + knot.y) / 2)} ${place(knot)}`,
    )
    .join("");
  const way = spots.lamp.right > 0 ? 1 : -1;
  const balloons = [...placed].reverse().map((p) => {
    const skin = `M0 ${n(w * 1.36)}C${n(-w * 0.7)} ${n(w * 0.85)} ${n(-w)} ${n(w * 0.35)} ${n(-w)} ${n(-w * 0.1)}A${n(w)} ${n(w * 1.08)} 0 0 1 ${n(w)} ${n(-w * 0.1)}C${n(w)} ${n(w * 0.35)} ${n(w * 0.7)} ${n(w * 0.85)} 0 ${n(w * 1.36)}Z`;
    return `<g transform="translate(${place(p)})rotate(-6)"><path d="M0 ${n(1.3 * w)}l${n(0.14 * w)} ${n(0.18 * w)}h${n(-0.28 * w)}Z" fill="${tone(mix(p.color, "#1a1030", 0.25))}"/><path d="${skin}" fill="${tone(p.color)}"/><path d="${skin}" fill="url(#${uid}round)"/><ellipse cx="${n(0.36 * w * way)}" cy="${n(-0.46 * w)}" rx="${n(0.17 * w)}" ry="${n(0.28 * w)}" transform="rotate(${20 * way})" fill="#fff" fill-opacity=".26"/></g>`;
  });
  const cord = tone("#d8cdb6");
  const line = (d: string, color: string, wide: number) =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${n(wide)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  // One band around the post, and on it the bow that all strings end in.
  const bow = `M${place(knot)}l${n(-0.036 * metre)} ${n(-0.02 * metre)}v${n(0.036 * metre)}ZL${n(knot.x + 0.036 * metre)} ${n(knot.y - 0.02 * metre)}v${n(0.036 * metre)}Z`;
  const ends = `M${place(knot)}l${n(-0.022 * metre)} ${n(0.055 * metre)}M${place(knot)}l${n(0.026 * metre)} ${n(0.05 * metre)}`;
  const tie = tone(RED);
  return (
    line(
      `M${n(post[0][0])} ${n(knot.y)}H${n(post[1][0])}`,
      tie,
      0.016 * metre,
    ) +
    line(strings, cord, 0.9) +
    line(ends, tie, 0.011 * metre) +
    `<path d="${bow}" fill="${tie}"/>` +
    `<circle cx="${n(knot.x)}" cy="${n(knot.y)}" r="${n(0.012 * metre)}" fill="${tone(mix(RED, "#1a1030", 0.3))}"/>` +
    balloons.join("")
  );
}

/** How much wider than high they drew, as the wall is seen from its end. */
const STRETCH = 2.3;

/** What children drew on the side of the wall: a sun and flowers. */
function drawChalk(evening: Evening, wall: Parapet): string {
  const { words } = wall;
  const tone = toneOf(evening, evening.horizon);
  // By day the wall is pale, so the chalk is darker than it, after dark brighter.
  const chalk = (day: string, night: string) =>
    tone(mix(day, night, evening.strength), 0.45);
  /** A point beside the middle of a drawing, in metres. */
  type Pen = (right: number, down: number) => Point;
  const line = (points: Point[], isClosed = false) =>
    `M${points.map(place).join("L")}${isClosed ? "Z" : ""}`;
  const around = (pen: Pen, x: number, y: number, r: number, count: number) =>
    Array.from({ length: count }, (_, i) => {
      const a = (2 * Math.PI * (i + 0.5)) / count;
      return pen(x + r * Math.cos(a), y + r * Math.sin(a));
    });
  const sun = (pen: Pen) => {
    const [near, far] = [around(pen, 0, 0, 0.07, 9), around(pen, 0, 0, 0.1, 9)];
    const rays = near.map((p, i) => line([p, far[i]])).join("");
    return [
      [
        line(around(pen, 0, 0, 0.046, 16), true) + rays,
        chalk("#dd7413", "#f0c758"),
      ],
    ];
  };
  const flower = (color: string) => (pen: Pen) => {
    const petals = around(pen, 0, 0, 0.034, 5).map((_, i) => {
      const a = (2 * Math.PI * i) / 5 - Math.PI / 2;
      const [x, y] = [0.036 * Math.cos(a), 0.036 * Math.sin(a)];
      return line(around(pen, x, y, 0.021, 9), true);
    });
    const stem =
      line([pen(0, 0.06), pen(-0.004, 0.13)]) +
      line([pen(0, 0.115), pen(0.035, 0.085)]);
    return [
      [stem, chalk("#2c8546", "#8ec47e")],
      [petals.join(""), color],
    ];
  };
  const drawings: [number, number, (pen: Pen) => string[][]][] = [
    [3.72, 0.165, flower(chalk("#c23a74", "#eb9dbb"))],
    [2.98, 0.185, sun],
    [2.5, 0.148, flower(chalk("#2f62ae", "#dfe3ea"))],
  ];
  return drawings
    .map(([away, down, draw]) => {
      const { metre } = onSide(wall, away, 0);
      // Each is about 25 cm high. It is smaller where words begin higher up.
      const room = wall.low - 8 - onSide(wall, away, down).y;
      const size = Math.min(1, room / (0.14 * metre));
      if (size < 0.5) return "";
      const pen: Pen = (right, below) =>
        onSide(wall, away - STRETCH * size * right, down + size * below);
      if (words && pen(-0.1, 0).x < words.right + 24) return "";
      return draw(pen)
        .map(
          ([d, color]) =>
            `<path d="${d}" fill="none" stroke="${color}" stroke-width="${n(0.015 * metre)}" stroke-linecap="round" stroke-linejoin="round"/>`,
        )
        .join("");
    })
    .join("");
}

/** A paper plane that somebody has thrown from here. */
function drawPlane({ evening }: Scene): string {
  const { taken, spots, horizon, k, seed, hour } = evening;
  const { landmark } = spots;
  const size = (METRES.plane * LENS * k) / 5.5;
  const pick = (i: number, salt: number) =>
    hash(i * 5 + salt, Math.floor(hour), seed + 823);
  const spot = Array.from({ length: 60 }, (_, i) => ({
    // Not behind the balloons.
    x: (spots.near?.isFlipped ? 470 : 230) + 300 * pick(i, 1),
    y: horizon - (95 + 75 * pick(i, 2)) * k,
  })).find(
    (p) =>
      isFree(taken, p, 0.6 * size, 0.6 * size + 8) &&
      p.y + size < taken.skyline(p.x - size, p.x + size) &&
      !(landmark && p.x > landmark.from - size && p.x < landmark.to + size),
  );
  if (!spot) return "";
  const tone = toneOf(evening, spot.y);
  // It flies away from the wall it was thrown from.
  const way = spots.near?.isFlipped ? 1 : -1;
  const s = size;
  const d = (...points: [number, number][]) =>
    `M${points.map(([x, y]) => `${n(x * s)} ${n(y * s)}`).join("L")}Z`;
  // The far wing, the fold below that one holds, and the near wing.
  return `<g transform="translate(${place(spot)})scale(${way} 1)rotate(-12)"><path d="${d([0.5, 0], [-0.44, -0.27], [-0.34, 0.01])}" fill="${tone("#dcdfe2")}"/><path d="${d([0.5, 0], [-0.34, 0.01], [-0.28, 0.24])}" fill="${tone("#8d98a8", 0.2)}"/><path d="${d([0.5, 0], [-0.32, 0.03], [-0.58, 0.16])}" fill="${tone("#eceae4")}"/></g>`;
}
