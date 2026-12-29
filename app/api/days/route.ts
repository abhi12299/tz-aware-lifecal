import { deflateSync } from "node:zlib";
import sharp from "sharp";
import type { SkyData } from "@/lib/astronomy/feeds";
import { getSkyData } from "@/lib/astronomy/sky-data";
import {
  dateInTimezone,
  minutesInTimezone,
  momentInTimezone,
  parseCalendarDate,
  parseClock,
} from "@/lib/calendar/date";
import { resolvePlace } from "@/lib/calendar/location";
import { resolveTimezone } from "@/lib/calendar/timezone";
import {
  coatsOf,
  DEFAULT_DESIGN,
  DESIGN_IDS,
  isDesignId,
  isInNeedOf,
  renderDesign,
} from "@/lib/designs";
import { readCoats } from "@/lib/designs/cat/coats-file";
import { FESTIVE } from "@/lib/designs/occasion/festive";
import { packPicturesWith } from "@/lib/designs/png";
import { getFestivals } from "@/lib/occasions/festivals-data";
import { isScene, withScene } from "@/lib/terrain/terrain";
import { getTerrain } from "@/lib/terrain/terrain-data";
import { getForecast, isInForecast } from "@/lib/weather/forecast-data";

const MAX_SIZE = 3000;

// The lightest packing already takes away nine tenths.
packPicturesWith((raw) => deflateSync(raw, { level: 1 }));

/** Milliseconds to wait for the sky lists. There is a copy to fall back on. */
const PATIENCE = 500;

/** For the designs that do not look at the sky. */
const NO_SKY: SkyData = {
  starList: { stars: [], figures: [] },
  showers: [],
  comets: [],
  flybys: [],
};

/**
 * The image depends on the date, timezone and location of whoever asks, none of
 * which are in the link. A shared cache would hand one person's day to another.
 */
const HEADERS = { "Cache-Control": "private, no-store" };

function badRequest(error: string) {
  return Response.json({ error }, { status: 400 });
}

/**
 * The picture's size in pixels. A shortcut can only ask the phone for its
 * screen in points, sent as `screen=393x852`, and iPhones draw three pixels to
 * a point. A phone lying on its side reports the two numbers swapped.
 */
function readSize(params: URLSearchParams): [number, number] | null {
  const screen = params.get("screen")?.split("x").map(Number.parseFloat);
  if (screen?.length === 2 && screen.every((side) => side > 0)) {
    const [width, height] = screen.sort((a, b) => a - b);
    const scale = width < 640 ? 3 : 1;
    return [Math.round(width * scale), Math.round(height * scale)];
  }
  const width = params.get("width");
  const height = params.get("height");
  return width && height
    ? [Number.parseInt(width, 10), Number.parseInt(height, 10)]
    : null;
}

export async function GET(request: Request) {
  const startedAt = Date.now();
  const { searchParams } = new URL(request.url);

  const size = readSize(searchParams);
  if (!size) {
    return badRequest("width and height query parameters are required");
  }

  const [width, height] = size;
  const isValidSize = (size: number) => size > 0 && size <= MAX_SIZE;
  if (!isValidSize(width) || !isValidSize(height)) {
    return badRequest(
      `width and height must be positive integers up to ${MAX_SIZE}`,
    );
  }

  const design = searchParams.get("design") ?? DEFAULT_DESIGN;
  if (!isDesignId(design)) {
    return badRequest(`design must be one of: ${DESIGN_IDS.join(", ")}`);
  }

  const timezone = resolveTimezone(request, searchParams.get("tz"));
  const dateParam = searchParams.get("date");
  const date = dateParam
    ? parseCalendarDate(dateParam)
    : dateInTimezone(timezone);
  if (!date) {
    return badRequest("date must be a real date written as YYYY-MM-DD");
  }

  const timeParam = searchParams.get("time");
  const minutes = timeParam
    ? parseClock(timeParam)
    : minutesInTimezone(timezone, new Date());
  if (minutes === null) {
    return badRequest("time must be written as HH:MM, from 00:00 to 23:59");
  }

  const animated = searchParams.get("format") === "svg";
  console.log(
    `[days] design=${design} tz=${timezone} width=${width} height=${height} svg=${animated}`,
  );

  const place = resolvePlace(request, searchParams, timezone);
  const now = momentInTimezone(date, minutes, timezone);
  // Only what the design shows, and the forecast only reaches so far.
  const hasLand = isInNeedOf(design, "land");
  const [sky, forecast, found, kept] = await Promise.all([
    isInNeedOf(design, "stars") ? getSkyData(PATIENCE) : NO_SKY,
    isInNeedOf(design, "weather") && isInForecast(now)
      ? getForecast(place)
      : null,
    hasLand ? getTerrain(place) : null,
    hasLand ? getFestivals(timezone, place) : null,
  ]);
  const waited = Date.now() - startedAt;
  const land = searchParams.get("land") ?? "";
  const terrain = isScene(land) ? withScene(found, land) : found;
  const options = {
    width,
    height,
    date,
    now,
    timezone,
    ...place,
    sky,
    forecast,
    terrain,
    festivals: kept?.festivals,
    drawings: FESTIVE,
    motion: animated,
  };
  await readCoats(coatsOf(design, options));
  const svg = renderDesign(design, options);

  if (animated) {
    return new Response(svg, {
      headers: { ...HEADERS, "Content-Type": "image/svg+xml" },
    });
  }

  // About ten times faster than next/og, which wraps the drawing in a second
  // one and renders that in WebAssembly.
  const png = await sharp(Buffer.from(svg)).removeAlpha().png().toBuffer();
  console.log(
    `[days] took ${Date.now() - startedAt} ms, ${waited} of them waiting for data`,
  );
  return new Response(new Uint8Array(png), {
    headers: { ...HEADERS, "Content-Type": "image/png" },
  });
}
