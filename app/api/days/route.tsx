import { ImageResponse } from "next/og";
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
  DEFAULT_DESIGN,
  DESIGN_IDS,
  isDesignId,
  renderDesign,
} from "@/lib/designs";

const MAX_SIZE = 3000;

/**
 * The image depends on the date, timezone and location of whoever asks, none of
 * which are in the link. A shared cache would hand one person's day to another.
 */
const HEADERS = { "Cache-Control": "private, no-store" };

function badRequest(error: string) {
  return Response.json({ error }, { status: 400 });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const widthParam = searchParams.get("width");
  const heightParam = searchParams.get("height");
  if (!widthParam || !heightParam) {
    return badRequest("width and height query parameters are required");
  }

  const width = Number.parseInt(widthParam, 10);
  const height = Number.parseInt(heightParam, 10);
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

  const svg = renderDesign(design, {
    width,
    height,
    date,
    now: momentInTimezone(date, minutes, timezone),
    timezone,
    ...resolvePlace(request, searchParams, timezone),
    sky: await getSkyData(),
    motion: animated,
  });

  if (animated) {
    return new Response(svg, {
      headers: { ...HEADERS, "Content-Type": "image/svg+xml" },
    });
  }

  return new ImageResponse(
    // biome-ignore lint/performance/noImgElement: this is drawn into a PNG, not a page
    <img
      alt=""
      width={width}
      height={height}
      src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`}
    />,
    { width, height, headers: HEADERS },
  );
}
