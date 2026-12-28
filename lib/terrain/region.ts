import { brotliDecompressSync } from "node:zlib";
import type { Place } from "@/lib/astronomy/ephemeris";
import { CELLS, IDS, NAMES, RUNS, SHIFTS, STARTS } from "./region-map";

/**
 * For the server only: no browser needs the map, and it is big. The designs run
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
/** A cell on the border of a region is kept in so many parts each way. */
const PARTS = 5;

interface Runs {
  /** Where each row begins in the two lists below, from the south pole up. */
  rows: Uint32Array;
  /** The column that a run starts at. It goes on to the next one. */
  starts: Uint16Array;
  ids: Uint16Array;
}

/** A reader for one of the lists in the map, number by number. */
function reader(packed: string): (() => number) & { isDone: () => boolean } {
  const bytes = brotliDecompressSync(Buffer.from(packed, "base64"));
  let at = 0;
  const next = () => {
    const low = bytes[at++];
    return low < 128 ? low : (low & 127) | (bytes[at++] << 7);
  };
  return Object.assign(next, { isDone: () => at >= bytes.length });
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

/** Who has each part of a cell, from its south-west corner. */
function unpackCells(): Map<number, Uint16Array> {
  const cells = new Map<number, Uint16Array>();
  const next = reader(CELLS);
  let cell = 0;
  let recent: number[] = [];
  while (!next.isDone()) {
    cell += next() * 16_384 + next();
    const parts = new Uint16Array(PARTS * PARTS);
    for (let i = 0; i < parts.length; ) {
      const end = i + next();
      const at = next();
      const id = at < recent.length ? recent[at] : next();
      recent = [id, ...recent.filter((one) => one !== id)].slice(0, 6);
      parts.fill(id, i, end);
      i = end;
    }
    cells.set(cell, parts);
  }
  return cells;
}

let map: Runs | undefined;
let borders: Map<number, Uint16Array> | undefined;

/** Which row or column something is in, and which part of it, from 0 to 4. */
function placeIn(tenths: number): [cell: number, part: number] {
  const cell = Math.round(tenths);
  const part = Math.floor((tenths - cell + 0.5) * PARTS);
  return [cell, Math.min(PARTS - 1, Math.max(0, part))];
}

/**
 * The country and region that a place is in, or that it is off the coast of, up
 * to about 25 km out. Places are taken to the nearest tenth of a degree, and on
 * the border of a region to a fiftieth, so within about a kilometre of one it can
 * be the other side.
 *
 * Borders are as Natural Earth draws them, by who runs a place today, and those
 * between the states of India as DataMeet does (CC BY 2.5 IN). Null far
 * out at sea, and also on land that has no ISO code there, such as Northern
 * Cyprus and Somaliland.
 */
export function regionAt({ latitude, longitude }: Place): Area | null {
  map ??= unpack();
  borders ??= unpackCells();
  const [north, up] = placeIn(latitude * 10);
  const [east, along] = placeIn(longitude * 10);
  const row = north + 900;
  const column = (east + 1800 + COLUMNS) % COLUMNS;
  const parts = borders.get(row * COLUMNS + column);
  if (parts) return areaOf(parts[up * PARTS + along]);
  let [low, high] = [map.rows[row], map.rows[row + 1] - 1];
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (map.starts[middle] <= column) low = middle;
    else high = middle - 1;
  }
  return areaOf(map.ids[low]);
}

/** How far over the line a place may seem to be, in parts of a cell. */
const OVER = 2;

/**
 * The region of a place whose country is known, such as from its clock. Right by
 * a border the map can have it on the other side, and then the nearest region of
 * its own country counts. Null abroad, and where no regions are kept.
 */
export function regionIn(country: string, place: Place): Region | null {
  const { latitude, longitude } = place;
  const around: [away: number, north: number, east: number][] = [];
  for (let north = -OVER; north <= OVER; north++)
    for (let east = -OVER; east <= OVER; east++)
      around.push([Math.hypot(north, east), north, east]);
  const step = 0.1 / PARTS;
  for (const [, north, east] of around.sort(([a], [b]) => a - b)) {
    const area = regionAt({
      latitude: Math.min(90, Math.max(-90, latitude + north * step)),
      longitude: longitude + east * step,
    });
    if (area?.country === country) return area.region;
  }
  return null;
}

function areaOf(id: number): Area | null {
  const name = NAMES[id];
  if (!name) return null;
  return {
    country: name.slice(0, 2),
    region: name.includes("-") ? (name as Region) : null,
  };
}
