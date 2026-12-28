import { brotliDecompressSync } from "node:zlib";
import type { Place } from "@/lib/astronomy/ephemeris";
import { IDS, NAMES, RUNS, SHIFTS, STARTS } from "./region-map";

/**
 * For the server only: the map is 50 KB that no browser needs. The designs run
 * in the browser too, so they may take types from here but nothing else.
 */

type Name = (typeof NAMES)[number];
/** The ISO 3166-2 code of a region, such as "IN-GJ". */
export type Region = Extract<Name, `${string}-${string}`>;

export interface Area {
  /** The ISO 3166-1 code, such as "IN". */
  country: string;
  /** Null where the map has none, as in most countries. */
  region: Region | null;
}

const ROWS = 1801;
const COLUMNS = 3600;

interface Runs {
  /** Where each row begins in the two lists below, from the south pole up. */
  rows: Uint32Array;
  /** The column that a run starts at. It goes on to the next one. */
  starts: Uint16Array;
  ids: Uint16Array;
}

/** A reader for one of the lists in the map, number by number. */
function reader(packed: string): () => number {
  const bytes = brotliDecompressSync(Buffer.from(packed, "base64"));
  let at = 0;
  return () => {
    const low = bytes[at++];
    return low < 128 ? low : (low & 127) | (bytes[at++] << 7);
  };
}

/** Turns the map back into runs. See scripts/refresh-regions.mts. */
function unpack(): Runs {
  const [nextRun, nextShift, nextStart, nextId] = [
    RUNS,
    SHIFTS,
    STARTS,
    IDS,
  ].map(reader);
  const rows = new Uint32Array(ROWS + 1);
  const starts: number[] = [];
  const ids: number[] = [];
  let below = 0;
  for (let row = 0; row < ROWS; row++) {
    let last = 0;
    for (let left = nextRun(); left > 0; left--) {
      const ahead = nextRun();
      if (ahead) {
        below += ahead;
        const shift = nextShift();
        last = starts[below - 1] + (shift % 2 ? -(shift + 1) : shift) / 2;
        ids.push(ids[below - 1]);
      } else {
        last += nextStart();
        ids.push(nextId());
      }
      starts.push(last);
    }
    below = rows[row];
    rows[row + 1] = starts.length;
  }
  return { rows, starts: Uint16Array.from(starts), ids: Uint16Array.from(ids) };
}

let map: Runs | undefined;

/**
 * The country and region that a place is in, or that it is off the coast of, up
 * to about 25 km out. Places are taken to the nearest tenth of a degree, so
 * right by a border it can be the other side.
 *
 * Borders are as Natural Earth draws them, by who runs a place today. Null far
 * out at sea, and also on land that has no ISO code there, such as Northern
 * Cyprus and Somaliland.
 */
export function regionAt({ latitude, longitude }: Place): Area | null {
  map ??= unpack();
  const row = Math.round(latitude * 10) + 900;
  const column = (Math.round(longitude * 10) + 1800) % COLUMNS;
  let [low, high] = [map.rows[row], map.rows[row + 1] - 1];
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (map.starts[middle] <= column) low = middle;
    else high = middle - 1;
  }
  const name = NAMES[map.ids[low]];
  if (!name) return null;
  return {
    country: name.slice(0, 2),
    region: name.includes("-") ? (name as Region) : null,
  };
}
