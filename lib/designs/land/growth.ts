import type { Cover } from "@/lib/terrain/climate";
import type { Rgb } from "./canvas";

/** How the ground looks where something grows on it, or where nothing does. */
export interface Growth {
  /** The open ground, the drier patches on it, and what lies in between. */
  grass: Rgb;
  dry: Rgb;
  tint: Rgb;
  /** The rock that shows where it is steep. */
  rock: Rgb;
  /** Slopes under trees, or without them the foot of a mountain. */
  low: Rgb;
  /** How much of the land has trees: 0 none, 1 woods with meadows between. */
  trees: number;
}

const OPEN: Record<Exclude<Cover, "fields" | "forest">, Growth> = {
  bare: {
    grass: [208, 168, 124],
    dry: [226, 192, 146],
    tint: [180, 134, 100],
    rock: [172, 136, 110],
    low: [198, 164, 128],
    trees: 0,
  },
  steppe: {
    grass: [186, 168, 106],
    dry: [214, 192, 130],
    tint: [150, 144, 92],
    rock: [152, 134, 116],
    low: [178, 160, 108],
    trees: 0.12,
  },
  savanna: {
    grass: [172, 164, 84],
    dry: [212, 186, 106],
    tint: [126, 136, 70],
    rock: [146, 126, 104],
    low: [146, 146, 78],
    trees: 0.42,
  },
  tundra: {
    grass: [130, 136, 86],
    dry: [164, 150, 106],
    tint: [104, 114, 82],
    rock: [130, 126, 122],
    low: [118, 126, 82],
    trees: 0,
  },
};

export function growthOf({
  cover,
  isWarm,
}: {
  cover: Cover;
  isWarm: boolean;
}): Growth {
  if (cover !== "fields" && cover !== "forest") return OPEN[cover];
  return {
    grass: isWarm ? [126, 156, 72] : [146, 162, 86],
    dry: isWarm ? [158, 166, 84] : [198, 184, 112],
    tint: [112, 134, 72],
    rock: [131, 124, 120],
    low: isWarm ? [82, 112, 62] : [66, 92, 68],
    trees: 1,
  };
}

/** Whether trees stand close together there, so that they can close a view. */
export const isWooded = (cover: Cover) =>
  cover === "fields" || cover === "forest";
