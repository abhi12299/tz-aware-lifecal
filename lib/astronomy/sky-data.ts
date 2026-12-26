import { unstable_cache } from "next/cache";
import {
  loadComets,
  loadFlybys,
  loadShowers,
  loadStars,
  type SkyData,
} from "./feeds";
import saved from "./snapshot.json";

const HOUR = 3600;
const RETRY_AFTER = 10 * 60_000;

/** The copy in the repository, for when a source cannot be reached. */
const SAVED = saved as unknown as SkyData;

const failedAt = new Map<string, number>();

/**
 * Keeps one list fresh. While a refresh runs, or if it fails, visitors get the
 * last good copy; before there is one, they get the copy in the repository.
 */
function refreshing<Key extends keyof SkyData>(
  key: Key,
  load: () => Promise<SkyData[Key]>,
  hours: number,
): () => Promise<SkyData[Key]> {
  const cached = unstable_cache(load, ["sky", key], {
    revalidate: hours * HOUR,
  });
  return async () => {
    if (Date.now() - (failedAt.get(key) ?? 0) < RETRY_AFTER) return SAVED[key];
    try {
      return await cached();
    } catch (error) {
      failedAt.set(key, Date.now());
      console.warn(`[sky] ${key} not refreshed, using saved copy:`, error);
      return SAVED[key];
    }
  };
}

const sources = {
  starList: refreshing("starList", loadStars, 30 * 24),
  showers: refreshing("showers", loadShowers, 7 * 24),
  comets: refreshing("comets", loadComets, 24),
  flybys: refreshing("flybys", loadFlybys, 12),
};

export async function getSkyData(): Promise<SkyData> {
  const [starList, showers, comets, flybys] = await Promise.all([
    sources.starList(),
    sources.showers(),
    sources.comets(),
    sources.flybys(),
  ]);
  return { starList, showers, comets, flybys };
}
