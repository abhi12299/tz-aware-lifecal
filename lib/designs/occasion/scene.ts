import type { Custom, OccasionNow } from "@/lib/occasions/occasions";
import type { Near, NearPlace } from "../land/near";
import type { Firework } from "./fireworks";
import type { Lantern } from "./lanterns";
import type { Evening } from "./lights";
import type { Taken } from "./room";
import type { Air, Day, Drawing } from "./sky";

/** A part of a drawing. What is in the sky goes behind the land. */
export interface Layer {
  defs?: string;
  sky?: string;
  land?: string;
  /** Goes over the shade that the words stand on, for what has to shine there. */
  over?: string;
  fireworks?: Firework[];
  /** Paper lanterns that fly. */
  lanterns?: Lantern[];
}

/** All that a holiday can ask about the view, and what it can draw with. */
export interface Scene {
  evening: Evening;
  /**
   * The same as what is on the place close to us sees it. On the left that is as
   * in a mirror. Gradients for things there need it, or the Sun is on the wrong
   * side of them.
   */
  nearby: Evening;
  /** All that is in the sky, also high up. */
  taken: Taken;
  sky: Air & Day;
  /** Where it is, for what differs from one country or region to the next. */
  timezone: string;
  latitude: number;
  /** Height of the Sun in degrees. */
  altitude: number;
  /** Minutes since midnight. */
  minute: number;
  /** Whether it is the day itself, and whether it is only the evening before. */
  isDay: boolean;
  isEve: boolean;
  /** Whether that is the evening after instead. */
  isAfter: boolean;
  /** Whether lights are on. */
  isDark: boolean;
  /** Whether nothing falls and there is no fog. */
  isDry: boolean;
  isFalling: boolean;
  /** Whether things may fly: dry weather by day, over land where people live. */
  isFlying: boolean;
  /**
   * Draws on a place close to us, if it is in the picture. On the left all of it
   * comes out as in a mirror.
   */
  onNear: <T extends Near>(
    place: NearPlace<T>,
    draw: (evening: Evening, near: T) => string,
  ) => Layer;
  fly: (drawing: Drawing) => Layer;
  /**
   * At most so many fireworks. None by day or in bad weather. They have all
   * colours, or only those of the trails that are named.
   */
  fireworks: (count: number, colors?: string[]) => Layer;
}

/** What decides whether a holiday has anything to show at a moment. */
export type When = Pick<
  Scene,
  | "altitude"
  | "minute"
  | "isDay"
  | "isEve"
  | "isAfter"
  | "isDark"
  | "isDry"
  | "isFalling"
>;

/** How a holiday is drawn. Each one has a file of its own. */
export interface Festive {
  /** Whether there is anything to see. Always, if this is left out. */
  isShown?: (when: When) => boolean;
  /**
   * The place close to us that its main thing is on, if there is one. It can be
   * another one later in the day, which is given in minutes since midnight, or
   * in other weather.
   */
  place?: (now: OccasionNow, minute: number, when: When) => NearPlace | null;
  /** Whether more windows than usual are lit. */
  isLate?: boolean;
  /** From behind to the front. */
  draw: (scene: Scene) => Layer[];
}

/** The drawings by custom. */
export type Drawings = Partial<Record<Custom, Festive>>;
