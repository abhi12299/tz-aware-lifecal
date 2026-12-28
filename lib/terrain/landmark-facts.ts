import type { Place } from "@/lib/astronomy/ephemeris";

const SOURCE = "https://query.wikidata.org/sparql";
const TIMEOUT = 20_000;
/** Kilometres. What moves farther than this from the saved copy is a mistake. */
const SLIP = 5;

/** What is known about a landmark. */
export interface Fact extends Place {
  /** Metres from its foot to its top, or null if nobody has noted it. */
  height: number | null;
  /** Metres that a mountain stands above the land around it, or the sea. */
  rise: number | null;
}
/** By the id at Wikidata. */
export type Facts = Record<string, Fact>;

type Answer = Record<string, { value: string } | undefined>[];

/** Kilometres between two places that are not far apart. */
export function gapBetween(a: Place, b: Place): number {
  const east = ((a.longitude - b.longitude + 540) % 360) - 180;
  return Math.hypot(
    (a.latitude - b.latitude) * 111,
    east * 111 * Math.cos((a.latitude * Math.PI) / 180),
  );
}

/** Checks the rows of an answer and puts them together by landmark. */
export function readFacts(rows: Answer, ids: string[], saved: Facts): Facts {
  const facts: Facts = {};
  for (const row of rows) {
    const id = row.item?.value.split("/").pop() ?? "";
    const point = row.where?.value.match(/^Point\((\S+) (\S+)\)$/);
    if (!ids.includes(id) || !point) continue;
    const [longitude, latitude] = point.slice(1).map(Number);
    if (!(Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180)) continue;
    const old = saved[id];
    if (old && gapBetween(old, { latitude, longitude }) > SLIP) continue;
    // Some have a height for each part, so the highest is that of the whole.
    const most = (key: string, before: number | null = null) => {
      const value = Number(row[key]?.value);
      return value > 0 ? Math.max(value, before ?? 0) : before;
    };
    const before = facts[id];
    facts[id] = {
      latitude,
      longitude,
      height: most("height", before?.height),
      rise: most("rise") ?? before?.rise ?? most("level"),
    };
  }
  if (Object.keys(facts).length < ids.length * 0.8)
    throw new Error("landmarks missing");
  return facts;
}

/**
 * Where all the landmarks stand and how tall they are, asked for in one go. It
 * is the same question whoever is looking, so the source never learns where
 * anybody is.
 */
export async function loadFacts(ids: string[], saved: Facts): Promise<Facts> {
  const query = `SELECT ?item ?where ?height ?rise ?level WHERE {
    VALUES ?item { ${ids.map((id) => `wd:${id}`).join(" ")} }
    ?item wdt:P625 ?where.
    OPTIONAL { ?item p:P2048/psn:P2048/wikibase:quantityAmount ?height }
    OPTIONAL { ?item p:P2660/psn:P2660/wikibase:quantityAmount ?rise }
    OPTIONAL { ?item p:P2044/psn:P2044/wikibase:quantityAmount ?level }
  }`;
  const response = await fetch(SOURCE, {
    method: "POST",
    cache: "no-store",
    headers: {
      Accept: "application/sparql-results+json",
      "User-Agent": "landmark-lookup/1.0",
    },
    body: new URLSearchParams({ query }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!response.ok) throw new Error(`status ${response.status}`);
  return readFacts((await response.json()).results.bindings, ids, saved);
}
