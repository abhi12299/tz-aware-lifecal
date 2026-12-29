import sharp from "sharp";
import type { Place } from "@/lib/astronomy/ephemeris";

/**
 * Heights of the whole Earth as pictures, from the Terrain Tiles in the open
 * data of AWS. At this zoom a dot is about 300 m across and a tile 78 km at the
 * equator, so one place needs one to four of them.
 */
const SOURCE = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium";
const ZOOM = 9;
const SIZE = 256;
const TIMEOUT = 10_000;

/**
 * Which dots are water, from the Copernicus DEM in the same open data. A file
 * covers one degree each way and is about 40 kB.
 */
const WATER = "https://copernicus-dem-90m.s3.amazonaws.com";
/** What the open sea is marked with. Lakes and rivers have marks of their own. */
const OCEAN = 1;

interface Water {
  marks: Uint8Array;
  width: number;
  height: number;
}

/** Where a place is on the map of the world, counted in tiles. */
function onMap({ latitude, longitude }: Place): [x: number, y: number] {
  const tiles = 2 ** ZOOM;
  const lean = Math.asinh(Math.tan((latitude * Math.PI) / 180));
  return [
    (((longitude + 180) / 360) * tiles + tiles) % tiles,
    ((1 - lean / Math.PI) / 2) * tiles,
  ];
}

async function loadTile(name: string): Promise<Uint8Array> {
  const response = await fetch(`${SOURCE}/${ZOOM}/${name}.png`, {
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!response.ok) throw new Error(`status ${response.status}`);
  const { data, info } = await sharp(await response.arrayBuffer())
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (info.width !== SIZE || info.channels !== 3) throw new Error("odd tile");
  return data;
}

/** The square degree that a place is in, named by its south-west corner. */
function squareOf({
  latitude,
  longitude,
}: Place): [south: number, west: number] {
  return [
    Math.min(89, Math.floor(latitude)),
    Math.floor(((longitude + 540) % 360) - 180),
  ];
}

/** The water in a square degree. Null for one without land, which has no file. */
async function loadWater(south: number, west: number): Promise<Water | null> {
  const degrees = (value: number, length: number) =>
    String(Math.abs(value)).padStart(length, "0");
  const name = `Copernicus_DSM_COG_30_${south < 0 ? "S" : "N"}${degrees(south, 2)}_00_${west < 0 ? "W" : "E"}${degrees(west, 3)}_00`;
  const response = await fetch(
    `${WATER}/${name}_DEM/AUXFILES/${name}_WBM.tif`,
    { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT) },
  );
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`status ${response.status}`);
  const { data, info } = await sharp(await response.arrayBuffer())
    .extractChannel(0)
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (info.channels !== 1) throw new Error("odd water map");
  return { marks: data, width: info.width, height: info.height };
}

/** Whether a place is out on the open sea. */
function isOcean(
  water: Water | null,
  [south, west]: [number, number],
  { latitude, longitude }: Place,
): boolean {
  if (!water) return true;
  const { marks, width, height } = water;
  // The first dot of a file sits right on its north-west corner.
  const east = (((longitude - west) % 360) + 360) % 360;
  const column = Math.min(width - 1, Math.round(east * width));
  const row = Math.min(
    height - 1,
    Math.max(0, Math.round((south + 1 - latitude) * height)),
  );
  return marks[row * width + column] === OCEAN;
}

/**
 * Metres above the sea at each place. The sea itself is exactly 0, and land
 * that lies lower than the sea is below 0, as by the Caspian.
 */
export async function heightsFromTiles(places: Place[]): Promise<number[]> {
  const spots = places.map(onMap);
  // The map ends short of the poles.
  if (spots.some(([, y]) => !(y >= 0 && y < 2 ** ZOOM)))
    throw new Error("off the map");
  const names = spots.map(([x, y]) => `${Math.floor(x)}/${Math.floor(y)}`);
  const tiles = new Map(
    await Promise.all(
      [...new Set(names)].map(
        async (name) => [name, await loadTile(name)] as const,
      ),
    ),
  );
  const heights = spots.map(([x, y], i) => {
    const tile = tiles.get(names[i]) as Uint8Array;
    const [px, py] = [x, y].map((value) => Math.floor((value % 1) * SIZE));
    const at = (py * SIZE + px) * 3;
    return tile[at] * 256 + tile[at + 1] + tile[at + 2] / 256 - 32768;
  });
  // The map goes on below the water, so a height at or under 0 can be the sea
  // floor or low land. Only those places need the map of the water.
  const squares = places.map(squareOf);
  const low = squares.filter((_, i) => heights[i] <= 0);
  const waters = new Map(
    await Promise.all(
      [...new Set(low.map(String))].map(async (key) => {
        const [south, west] = key.split(",").map(Number);
        return [key, await loadWater(south, west)] as const;
      }),
    ),
  );
  return heights.map((height, i) => {
    if (height > 0) return Math.round(height);
    const water = waters.get(String(squares[i])) ?? null;
    return isOcean(water, squares[i], places[i])
      ? 0
      : Math.min(-1, Math.round(height));
  });
}
