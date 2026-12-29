import {
  moonPhaseAt,
  moonPosition,
  sunPosition,
} from "@/lib/astronomy/ephemeris";
import { minutesInTimezone } from "@/lib/calendar/date";
import { moonlight } from "@/lib/calendar/sky";
import { formatTemperature, weatherAt } from "@/lib/weather/forecast";
import { type Lights, placeCoat, sizeOf } from "./cat/coats";
import {
  type Festive,
  festiveAt,
  LANTERNS,
  thingsBy,
  WICK,
} from "./cat/festive";
import { hourStart, moodAt } from "./cat/hour";
import {
  paintJamb,
  paintSill,
  type RoomLight,
  shadowOf,
  toLight,
} from "./cat/room";
import { hash, type Rgb } from "./land/canvas";
import { drawSky, type Passing } from "./live";
import { ease } from "./noise";
import {
  CAPTION,
  clamp,
  mix,
  n,
  seededRandom,
  text,
  textWidth,
  WIDTH,
} from "./svg";
import type { Design, DesignContext } from "./types";
import type { Box } from "./weather";

const RAD = Math.PI / 180;
/** Where the sill begins and where it drops off, as shares of the height. */
const SILL = 0.716;
const EDGE = 0.742;
/** How far down the wall is painted dot by dot. The cat's tail ends above it. */
const WALL = 0.85;
/** How wide the wood is on each side of the glass. */
const FRAME = 38;

const plus = (...lights: Rgb[]): Rgb =>
  [0, 1, 2].map((i) => lights.reduce((sum, l) => sum + l[i], 0)) as Rgb;
const times = (light: Rgb, by: number) => light.map((v) => v * by) as Rgb;

/** Drops that have run together on the glass. Each bends the light over. */
function drops(count: number, seed: number, bottom: number, light: string) {
  const random = seededRandom(seed);
  return Array.from({ length: count }, (_, i) => {
    const x = FRAME + 14 + random() * (WIDTH - 2 * FRAME - 28);
    const y = bottom * (0.32 + 0.66 * random() ** 0.8);
    const r = 3 + 7.4 * random() ** 2.6;
    const wide = 0.86 + 0.24 * random();
    const run =
      i % 9 === 0 && y > bottom * 0.42
        ? `<path d="M${n(x)} ${n(y - r)}q${n((random() - 0.5) * 10)} ${n(-60)} ${n((random() - 0.5) * 8)} ${n(-90 - random() * 90)}" fill="none" stroke="${light}" stroke-opacity=".13" stroke-width="${n(r * 0.8)}" stroke-linecap="round"/>`
        : "";
    return `${run}<g transform="translate(${n(x)} ${n(y)}) scale(${n(wide)} 1)"><ellipse rx="${n(r)}" ry="${n(r * 1.16)}" fill="#0b1526" fill-opacity=".24"/><path d="M${n(-r * 0.74)} ${n(r * 0.4)}Q0 ${n(r * 1.4)} ${n(r * 0.74)} ${n(r * 0.4)}Q0 ${n(r * 0.82)} ${n(-r * 0.74)} ${n(r * 0.4)}Z" fill="${light}" fill-opacity="${n(0.2 + 0.035 * r)}"/><circle cx="${n(-r * 0.32)}" cy="${n(-r * 0.42)}" r="${n(r * 0.2)}" fill="#fff" fill-opacity=".85"/></g>`;
  }).join("");
}

type Boxes = {
  /** How near its middle may come to the side of the picture. */
  edge: number;
  /** Left, top, right and bottom from where it sits, top and bottom upward. */
  boxes: [left: number, top: number, right: number, bottom: number][];
};
/** The room that a cat takes, for keeping clear of the Sun and the Moon. */
const SITTING: Boxes = {
  edge: 230,
  boxes: [
    [-85, 480, 95, 235],
    [-130, 235, 105, 0],
  ],
};
const LYING: Boxes = {
  edge: 290,
  boxes: [
    [-187, 285, -35, 130],
    [-234, 180, 217, 0],
  ],
};
const LOAF: Boxes = {
  edge: 290,
  boxes: [
    [-187, 225, -35, 130],
    [-234, 170, 217, 0],
  ],
};

/** Upright, with a paw held out to one side. */
const REACHING: Boxes = {
  edge: 230,
  boxes: [...SITTING.boxes, [60, 285, 200, 212]],
};
/** With its back to us. */
const LOOKING: Boxes = {
  edge: 230,
  boxes: [
    [-75, 475, 80, 235],
    [-105, 235, 142, 0],
  ],
};
const SLEEPING: Boxes = { edge: 290, boxes: [[-252, 155, 243, 0]] };

/** The cats that are awake and with us. In the other moods it looks out. */
const NEAR = {
  stretching: "greet-reach",
  playing: "greet-reach",
  washing: "greet",
  resting: "lie",
  dozing: "lie-loaf",
  asleep: null,
  watching: null,
  prowling: null,
} as const;

/** Whether people are up past midnight. */
const isNewYear = (festive: Festive | null) =>
  festive?.occasion.custom === "party" || festive?.occasion.custom === "mochi";

/** Which cat it is now, and what stands beside it. */
function sceneAt(context: DesignContext) {
  const { latitude, longitude, timezone, dayOfYear } = context;
  const place = { latitude, longitude };
  // A phone may ask twice in an hour, and the cat should not have jumped.
  const now = hourStart(context);
  const hour = minutesInTimezone(timezone, now) / 60;
  const festive = festiveAt(context, {
    altitude: sunPosition(place, context.now).altitude,
    minute: minutesInTimezone(timezone, context.now),
    weather: context.forecast
      ? weatherAt(context.forecast, context.now, timezone)
      : null,
  });
  const things = festive?.things ?? [];
  // On such a day it keeps us company until late, and then sleeps.
  const isParty = isNewYear(festive);
  const isLate =
    (hour < 6 && !(isParty && hour < 2)) ||
    (festive?.asleep !== undefined && hour >= 22);
  if (festive && !isLate)
    return { cat: festive.cat, festive, things, isAsleep: false, look: 0 };
  const mood = moodAt({ ...context, now });
  if (festive || mood === "asleep")
    return {
      // It has two ways to hold its paws, and changes them every other day.
      cat:
        festive?.asleep ??
        (dayOfYear % 4 < 2
          ? ("lie-asleep" as const)
          : ("lie-asleep-across" as const)),
      festive,
      things: festive ? thingsBy(festive, true) : [],
      isAsleep: true,
      look: 0,
    };
  // Awake it is somewhere near us, or it has eyes for the window alone.
  const near = NEAR[mood];
  if (near) return { cat: near, festive, things, isAsleep: false, look: 0 };
  // It turns to whichever is up, and to anything else when neither is.
  const sun = sunPosition(place, now);
  const moon = moonPosition(place, now);
  const isDay = sun.altitude > -5;
  const { azimuth, altitude } = isDay ? sun : moon;
  const facing = latitude >= 0 ? 180 : 0;
  const side = Math.cos(altitude * RAD) * Math.sin((azimuth - facing) * RAD);
  const look =
    isDay || moon.altitude > 0
      ? clamp(side * 1.3 + 0.12, -1, 1)
      : hash(dayOfYear, Math.floor(hour), 8) * 1.6 - 0.8;
  return {
    cat: Math.abs(look) > 0.3 ? ("look-out" as const) : ("look-ahead" as const),
    festive,
    things,
    isAsleep: false,
    look,
  };
}

/** A small flame, with its glow and what the glass gives back of it. */
function flame(x: number, y: number, size: number, uid: string): string {
  const shape = `M0 ${n(0.1 * size)}C${n(-0.42 * size)} ${n(-0.1 * size)} ${n(-0.36 * size)} ${n(-0.62 * size)} ${n(0.05 * size)} ${n(-1.25 * size)}C${n(0.2 * size)} ${n(-0.74 * size)} ${n(0.44 * size)} ${n(-0.2 * size)} 0 ${n(0.1 * size)}Z`;
  const core = `M0 0C${n(-0.2 * size)} ${n(-0.1 * size)} ${n(-0.17 * size)} ${n(-0.42 * size)} ${n(0.02 * size)} ${n(-0.76 * size)}C${n(0.12 * size)} ${n(-0.46 * size)} ${n(0.22 * size)} ${n(-0.12 * size)} 0 0Z`;
  return `<circle cx="${n(x)}" cy="${n(y - size * 0.6)}" r="${n(size * 5.4)}" fill="url(#${uid}seat-lit)"/><g transform="translate(${n(x)} ${n(y)})"><path d="${shape}" fill="url(#${uid}seat-fire)"/><path d="${core}" fill="#fffbe6"/></g>`;
}

export const window: Design = {
  name: "Window seat",
  needs: ["stars", "weather", "land"],
  coats: (context) => {
    const { cat, things } = sceneAt(context);
    return [cat, ...things.map(({ name }) => name)];
  },
  description:
    "A cat on the sill, and outside it the real sky and land where you are. It watches whatever is up, plays, dozes and sleeps, and dresses up for holidays.",
  draw(context) {
    const { height, scale, latitude, longitude, now, timezone, uid } = context;
    const { forecast, dayOfYear } = context;
    const place = { latitude, longitude };
    const sill = height * SILL;
    const edge = height * EDGE;
    const wall = height * WALL;
    const sun = sunPosition(place, now);
    const moon = moonPosition(place, now);
    const hour = minutesInTimezone(timezone, now) / 60;
    const facing = latitude >= 0 ? 180 : 0;
    const across = ({ azimuth, altitude }: typeof sun) =>
      Math.cos(altitude * RAD) * Math.sin((azimuth - facing) * RAD);
    const weather = forecast ? weatherAt(forecast, now, timezone) : null;
    const cover = weather?.cover ?? 0;

    // What comes in: the open sky, and the Sun or the Moon.
    const day = ease(-9, 9, sun.altitude);
    const low = ease(22, 1, sun.altitude);
    const isDay = sun.altitude > -5;
    // While the Sun goes under, the sky is brighter than all else.
    const rosy = ease(5, -0.5, sun.altitude) * ease(-9, -3, sun.altitude);
    const sunlight =
      ease(-5, 5, sun.altitude) * (1 - 0.86 * cover) * (isDay ? 1 : 0);
    const moonshine =
      moon.altitude > 0
        ? moonlight(moonPhaseAt(now)) * (1 - 0.8 * cover) * (1 - day)
        : 0;
    const sky = plus(
      times(
        toLight(
          mix(
            mix(mix("#cfe2f2", "#f0a988", low), "#ee7f86", rosy),
            "#b9c2cc",
            0.7 * cover,
          ),
        ),
        0.95 * day + 0.5 * rosy * (1 - cover),
      ),
      times(toLight("#6d86d8"), 0.16 * (1 - day)),
    );
    // High up it stays cool when the horizon burns, and so does the shade.
    const above = plus(
      times(
        toLight(mix(mix("#cfe2f2", "#a9b4d8", low), "#b9c2cc", 0.7 * cover)),
        0.95 * day * (1 - 0.3 * low),
      ),
      times(toLight("#6d86d8"), 0.16 * (1 - day)),
    );
    const beam = plus(
      times(
        toLight(mix("#fff1d8", "#ffa862", low)),
        (2.9 + 0.9 * low) * sunlight,
      ),
      times(toLight("#b4caff"), 0.62 * moonshine),
    );
    const from = isDay ? sun : moon;
    const side = isDay || moonshine > 0.03 ? across(from) : 0;
    const high = Math.sin(Math.max(0, from.altitude) * RAD);

    // Somebody is in and has a lamp on. It is turned down in the hour before
    // midnight, or before two when the year begins.
    const scene = sceneAt(context);
    const until = isNewYear(scene.festive) ? 26 : 24;
    const late = hour < 12 ? hour + 24 : hour;
    const lamp =
      ease(15, 16, late) *
      (1 - ease(until - 1, until, late)) *
      (1 - ease(-7, -0.5, sun.altitude));
    const room = plus(
      // Beside a low Sun the room is dim.
      times(
        toLight("#ccd6ea"),
        0.5 * day * (1 - (0.25 + 0.33 * Math.min(1, sunlight)) * low),
      ),
      times(toLight("#ffdcb0"), 0.43 * lamp),
      times(toLight("#7f93d6"), 0.12 * (1 - day)),
    );

    const { festive, isAsleep, look } = scene;
    const k = Math.min(1, height / 2174);
    const size = 9.2 * k;
    const stand = edge - 20;
    // Lamps are lit when the Sun has gone.
    const isLit = festive?.occasion.custom === "lamps" && sun.altitude < 1;
    const glow = isLit ? 1 - 0.55 * day : 0;
    const fire = toLight("#ff9f45");
    // At night the sky still gives the sides a cool edge.
    const aside = 0.34 + 0.75 * rosy + 4 * (1 - day) * (1 - rosy);
    let lights: Lights = {
      ambient: plus(
        // A lamp stands on one side, so it leaves the other in shade.
        times(room, 0.72 - 0.26 * lamp),
        times(above, 0.42),
        times(fire, 0.1 * glow),
      ),
      left: plus(times(sky, aside), times(beam, ease(0.12, -0.75, side))),
      right: plus(times(sky, aside), times(beam, ease(-0.12, 0.75, side))),
      top: plus(
        times(sky, 0.5),
        // White paws would shine if the Moon lit them as strongly as the Sun.
        times(
          beam,
          (0.2 + 0.8 * high * (1 - 0.6 * Math.abs(side))) * (isDay ? 1 : 0.55),
        ),
      ),
      // The sky behind it shines through the ends of its fur.
      rim: {
        color: plus(
          // By day without its blue, which would turn ginger fur green.
          times(
            [1.05, 0.98, 0.84],
            0.3 * day * (1 - rosy) * ((sky[0] + sky[1] + sky[2]) / 3),
          ),
          times(sky, 1.5 * rosy),
          times(toLight("#8fa6ee"), 0.55 * (1 - day) * (1 - rosy)),
          times(beam, 0.12),
        ),
        until: sill + 4,
      },
      // Under clouds, and by the Moon, colours are quiet.
      mute: 0.24 * cover * day + 0.14 * (1 - day) * (1 - rosy),
      lamp: times(room, 1.15 + 0.85 * lamp),
      // It sleeps with its back to them.
      low: times(fire, (isAsleep ? 0.7 : 1.25) * glow),
    };
    const lies = scene.cat.startsWith("lie") || isAsleep;
    const hasLegsOut = lies && !isAsleep && scene.cat !== "lie-loaf";
    const dark = 1 - ease(-4, 4, sun.altitude);

    const start = hourStart(context);
    const isLight = sunPosition(place, start).altitude > -5;
    /** Puts the cat and its things where they hide nothing in the sky. */
    const arrange = (
      bodies: Passing[],
      close: { from: number; to: number }[],
      landmark: [number, number, number, number] | null = null,
    ) => {
      const own = isAsleep
        ? SLEEPING
        : lies
          ? hasLegsOut
            ? LYING
            : LOAF
          : scene.cat.startsWith("look")
            ? LOOKING
            : scene.cat === "greet-reach"
              ? REACHING
              : SITTING;
      const usual = !lies
        ? 372
        : festive?.isTied
          ? 270
          : scene.things.length
            ? 300
            : 420;
      const canTurn = look === 0;
      const isUsual = isAsleep && !festive && dayOfYear % 2 === 0;
      // What stands by itself can slide along the sill to make room. What the
      // cat has a paw on goes where the cat goes.
      const stands = scene.things.some(({ isHeld }) => !isHeld);
      const slides =
        stands && !festive?.isTied
          ? [0, 40, 80, 120, 160, 200, -40, -80, -120]
          : [0];
      const places = [isUsual, !isUsual].flatMap((isTurned) =>
        canTurn || isTurned === look < 0
          ? slides.flatMap((slide) =>
              Array.from({ length: 59 }, (_, i) => ({
                isTurned,
                slide,
                x: 210 + 10 * i,
              })),
            )
          : [],
      );
      let best = { x: usual, isTurned: isUsual, slide: 0, cost: 1e9 };
      let tall: { from: number; to: number }[] = [];
      for (const { isTurned, slide, x } of places) {
        const way = isTurned ? -1 : 1;
        const home = isTurned && scene.things.length ? WIDTH - usual : usual;
        const middle = home + way * slide;
        // The cat does not move into its things.
        const isFree = festive?.isTied
          ? Math.abs(x - home) < 6
          : stands
            ? way * (x - middle) <= 0
            : x >= own.edge && x <= WIDTH - own.edge;
        if (!isFree || x < own.edge - 20 || x > WIDTH - own.edge + 20) continue;
        const boxes = own.boxes.map(([left, top, right, bottom]) => [
          x + (isTurned ? -right : left) * k,
          stand - top * k,
          x + (isTurned ? -left : right) * k,
          stand - bottom * k,
        ]);
        if (festive?.hat && scene.cat === festive.cat)
          boxes.push([
            x - (isTurned ? 115 : 70) * k,
            boxes[0][1] - festive.hat * k,
            x + (isTurned ? 70 : 115) * k,
            // Its tip can hang down on that side.
            boxes[0][1] + 60 * k,
          ]);
        const worn = boxes.length;
        for (const thing of scene.things) {
          const { wide, tall } = sizeOf(thing.name, size * (thing.size ?? 1));
          const at = (thing.isHeld ? x : middle) + way * thing.x;
          boxes.push([at - wide / 2, stand - tall, at + wide / 2, stand]);
        }
        const isInside = boxes
          .slice(worn)
          .every(([left, , right]) => left > FRAME && right < WIDTH - FRAME);
        if (!isInside && (slide || (!stands && Math.abs(x - home) > 6)))
          continue;
        let cost =
          Math.abs(x - home) * 0.06 +
          Math.abs(slide) * 0.05 +
          (isTurned === isUsual ? 0 : 5);
        for (const { radius, places, isSun } of bodies)
          for (const [left, top, right, bottom] of boxes) {
            const near = Math.min(
              ...places.map(({ x, y }) =>
                Math.hypot(
                  Math.max(0, left - x, x - right),
                  Math.max(0, top - y, y - bottom),
                ),
              ),
            );
            const inside = radius + 9 - near;
            // By day the Moon is pale, and the Sun comes first.
            if (inside > 0)
              cost +=
                (30 + 2 * inside + radius) * (isLight && !isSun ? 0.8 : 1);
          }
        // Before what people have put out close to us. That can still go to its
        // better side if it has two.
        const costs = close.map(({ from, to }) =>
          boxes.reduce((sum, [left, top, right], i) => {
            const shared = Math.min(right, to) - Math.max(left, from);
            // Over what is low, such as a plate, one can see it well.
            const much = i < worn ? 1 : clamp((stand - top - 70) / 130, 0, 1);
            return sum + 0.4 * much * Math.max(0, shared);
          }, 0),
        );
        if (costs.length) cost += Math.min(...costs);
        if (landmark) {
          // As much of it as would be hidden, but it yields to the Sun.
          const [left, top, right] = landmark;
          // Something right below it seems to stand before it too.
          const bottom = landmark[3] + 60;
          const hidden = boxes.reduce(
            (sum, box) =>
              sum +
              Math.max(0, Math.min(right, box[2]) - Math.max(left, box[0])) *
                Math.max(0, Math.min(bottom, box[3]) - Math.max(top, box[1])),
            0,
          );
          const whole = (right - left) * (bottom - top);
          cost += 70 * Math.min(1, hidden / whole);
        }
        if (cost < best.cost) {
          best = { x, isTurned, slide, cost };
          tall = boxes
            .filter(([, top]) => stand - top > 110 * k)
            .map(([from, , to]) => ({ from, to }));
        }
      }
      const { x, isTurned, slide } = best;
      const way = isTurned ? -1 : 1;
      const home =
        (isTurned && scene.things.length ? WIDTH - usual : usual) + way * slide;
      const cat = placeCoat(scene.cat, {
        x,
        // The one with its legs before it needs more of the sill.
        y: hasLegsOut ? edge - 37 * k : stand,
        size,
        scale,
        flip: isTurned,
        // Its back is to the room, and the lamp is not close.
        lights: scene.cat.startsWith("look")
          ? { ...lights, lamp: times(lights.lamp ?? room, 1 - 0.2 * lamp) }
          : lights,
        look: {
          // Open in the dark, and narrowest when a low Sun shines in.
          open:
            1.2 -
            0.25 * lamp -
            day * (0.7 + 0.33 * low * Math.min(1, sunlight)),
          side: lamp < 0.3 ? (Math.abs(side) > 0.25 ? Math.sign(side) : 1) : -1,
          shine: lamp > 0.3 ? [255, 232, 196] : [246, 249, 250],
        },
      });
      const things = scene.things.flatMap((thing) => {
        const { name, near = 0, size: by = 1, isHeld } = thing;
        const at = {
          x: (isHeld ? x : home) + way * thing.x,
          y: stand + near * 0.129 * size,
        };
        const placed = placeCoat(name, {
          ...at,
          size: size * by,
          scale,
          flip: isTurned,
          // A lantern is lit from inside once it gets dark.
          lights: LANTERNS.has(name)
            ? { ...lights, low: times(fire, 2.6 * dark) }
            : lights,
        });
        return placed ? [{ name, ...at, placed }] : [];
      });
      return { cat, things, way, tall };
    };
    let set: ReturnType<typeof arrange> | undefined;
    let seen: Parameters<typeof arrange> = [[], [], null];
    const front = (...told: typeof seen) => {
      seen = told;
      set = arrange(...seen);
      const { cat, things } = set;
      const body = cat && shadowOf(cat, scale, { blur: 7, shift: [0, 0] });
      if (!cat || !body) return undefined;
      const slim = lies ? 0 : 60;
      return {
        // The dotted way of the Sun and the names keep off the fur.
        hides: ({ x, y }: { x: number; y: number }) => body(x, y) > 0.03,
        boxes: [
          [
            cat.left / scale + slim,
            cat.top / scale,
            (cat.left + cat.wide) / scale - slim,
            height,
          ],
          ...things.map(({ placed: { left, top, wide } }) => [
            left / scale,
            top / scale,
            (left + wide) / scale,
            height,
          ]),
        ] as Box[],
        tall: set.tall,
      };
    };
    const {
      svg: view,
      fireworks,
      lanterns,
    } = drawSky(context, {
      hasWords: false,
      // It keeps its place for as long as it keeps its pose.
      moments: [0, 30, 60].map(
        (minutes) => new Date(start.getTime() + minutes * 60_000),
      ),
      front,
      sides: FRAME + 10,
    });
    const shining = [...fireworks, ...lanterns];
    if (shining.length && set?.cat) {
      // Their colours fall on the fur, from the side that each one is on.
      const middle = (set.cat.left + set.cat.wide / 2) / scale;
      const flash = { left: [0, 0, 0] as Rgb, right: [0, 0, 0] as Rgb };
      for (const { x, radius, color, strength } of shining) {
        const to = x < middle ? "left" : "right";
        const by = 1.6 * strength * (radius / 60) ** 1.2;
        flash[to] = plus(flash[to], times(toLight(color), by));
      }
      // Many colours together would be white, and brighter than the night.
      for (const to of ["left", "right"] as const) {
        const pale = 0.75 * Math.min(...flash[to]);
        const pure = flash[to].map((v) => v - pale) as Rgb;
        flash[to] = times(pure, 0.62 / Math.max(0.62, ...pure));
      }
      lights = {
        ...lights,
        left: plus(lights.left ?? sky, flash.left),
        right: plus(lights.right ?? sky, flash.right),
        top: plus(
          lights.top ?? sky,
          times(plus(flash.left, flash.right), 0.35),
        ),
      };
      set = arrange(...seen);
    }
    const { cat, things, way } = set ?? arrange([], []);
    const flames = isLit
      ? things
          .filter(({ name }) => name === "diya")
          .map(({ x, y }) => ({
            x: x + way * WICK.x * size,
            y: y - WICK.y * size,
          }))
      : [];
    const glows = things.flatMap(({ name, x, y }) => {
      const up = LANTERNS.get(name);
      return up && dark > 0.05 ? [{ x, y: y - up * size }] : [];
    });
    const stands = [...(cat ? [cat] : []), ...things.map((t) => t.placed)];

    // The Sun or the Moon reaches the wood from the same sides as the cat.
    const ways = [
      ease(0.12, -0.75, side),
      0.2 + 0.8 * high * (1 - 0.6 * Math.abs(side)),
      ease(-0.12, 0.75, side),
    ];
    const share = (0.72 + 0.1 * high) / ways.reduce((sum, v) => sum + v, 0);
    const light: RoomLight = {
      outside: times(sky, 0.95),
      beams: ways.map((v) => times(beam, v * share)) as RoomLight["beams"],
      side,
      room,
    };

    const falling = weather?.falling;
    const wet =
      falling && falling !== "snow"
        ? drops(
            Math.round(26 + 44 * (weather?.strength ?? 0)),
            Math.floor(now.getTime() / 3_600_000),
            sill,
            mix("#93a4c8", "#f4f7fa", day),
          )
        : "";

    const says = weather
      ? [
          `${weather.name}, ${formatTemperature(weather.celsius, timezone)}`,
          weather.name,
        ]
      : [];
    const caption =
      says.find((value) => textWidth(value, CAPTION.size) < 430) ?? "";
    const ink = mix(mix("#c3cbe4", "#f3e6d8", lamp), "#efe9e2", day);
    // Air between here and the town takes the edge off it, behind the fur.
    const air = mix(
      "#1b2450",
      mix(mix("#dfe8e2", "#f0a878", low), "#b4bcc4", 0.8 * cover),
      day,
    );
    // The wall goes on below the painted part in the same colour.
    const deep = mix(mix("#0b0d17", "#1c1416", lamp), "#25242b", day);

    return `${view}
<defs><linearGradient id="${uid}seat-pane" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="${uid}seat-lit"><stop offset="0" stop-color="#ffb35c" stop-opacity=".5"/><stop offset=".3" stop-color="#ff9a3d" stop-opacity=".17"/><stop offset="1" stop-color="#ff8a2a" stop-opacity="0"/></radialGradient><linearGradient id="${uid}seat-fire" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff7a1c" stop-opacity=".55"/><stop offset=".3" stop-color="#ffc24a"/><stop offset=".72" stop-color="#ffd873"/><stop offset="1" stop-color="#ff9a34" stop-opacity=".7"/></linearGradient>
<linearGradient id="${uid}seat-air" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${air}" stop-opacity="0"/><stop offset=".35" stop-color="${air}" stop-opacity=".17"/><stop offset=".78" stop-color="${air}" stop-opacity=".15"/><stop offset="1" stop-color="${air}" stop-opacity=".05"/></linearGradient>
<linearGradient id="${uid}seat-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${deep}" stop-opacity="0"/><stop offset=".34" stop-color="${deep}"/><stop offset="1" stop-color="${mix(deep, "#000000", 0.35)}"/></linearGradient></defs>
<rect y="${n(height * 0.56)}" width="${WIDTH}" height="${n(sill - height * 0.56)}" fill="url(#${uid}seat-air)"/>
<path d="M${FRAME} 0H${FRAME + 74}L${FRAME + 40} ${n(sill)}H${FRAME}Z" fill="url(#${uid}seat-pane)" fill-opacity="${n(0.35 + 0.5 * day)}"/>
${wet}
${paintJamb({ scale, isLeft: true, frame: FRAME, bottom: sill, light })}${paintJamb({ scale, isLeft: false, frame: FRAME, bottom: sill, light })}
<rect y="${n(wall - 2)}" width="${WIDTH}" height="${n(height - wall + 2)}" fill="${deep}"/>
${paintSill({ scale, sill, edge, bottom: wall, frame: FRAME, light, stands, flames: [...flames, ...glows] })}
<rect y="${n(height * 0.772)}" width="${WIDTH}" height="${n(height * 0.228)}" fill="url(#${uid}seat-wall)"/>
${things.map(({ placed }) => placed.image).join("")}
${cat?.image ?? ""}
${flames.map(({ x, y }) => `<g transform="translate(5 -13)" opacity=".2">${flame(x, y, 23 * k, uid)}</g>${flame(x, y, 23 * k, uid)}`).join("")}
${text([{ value: caption, fill: ink }], { x: 500, y: height * CAPTION.y, size: CAPTION.size })}`;
  },
};
