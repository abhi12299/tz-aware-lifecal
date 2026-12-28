/**
 * Saves which country and region every place on Earth is in to
 * lib/terrain/region-map.ts. It is a grid of a tenth of a degree, since places
 * are not known any better than that. Borders are taken as Natural Earth
 * (public domain) draws them: who runs a place today, not who claims it.
 *
 * A cell on a border can only go to one side. Most people there live in towns,
 * so the biggest town in it decides, and without one the most land does.
 *
 * Downloads 49 MB and takes about a minute. A new version of the data
 * comes out every few years; its number is below.
 *
 * Run with: pnpm refresh-regions
 */

import { writeFileSync } from "node:fs";
import { brotliCompressSync } from "node:zlib";

const SOURCE =
  "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson";

/** Countries whose regions are kept. To add one, add its code here. */
const WITH_REGIONS = ["CN", "FI", "ID", "IN", "LK", "MY", "PH", "TH"];

/** What has a code of its own, though the data has it under another country. */
const OWN_CODE: Record<string, string> = {
  "-99-X14~": "CX",
  "-99-X15~": "CC",
  "FR-GF": "GF",
  "FR-GP": "GP",
  "FR-MQ": "MQ",
  "FR-RE": "RE",
  "FR-YT": "YT",
  "NL-BQ1": "BQ",
  "NL-BQ2": "BQ",
  "NL-BQ3": "BQ",
  "NO-21": "SJ",
};

/** Codes in the data that ISO has changed since, or never had. */
const NEW_CODE: Record<string, string> = {
  "IN-CT": "IN-CG",
  "IN-OR": "IN-OD",
  "IN-TG": "IN-TS",
  "IN-UT": "IN-UK",
  "PH-BCD": "PH-NEC",
  "PH-LAP": "PH-CEB",
  "PH-MDE": "PH-CEB",
  "PH-MNL": "PH-00",
  // Two cities that run themselves have the code of the wrong neighbour.
  "PH-DAV Davao": "PH-DAS",
  "PH-ZAN Zamboanga": "PH-ZAS",
};

/** Kilometres off the coast that still count as the nearest land. */
const OFFSHORE = 25;
const KM_PER_DEGREE = 111.2;

const ROWS = 1801;
const COLUMNS = 3600;
/** Lines on which the land in a cell is measured, from south to north. */
const LINES = 10;

type Point = [longitude: number, latitude: number];
interface Feature<Properties> {
  properties: Properties;
  geometry:
    | { type: "Polygon"; coordinates: Point[][] }
    | { type: "MultiPolygon"; coordinates: Point[][][] };
}
type Province = Feature<{
  iso_a2: string;
  iso_3166_2: string;
  name: string;
  latitude: number;
  longitude: number;
}>;
type Country = Feature<{ ISO_A2_EH: string }>;
interface Town {
  properties: { pop_max: number };
  geometry: { coordinates: Point };
}

async function load<T>(name: string): Promise<T[]> {
  const response = await fetch(`${SOURCE}/${name}.geojson`);
  if (!response.ok) throw new Error(`${name}: status ${response.status}`);
  const { features } = (await response.json()) as { features: T[] };
  return features;
}

const shapesOf = ({ geometry }: Province | Country): Point[][][] =>
  geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;

function isInside(shape: Point[][], x: number, y: number): boolean {
  let inside = false;
  for (const ring of shape)
    for (let i = 1; i < ring.length; i++) {
      const [[x0, y0], [x1, y1]] = [ring[i - 1], ring[i]];
      if (y0 > y !== y1 > y && x < x0 + ((x1 - x0) * (y - y0)) / (y1 - y0))
        inside = !inside;
    }
  return inside;
}

const [provinces, countries, towns] = await Promise.all([
  load<Province>("ne_10m_admin_1_states_provinces"),
  load<Country>("ne_50m_admin_0_countries"),
  load<Town>("ne_10m_populated_places_simple"),
]);

/** Such as "FR" or "IN-GJ". Empty for land that has no code of its own. */
function nameOf({ properties }: Province): string {
  const { iso_a2: country, iso_3166_2: code, latitude, longitude } = properties;
  if (OWN_CODE[code]) return OWN_CODE[code];
  // Åland has a code as a country too, but its holidays are Finland's.
  if (country === "AX") return "FI-01";
  if (country === "-1") {
    // A base or a lease. The coarser map may say whose land it is on.
    const host = countries.find((other) =>
      shapesOf(other).some((shape) => isInside(shape, longitude, latitude)),
    )?.properties.ISO_A2_EH;
    return host && host !== "-99" ? host : "";
  }
  // Codes that end in "~" are made up, for what is not in the ISO list.
  if (!WITH_REGIONS.includes(country) || code.endsWith("~")) return country;
  return NEW_CODE[`${code} ${properties.name}`] ?? NEW_CODE[code] ?? code;
}

/** 0 is the sea, and 1 is land without a code. */
const names = ["", ""];
const areas = provinces.map((province) => {
  const name = nameOf(province);
  let id = name ? names.indexOf(name) : 1;
  if (id < 0) id = names.push(name) - 1;
  return { id, shapes: shapesOf(province) };
});

/** Where a coordinate is on the grid. The middle of a cell ends in .5. */
const across = (longitude: number) => (longitude + 180) * 10 + 0.5;
const up = (latitude: number) => (latitude + 90) * 10 + 0.5;
const cellAt = (row: number, column: number) =>
  row * COLUMNS + ((column + COLUMNS) % COLUMNS);
const cellOf = (longitude: number, latitude: number) =>
  cellAt(Math.floor(up(latitude)), Math.floor(across(longitude)));

/** Where the borders cross each line, by the shape that they are of. */
type Crossing = { line: number; shape: number; x: number; id: number };
const crossings = Array.from({ length: ROWS }, (): Crossing[] => []);
/** Points along the borders and coasts in each cell, and whose they are. */
const edges = new Map<number, { x: number; y: number; id: number }[]>();

let shape = 0;
for (const { id, shapes } of areas)
  for (const rings of shapes) {
    shape++;
    for (const ring of rings)
      for (let i = 1; i < ring.length; i++) {
        const [[x0, y0], [x1, y1]] = [ring[i - 1], ring[i]];
        const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.02) || 1;
        for (let step = 0; step < steps; step++) {
          const x = x0 + ((x1 - x0) * step) / steps;
          const y = y0 + ((y1 - y0) * step) / steps;
          const cell = cellOf(x, y);
          const there = edges.get(cell);
          if (there) there.push({ x, y, id });
          else edges.set(cell, [{ x, y, id }]);
        }
        const [from, to] = [y0, y1].map((y) => up(y) * LINES - 0.5);
        const last = Math.ceil(Math.max(from, to));
        for (let line = Math.ceil(Math.min(from, to)); line < last; line++)
          crossings[Math.floor(line / LINES)]?.push({
            line,
            shape,
            x: across(x0 + ((x1 - x0) * (line - from)) / (to - from)),
            id,
          });
      }
  }

/** The biggest town in each cell with a border, and whose it is. */
const biggest = new Map<number, { people: number; id: number }>();
for (const { properties, geometry } of towns) {
  const people = properties.pop_max;
  const [x, y] = geometry.coordinates;
  const cell = cellOf(x, y);
  const sides = new Set(edges.get(cell)?.map(({ id }) => id));
  if (sides.size < 2 || people <= (biggest.get(cell)?.people ?? 0)) continue;
  const home = areas.find(
    ({ id, shapes }) =>
      sides.has(id) && shapes.some((shape) => isInside(shape, x, y)),
  );
  if (home) biggest.set(cell, { people, id: home.id });
}

/** Gives each cell with land in it to one side. */
const grid = new Uint16Array(ROWS * COLUMNS);
for (const [row, found] of crossings.entries()) {
  const land = new Map<number, Float64Array>();
  const add = (id: number, column: number, width: number) => {
    let sizes = land.get(id);
    if (!sizes) {
      sizes = new Float64Array(COLUMNS);
      land.set(id, sizes);
    }
    sizes[column % COLUMNS] += width;
  };
  found.sort((a, b) => a.line - b.line || a.shape - b.shape || a.x - b.x);
  for (let i = 0; i < found.length; i += 2) {
    const [{ x: from, id }, { x: to }] = [found[i], found[i + 1]];
    for (let column = Math.floor(from); column < to; column++)
      add(id, column, Math.min(to, column + 1) - Math.max(from, column));
  }
  // An islet can lie between two lines. Next to anything else it is nothing.
  for (let column = 0; column < COLUMNS; column++)
    for (const { id } of edges.get(cellAt(row, column)) ?? [])
      add(id, column, 1e-6);
  const most = new Float64Array(COLUMNS);
  for (const [id, sizes] of land)
    for (let column = 0; column < COLUMNS; column++)
      if (sizes[column] > most[column]) {
        most[column] = sizes[column];
        const cell = cellAt(row, column);
        grid[cell] = biggest.get(cell)?.id ?? id;
      }
}

/** Gives the sea along a coast to the nearest land. */
const reached = grid.slice();
const rowsOut = Math.ceil((OFFSHORE / KM_PER_DEGREE) * 10);
for (let row = 0; row < ROWS; row++) {
  const latitude = row / 10 - 90;
  // Degrees of longitude get narrow toward the poles.
  const narrow = Math.max(0.02, Math.cos((latitude * Math.PI) / 180));
  const columnsOut = Math.ceil(rowsOut / narrow);
  for (let column = 0; column < COLUMNS; column++) {
    const cell = cellAt(row, column);
    if (grid[cell]) continue;
    const longitude = column / 10 - 180;
    let nearest = OFFSHORE / KM_PER_DEGREE;
    for (let north = -rowsOut; north <= rowsOut; north++)
      for (let east = -columnsOut; east <= columnsOut; east++)
        for (const { x, y, id } of edges.get(
          cellAt(row + north, column + east),
        ) ?? []) {
          const aside = ((x - longitude + 540) % 360) - 180;
          const away = Math.hypot(aside * narrow, y - latitude);
          if (away >= nearest) continue;
          nearest = away;
          reached[cell] = id;
        }
  }
}

/**
 * Packs the grid. Each row is a list of runs, and most of them start close to
 * where the same one started in the row below, so only the shift is written.
 */
type Run = { start: number; id: number };
const NEAR = 64;
const runs: number[] = [];
const shifts: number[] = [];
const starts: number[] = [];
const ids: number[] = [];
/** The names in the order in which they come up, which packs best. */
const order: number[] = [];
let below: Run[] = [];
for (let row = 0; row < ROWS; row++) {
  const current: Run[] = [];
  for (let start = 0; start < COLUMNS; start++) {
    const found = reached[cellAt(row, start)];
    if (start && found === reached[cellAt(row, start - 1)]) continue;
    const name = names[found];
    let id = order.findIndex((known) => names[known] === name);
    if (id < 0) id = order.push(names.indexOf(name)) - 1;
    if (current.at(-1)?.id !== id) current.push({ start, id });
  }
  runs.push(current.length);
  let next = 0;
  let last = 0;
  for (const { start, id } of current) {
    const same = below.findIndex(
      (run, i) =>
        i >= next && run.id === id && Math.abs(run.start - start) < NEAR,
    );
    if (same < 0) {
      runs.push(0);
      starts.push(start - last);
      ids.push(id);
    } else {
      runs.push(same - next + 1);
      const shift = start - below[same].start;
      shifts.push(shift < 0 ? -2 * shift - 1 : 2 * shift);
      next = same + 1;
    }
    last = start;
  }
  below = current;
}

/** Seven bits to a byte, the lowest first. The eighth says that more follow. */
const bytesOf = (values: number[]) =>
  Buffer.from(
    values.flatMap((value) =>
      value < 128 ? [value] : [(value & 127) | 128, value >> 7],
    ),
  );
const pack = (values: number[]) =>
  JSON.stringify(brotliCompressSync(bytesOf(values)).toString("base64"));

const text = `// Generated by scripts/refresh-regions.mts. Do not edit by hand.
// From Natural Earth (public domain). See region.ts for how to read it. It is
// too big for the browser, so nothing but region.ts may import its values.

/** Countries, and regions where they are kept, by their ISO 3166 codes. */
export const NAMES = [
${order.map((id) => `  ${JSON.stringify(names[id])},\n`).join("")}] as const;

/** For each row the number of runs, and for each run which one it follows. */
export const RUNS =
  ${pack(runs)};

/** How far a run starts from the one that it follows. */
export const SHIFTS =
  ${pack(shifts)};

/** Where a run starts that follows none, counted from the run before it. */
export const STARTS =
  ${pack(starts)};

/** The name of a run that follows none. */
export const IDS =
  ${pack(ids)};
`;
writeFileSync(new URL("../lib/terrain/region-map.ts", import.meta.url), text);
const regions = order.filter((id) => names[id].includes("-")).length;
console.log(
  `${order.length - 1 - regions} countries, ${regions} regions, ${Math.round(text.length / 1000)} KB`,
);
