export const SCENES = [
  "coast",
  "plains",
  "hills",
  "mountains",
  "desert",
] as const;
export type Scene = (typeof SCENES)[number];

/** What the land looks like around a place. */
export interface Terrain {
  scene: Scene;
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
    ...terrain,
    hasSnow: scene === "mountains",
    isAtSea: false,
    scene,
  };
}
