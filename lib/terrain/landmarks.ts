import type { Place } from "@/lib/astronomy/ephemeris";
import { storedCopy } from "@/lib/stored-copy";
import { reachAt } from "./cities";
import { type Fact, type Facts, gapBetween, loadFacts } from "./landmark-facts";
import { type DrawingName, LANDMARKS } from "./landmark-list";
import saved from "./landmarks.json";
import type { Sight } from "./terrain";

/** The copy in the repository, for when there is no other. */
const SAVED = saved as Facts;
const FRESH = 30 * 24 * 3_600_000;

/**
 * From how many kilometres off it is in the picture. The higher it is, the
 * farther the eye can follow it, and a whole city shares its landmark. A place
 * is only known to a tenth of a degree, so anything less would be a lottery.
 */
function reachOf({ height, rise, ...place }: Fact, isLand?: boolean): number {
  if (isLand)
    return Math.min(110, Math.max(24, 1.4 * Math.sqrt(rise ?? height ?? 0)));
  const sight = 3.57 * Math.sqrt(height ?? 0);
  return Math.max(Math.min(25, Math.max(14, sight)), reachAt(place));
}

/**
 * What can be seen from a place. Two in one city take turns, so both are given,
 * in the same order all over the city.
 * Otherwise it is the nearest for its reach, and a mountain far behind a city
 * gives way to what stands in it.
 */
export function sightsFrom(place: Place, facts: Facts): Sight[] {
  const seen = LANDMARKS.flatMap(
    (mark: { id: string; drawing: DrawingName; isLand?: boolean }) => {
      const fact = facts[mark.id] ?? SAVED[mark.id];
      if (!fact) return [];
      const away = gapBetween(place, fact) / reachOf(fact, mark.isLand);
      return away < 1 ? [{ ...mark, fact, away }] : [];
    },
  );
  const rank = (mark: (typeof seen)[number]) =>
    (mark.isLand ? 1 : 0) + mark.away;
  const first = seen.reduce<(typeof seen)[number] | null>(
    (best, mark) => (best && rank(best) <= rank(mark) ? best : mark),
    null,
  );
  if (!first) return [];
  return seen
    .filter(
      ({ fact, isLand }) =>
        !isLand === !first.isLand &&
        (fact === first.fact ||
          gapBetween(fact, first.fact) < reachAt(first.fact)),
    )
    .map(({ drawing, fact, away, isLand }) => ({
      drawing,
      height: (isLand && fact.rise) || fact.height,
      away,
    }));
}

/** The landmarks around a place. A picture hardly waits for the source. */
export async function getSights(place: Place): Promise<Sight[]> {
  const ids = LANDMARKS.map(({ id }) => id);
  const facts = await storedCopy(["landmarks"], () => loadFacts(ids, SAVED), {
    fresh: FRESH,
    good: Number.POSITIVE_INFINITY,
    patience: 500,
  });
  return sightsFrom(place, facts ?? SAVED);
}
