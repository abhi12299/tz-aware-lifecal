/** What grows at a place, going by its climate. */
export const COVERS = [
  "bare",
  "steppe",
  "savanna",
  "fields",
  "forest",
  "tundra",
] as const;
export type Cover = (typeof COVERS)[number];

/** The usual weather of each month, January first. */
export interface Climate {
  /** Millimetres of rain and melted snow. */
  rain: number[];
  /** Average, in °C. */
  celsius: number[];
  /** Metres above the sea of the land that this is the average of. */
  height: number;
}

/** Air is this much colder for each metre up, in °C. */
const LAPSE = 0.0065;

/** The climate at a height, such as a valley among far higher mountains. */
export function climateAt(climate: Climate, height: number): Climate {
  const warmer = (climate.height - height) * LAPSE;
  return {
    ...climate,
    height,
    celsius: climate.celsius.map((month) => month + warmer),
  };
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

/** Too cold for the snow to melt, even in the warmest month. */
export function isIcy({ celsius }: Climate): boolean {
  return Math.max(...celsius) < 0;
}

/**
 * What the ground is covered with, roughly after Köppen, who drew the borders between
 * climates where the plants change. That works everywhere on Earth, but it
 * cannot see what people did: where the climate allows both, it says fields.
 */
export function coverFrom(climate: Climate, latitude: number): Cover {
  const { rain, celsius } = climate;
  const [coldest, warmest] = [Math.min(...celsius), Math.max(...celsius)];
  const mild = celsius.filter((month) => month >= 10).length;
  if (warmest < 10) return "tundra";

  // The warmer it is, the more rain it takes, most of all if it falls in summer.
  const total = sum(rain);
  const summer = sum(
    rain.filter((_, month) => month >= 3 && month <= 8 === latitude >= 0),
  );
  const extra = summer >= 0.7 * total ? 280 : summer >= 0.3 * total ? 140 : 0;
  const needed = 20 * (sum(celsius) / 12) + extra;
  if (total < needed / 2) return "bare";
  if (total < needed) return "steppe";

  if (coldest >= 18) {
    // So much rain keeps the woods green through a dry season.
    const isWet = total >= 1500 || Math.min(...rain) >= 60;
    return isWet ? "forest" : "savanna";
  }
  // Summers too short for crops: the northern forest, or by the sea just grass.
  if (mild < 4) {
    // High cold plateaus, dry in the shadow of their mountains.
    if (total < 300 && coldest > -25) return "steppe";
    return coldest < -3 && warmest >= 12 ? "forest" : "tundra";
  }
  return "fields";
}
