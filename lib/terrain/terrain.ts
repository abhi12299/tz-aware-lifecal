import type { Cover } from "./climate";
import type { DrawingName } from "./landmark-list";

export const SCENES = [
  "coast",
  "plains",
  "hills",
  "mountains",
  "desert",
] as const;
export type Scene = (typeof SCENES)[number];

/** A landmark that is in view somewhere. */
export interface Sight {
  drawing: DrawingName;
  /** Metres, or null if the source does not say. */
  height: number | null;
  /** How far off it is: 0 right there, 1 where it goes out of view. */
  away: number;
}

/** What the land looks like around a place. */
export interface Terrain {
  scene: Scene;
  /** What grows on it. */
  cover: Cover;
  /** The kind of tree, where there are any. */
  trees: "broad" | "fir";
  /** In or right by a big city. */
  isCity: boolean;
  /** Warm enough all year for palms. */
  isTropical: boolean;
  /** High or far enough from the equator for white peaks. */
  hasSnow: boolean;
  /** Under ice all year, so the ground itself is white. */
  isFrozen: boolean;
  /** Nothing but water around, as on a boat. */
  isAtSea: boolean;
  /** Usually none. Where there are more, they take turns by day. */
  landmarks?: Sight[];
}

export function isScene(value: string): value is Scene {
  return (SCENES as readonly string[]).includes(value);
}

/** The same place with another scene, for a link that asks for one. */
export function withScene(terrain: Terrain | null, scene: Scene): Terrain {
  return {
    isCity: false,
    isTropical: false,
    isFrozen: false,
    cover: "fields",
    trees: scene === "plains" ? "broad" : "fir",
    ...terrain,
    // On land that is made up it would stand in the wrong place.
    landmarks: scene === terrain?.scene ? terrain.landmarks : [],
    ...(scene === "desert" ? { cover: "bare" } : {}),
    hasSnow: scene === "mountains",
    isAtSea: false,
    scene,
  };
}
