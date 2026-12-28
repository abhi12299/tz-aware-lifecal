import type { Look } from "../land/country";
import type { Ground } from "../land/relief";
import type { Flood, Mason } from "./kit";

/** What one landmark looks like, in metres. */
export interface Drawing {
  /** From its foot to its highest point, and from side to side. */
  tall: number;
  wide: number;
  draw?: (m: Mason) => void;
  /** Units across that it may take in the picture, if not the usual. */
  room?: number;
  /** The lights on it after dark, if it has any. */
  flood?: Flood;
  /** Stands in or right by the water: the sea, or a river or pool of its own. */
  isInWater?: boolean;
  /** Only makes sense by the sea. */
  isBySea?: boolean;
  /** Reaches over the water from one side to the other. */
  isAcross?: boolean;
  /** Stands on the top of a hill, if there is one. */
  isOnHill?: boolean;
  /** Nothing high may be built around it, so the town there stays low. */
  isAlone?: boolean;
  /** Stands out in the open sand, in front of the town. */
  isInSand?: boolean;
  /** A mountain that rises out of a range, with others on both sides of it. */
  isPeak?: boolean;
  /** Metres of rock or pedestal under what the source has measured. */
  base?: number;
  /** For a mountain, a rock or islands: land that is drawn like all the rest. */
  ground?: (at: Setting) => Ground;
}

/** What a mountain has to know about the picture it stands in. */
export interface Setting {
  look: Look;
  /** How tall it is and where its middle is, in units on a tall screen. */
  up: number;
  x: number;
  /** 0 where it stands, 1 where it goes out of view. */
  away: number;
  /** The day of the year, for the snow. */
  day: number;
  /** As in `View`: less than 1 on a short screen. */
  k: number;
}
