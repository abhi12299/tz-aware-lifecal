import { storedCopy } from "@/lib/stored-copy";
import {
  loadComets,
  loadFlybys,
  loadShowers,
  loadStars,
  type SkyData,
} from "./feeds";
import saved from "./snapshot.json";

const HOUR = 3_600_000;

/** The copy in the repository, for when there is no other. */
const SAVED = saved as unknown as SkyData;

/**
 * The lists of stars, meteor showers, comets and asteroids. They change slowly,
 * so the last copy will do while a new one is fetched, however old it is.
 * Before there is one, this waits up to `patience` milliseconds and then takes
 * the copy in the repository.
 */
export async function getSkyData(patience: number): Promise<SkyData> {
  const list = async <Key extends keyof SkyData>(
    key: Key,
    load: () => Promise<SkyData[Key]>,
    hours: number,
  ): Promise<SkyData[Key]> =>
    (await storedCopy(["sky", key], load, {
      fresh: hours * HOUR,
      good: Number.POSITIVE_INFINITY,
      patience,
    })) ?? SAVED[key];

  const [starList, showers, comets, flybys] = await Promise.all([
    list("starList", loadStars, 30 * 24),
    list("showers", loadShowers, 7 * 24),
    list("comets", loadComets, 24),
    list("flybys", loadFlybys, 12),
  ]);
  return { starList, showers, comets, flybys };
}
