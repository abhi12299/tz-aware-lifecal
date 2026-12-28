/**
 * Saves which country and region every place on Earth is in to
 * lib/terrain/region-map.ts. It is a grid of a tenth of a degree. Borders are
 * taken as Natural Earth (public domain) draws them: who runs a place today, not
 * who claims it.
 *
 * A cell on a border goes to one side. Most people there live in towns, so the
 * biggest town in it decides, and without one the most land does. But a cell is
 * about 11 km wide, and one half of a city can lie across the border. So the
 * cells on the border of a region are kept a second time, in 25 parts. Between
 * the states of India the borders are those of DataMeet (CC BY 2.5 IN), because
 * Natural Earth is up to 3 km off beside Delhi.
 *
 * Downloads 95 MB and takes about a minute. A new version of the data
 * comes out every few years; its number is below.
 *
 * Run with: pnpm refresh-regions
 */

import { writeFileSync } from "node:fs";
import { brotliCompressSync } from "node:zlib";

const SOURCE =
  "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson";

/** The states of India from DataMeet, as geoBoundaries hands them out. */
const INDIA =
  "https://www.geoboundaries.org/data/snapshots/1c423398df24ddf6e730b116567d2181c9782778d0459c3f3b76ca2f9f12b6bc/gbOpen/IND/ADM1/geoBoundaries-IND-ADM1.geojson";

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
  "IN-DD": "IN-DH",
  "IN-MA": "IN-MZ",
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
/** A cell on the border of a region is kept in so many parts each way. */
const PARTS = 5;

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

type State = Feature<{ shapeISO: string }>;

async function load<T>(name: string): Promise<T[]> {
  const url = name.startsWith("https:") ? name : `${SOURCE}/${name}.geojson`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${name}: status ${response.status}`);
  const { features } = (await response.json()) as { features: T[] };
  return features;
}

const shapesOf = ({ geometry }: Province | Country | State): Point[][][] =>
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

const [provinces, countries, towns, states] = await Promise.all([
  load<Province>("ne_10m_admin_1_states_provinces"),
  load<Country>("ne_50m_admin_0_countries"),
  load<Town>("ne_10m_populated_places_simple"),
  load<State>(INDIA),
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

/** The states of India once more, by the borders that are more exact there. */
const inIndia = states.map((state) => {
  const code = state.properties.shapeISO;
  const id = names.indexOf(NEW_CODE[code] ?? code);
  if (id < 0) throw new Error(`no region ${code}`);
  return { id, shapes: shapesOf(state) };
});

/** The cells that lie on the border of a region, in no order. */
const isRegion = (id: number) => names[id].includes("-");
const split = new Set<number>();
for (const [cell, there] of edges) {
  const sides = new Set(there.map(({ id }) => id));
  if (sides.size > 1 && [...sides].some(isRegion)) split.add(cell);
}
const sidesInIndia = new Map<number, number>();
for (const { id, shapes } of inIndia)
  for (const [x, y] of shapes.flat(2)) {
    const cell = cellOf(x, y);
    const other = sidesInIndia.get(cell);
    if (other === undefined) sidesInIndia.set(cell, id);
    else if (other !== id) split.add(cell);
  }

/** Who has the middle of each part of those cells. */
const partsBy = (all: typeof areas) => {
  const found = new Map<number, Uint16Array>();
  for (const { id, shapes } of all)
    for (const rings of shapes) {
      const lines = new Map<number, number[]>();
      for (const ring of rings)
        for (let i = 1; i < ring.length; i++) {
          const [[x0, y0], [x1, y1]] = [ring[i - 1], ring[i]];
          const [from, to] = [y0, y1].map((y) => up(y) * PARTS - 0.5);
          const last = Math.ceil(Math.max(from, to));
          for (let line = Math.ceil(Math.min(from, to)); line < last; line++) {
            const x = across(x0 + ((x1 - x0) * (line - from)) / (to - from));
            const there = lines.get(line);
            if (there) there.push(x * PARTS - 0.5);
            else lines.set(line, [x * PARTS - 0.5]);
          }
        }
      for (const [line, ends] of lines) {
        ends.sort((a, b) => a - b);
        const row = Math.floor(line / PARTS);
        for (let i = 0; i < ends.length; i += 2)
          for (let part = Math.ceil(ends[i]); part < ends[i + 1]; part++) {
            const cell = cellAt(row, Math.floor(part / PARTS));
            if (!split.has(cell)) continue;
            let parts = found.get(cell);
            if (!parts) {
              parts = new Uint16Array(PARTS * PARTS);
              found.set(cell, parts);
            }
            parts[(line % PARTS) * PARTS + (part % PARTS)] = id;
          }
      }
    }
  return found;
};
const everywhere = partsBy(areas);
const states25 = partsBy(inIndia);
const isIndia = (id: number) => names[id].startsWith("IN");

/** Only cells in which some part is not on the side that the whole cell is. */
const fine: [cell: number, parts: number[]][] = [];
for (const cell of [...split].sort((a, b) => a - b)) {
  const whole = everywhere.get(cell);
  if (!whole) continue;
  const state = states25.get(cell);
  const known = [...whole].map((id, i) => (isIndia(id) && state?.[i]) || id);
  // The sea and the land without a code go to the nearest part beside them.
  const parts = known.map((id, i) => {
    if (id > 1) return id;
    const away = known.map((other, j) =>
      other > 1
        ? Math.hypot(
            (i % PARTS) - (j % PARTS),
            Math.floor(i / PARTS) - Math.floor(j / PARTS),
          )
        : Number.POSITIVE_INFINITY,
    );
    const nearest = away.indexOf(Math.min(...away));
    return known[nearest];
  });
  if (parts.some((id) => id !== grid[cell])) fine.push([cell, parts]);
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

/**
 * The cells in parts: how far each is from the one before, and then who has its
 * parts, as runs from the south-west corner. The name of a run is its place in
 * the list of the names that the cell before used, or a new one after that.
 */
const cells: number[] = [];
const orderOf = (id: number) => {
  const name = names[id];
  const known = order.findIndex((one) => names[one] === name);
  return known < 0 ? order.push(id) - 1 : known;
};
let before = 0;
let recent: number[] = [];
for (const [cell, parts] of fine) {
  const gap = cell - before;
  before = cell;
  cells.push(Math.floor(gap / 16_384), gap % 16_384);
  for (let i = 0; i < parts.length; ) {
    let end = i + 1;
    while (end < parts.length && parts[end] === parts[i]) end++;
    const id = orderOf(parts[i]);
    const at = recent.indexOf(id);
    cells.push(end - i, at < 0 ? recent.length : at);
    if (at < 0) cells.push(id);
    recent = [id, ...recent.filter((one) => one !== id)].slice(0, 6);
    i = end;
  }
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
// From Natural Earth (public domain) and, between the states of India, DataMeet
// (CC BY 2.5 IN). See region.ts for how to read it. It is too big for the
// browser, so nothing but region.ts may import its values.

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

/** The cells on the borders of regions, in parts. */
export const CELLS =
  ${pack(cells)};
`;
writeFileSync(new URL("../lib/terrain/region-map.ts", import.meta.url), text);
const regions = order.filter((id) => names[id].includes("-")).length;
console.log(
  `${order.length - 1 - regions} countries, ${regions} regions, ${fine.length} cells in parts, ${Math.round(text.length / 1000)} KB`,
);
