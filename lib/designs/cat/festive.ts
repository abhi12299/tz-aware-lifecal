import type { Custom, OccasionNow } from "@/lib/occasions/occasions";
import type { Weather } from "@/lib/weather/forecast";
import { occasionOf } from "../occasion";
import type { DesignContext } from "../types";
import type { CoatName } from "./coat-list";

/** Something that stands on the sill with the cat. */
export interface Thing {
  name: CoatName;
  /** How far to the right of the middle of the cat, in units. */
  x: number;
  /** How many centimetres nearer to us than the cat. */
  near?: number;
  size?: number;
  /** The cat has a paw on it, so it goes where the cat goes. */
  isHeld?: boolean;
  /** Where it lies while the cat sleeps, if that is somewhere else. */
  asleep?: { x: number; near: number };
}

/** What the cat wears on a day that people keep, and what stands by it. */
export interface Outfit {
  cat: CoatName;
  /** How far what it has on its head stands above its ears. */
  hat?: number;
  /** While it sleeps, if it keeps something on. */
  asleep?: CoatName;
  things: Thing[];
  /** On the evening before, if that is kept in another way. */
  eve?: Outfit;
  /** A string runs between them, so the cat stays where it is. */
  isTied?: boolean;
}

const TREE: Outfit = {
  cat: "greet-christmas",
  hat: 36,
  asleep: "lie-asleep-christmas",
  things: [
    {
      name: "bauble",
      x: 142,
      near: 5,
      isHeld: true,
      // It has rolled out of its paws.
      asleep: { x: 326, near: 2 },
    },
  ],
};
const CROWN: Outfit = { cat: "lie-flowers", things: [] };
const PISTOL: Thing = {
  name: "pistol",
  x: 177,
  near: 5.4,
  isHeld: true,
  asleep: { x: 310, near: 2 },
};
const flying = (name: CoatName): Outfit => ({
  cat: "greet",
  isTied: true,
  things: [
    { name, x: 412, near: -8.5, size: 0.93, asleep: { x: 522, near: -8.5 } },
    {
      name: "spool",
      x: 142,
      near: 5,
      isHeld: true,
      asleep: { x: 252, near: 5 },
    },
  ],
});

/**
 * One thing to wear, and one or two on the sill at the most, by what people do
 * on the day. A custom without a line here does not compile.
 */
export const OUTFITS: Record<Exclude<Custom, "none">, Outfit> = {
  tree: TREE,
  tree7: TREE,
  party: {
    cat: "greet-party",
    hat: 60,
    things: [
      { name: "confetti", x: 320, near: 3, asleep: { x: 342, near: 3 } },
      { name: "streamer", x: 320, near: 3, asleep: { x: 342, near: 3 } },
    ],
  },
  // A wooden top is the toy of those days, and mandarins are on every table.
  mochi: {
    cat: "greet",
    things: [
      {
        name: "top",
        x: 150,
        near: 5,
        isHeld: true,
        asleep: { x: 308, near: 5 },
      },
      { name: "mandarins", x: 300, near: 1, asleep: { x: 430, near: 2 } },
    ],
  },
  lamps: {
    cat: "greet-lamps",
    things: [
      // Put down by hand, one after the other.
      { name: "diya", x: 330, near: -2, asleep: { x: 394, near: -2 } },
      { name: "diya", x: 502, near: 0, asleep: { x: 548, near: 0 } },
      { name: "diya", x: 242, near: 4, asleep: { x: 310, near: 4 } },
      { name: "diya", x: 412, near: 6, asleep: { x: 478, near: 6 } },
    ],
  },
  colors: {
    cat: "greet-colors",
    things: [
      { name: "bowl-gold", x: 244, near: -1, asleep: { x: 390, near: -2 } },
      { name: "bowl-blue", x: 338, near: 4, asleep: { x: 480, near: 3 } },
      {
        name: "bowl-red",
        x: 142,
        near: 5,
        isHeld: true,
        asleep: { x: 300, near: 4 },
      },
    ],
    // That evening there is a fire, and the powder waits for the morning.
    eve: {
      cat: "greet",
      things: [
        { name: "bowl-gold", x: 244, near: -1, asleep: { x: 320, near: -2 } },
        { name: "bowl-blue", x: 338, near: 4, asleep: { x: 410, near: 3 } },
      ],
    },
  },
  kites: flying("kite"),
  kitefest: flying("kite-warm"),
  // It reaches for the uppermost fish.
  streamers: {
    cat: "greet-reach",
    things: [
      {
        name: "carps",
        size: 1.28,
        x: 232,
        near: 4.5,
        isHeld: true,
        asleep: { x: 320, near: 2 },
      },
    ],
  },
  children: {
    cat: "greet-reach",
    things: [
      {
        name: "pinwheel",
        x: 221,
        near: 5.5,
        isHeld: true,
        asleep: { x: 315, near: 2 },
      },
    ],
  },
  moon: {
    cat: "greet",
    things: [
      { name: "rabbit", x: 420, near: -3, asleep: { x: 485, near: -3 } },
      { name: "mooncakes", x: 256, near: 6, asleep: { x: 325, near: 4 } },
    ],
  },
  grill: {
    cat: "lie-pomelo",
    things: [{ name: "mooncakes", x: 352, near: 3 }],
  },
  harvest: { cat: "lie", things: [{ name: "songpyeon", x: 362, near: 3 }] },
  boat: {
    cat: "greet-sachet",
    things: [{ name: "parcels", x: 290, near: 3, asleep: { x: 340, near: 3 } }],
  },
  // Nothing to wear: the felt hat of the day means too much to people for that.
  tents: {
    cat: "greet",
    things: [
      { name: "tulips", x: 436, near: -4, asleep: { x: 460, near: -4 } },
      { name: "dough", x: 270, near: 4, asleep: { x: 315, near: 3 } },
    ],
  },
  water: { cat: "greet-jasmine", things: [PISTOL] },
  lanterns: {
    cat: "greet-lanterns",
    things: [
      { name: "lantern", x: 428, near: -4, asleep: { x: 485, near: -4 } },
      { name: "mandarins", x: 246, near: 4, asleep: { x: 315, near: 4 } },
    ],
  },
  flowers: CROWN,
  fire: CROWN,
  thread: { cat: "lie-thread", things: [] },
  pot: {
    cat: "greet-pot",
    things: [
      {
        name: "pot",
        x: 160,
        near: 5,
        isHeld: true,
        asleep: { x: 342, near: 2 },
      },
    ],
  },
  pumpkin: {
    cat: "greet-witch",
    hat: 74,
    things: [{ name: "pumpkin", x: 320, near: 0, asleep: { x: 365, near: 0 } }],
  },
};

/** What stands on the sill, and where, while the cat is up or asleep. */
export const thingsBy = ({ things }: Outfit, isAsleep: boolean): Thing[] =>
  things.map(({ asleep, ...thing }) =>
    isAsleep && asleep ? { ...thing, ...asleep, isHeld: false } : thing,
  );

export interface Festive extends Outfit {
  occasion: OccasionNow;
}

/**
 * What is out on the sill now, or null on an ordinary day. It goes with what is
 * outside the window, so if two holidays meet it is the same one.
 */
export function festiveAt(
  context: DesignContext,
  at: { altitude: number; minute: number; weather: Weather | null },
): Festive | null {
  const occasion = occasionOf(context, at);
  if (!occasion || occasion.custom === "none") return null;
  const { eve, ...outfit } = OUTFITS[occasion.custom];
  // The morning of the day still counts as its eve too.
  const isBefore = occasion.isEve && !occasion.isDay && !occasion.isAfter;
  return { ...(isBefore && eve ? eve : outfit), occasion };
}

/** What is lit from inside after dark, and how high its light is. */
export const LANTERNS = new Map<CoatName, number>([
  ["pumpkin", 4.4],
  ["rabbit", 3.7],
  ["lantern", 7],
]);

/** The end of the wick of a lamp, in centimetres from where it stands. */
export const WICK = { x: 4.45, y: 2.84 };
