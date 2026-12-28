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

/** Metres above the sea at each place. The sea itself is exactly 0. */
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
  return spots.map(([x, y], i) => {
    const tile = tiles.get(names[i]) as Uint8Array;
    const [px, py] = [x, y].map((value) => Math.floor((value % 1) * SIZE));
    const at = (py * SIZE + px) * 3;
    const height = tile[at] * 256 + tile[at + 1] + tile[at + 2] / 256 - 32768;
    // The map goes on below the water.
    return height <= 0 ? 0 : Math.round(height);
  });
}
