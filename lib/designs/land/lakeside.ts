import { type Meadow, meadowFor } from "./meadow";
import type { Near, NearPlace } from "./near";

/**
 * Where a great fire can burn: on a rock in the open water, with a pier and a
 * bit of shore on our side of it, or on a meadow where there is no water. The
 * water is the one of the view. All of this place itself is drawn later.
 */
export interface Lakeside extends Near {
  /** The top of the rock: its middle, and the units of a metre there. */
  rock: { x: number; foot: number; metre: number };
  /** The end of the pier over the water, where it meets the land, its metre. */
  pier: { x: number; to: number; y: number; metre: number };
  /** The corner of the cabin on our side, its foot, and its metre. */
  cabin: { x: number; foot: number; metre: number };
}

/** We stand so many metres above the water. */
const HIGH = 17;
/** All in units below the horizon, which tells how far off a thing is. */
const ROCK = { x: 836, down: 96 };
const PIER = { x: 893, to: 952, down: 133 };
const CABIN = { x: 946, down: 127 };

/** Open ground on a hill, with birches and without the house. */
const clearing = meadowFor({ hasHouse: false });

export const fireside: NearPlace<Lakeside | Meadow> = {
  busy: [720, 1000],
  // Only one side has the water, and the other one has the beach.
  minds({ spots: { sea }, at }) {
    if (!sea) return 0;
    const [a, b] = [at(720), at(1000)];
    return Math.min(a, b) >= sea.from && Math.max(a, b) <= sea.to ? 0 : 12;
  },
  draw(view, words) {
    const { horizon, k, hasSea } = view;
    if (!hasSea) return clearing.draw(view, words);
    const on = ({ down }: { down: number }) => ({
      y: horizon + down * k,
      metre: (down / HIGH) * k,
    });
    const [rock, pier, cabin] = [on(ROCK), on(PIER), on(CABIN)];
    return {
      from: 780,
      to: 1010,
      foot: rock.y,
      metre: rock.metre,
      down: HIGH,
      high: { from: 930, to: 1010, top: cabin.y - 5 * cabin.metre },
      words,
      rock: { x: ROCK.x, foot: rock.y - 0.7 * rock.metre, metre: rock.metre },
      pier: { x: PIER.x, to: PIER.to, ...pier },
      cabin: { x: CABIN.x, foot: cabin.y, metre: cabin.metre },
    };
  },
};
