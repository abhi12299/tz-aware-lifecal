import { readPlace } from "@/lib/calendar/location";
import { resolveTimezone } from "@/lib/calendar/timezone";
import { getFestivals } from "@/lib/occasions/festivals-data";

/** The festivals for the preview on the page. The PNG looks them up by itself. */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const timezone = searchParams.get("tz");
  if (!timezone || resolveTimezone(request, timezone) !== timezone)
    return Response.json(
      { error: "tz must be the name of a timezone" },
      { status: 400 },
    );
  const place = readPlace(searchParams.get("lat"), searchParams.get("lon"));
  if (!place)
    return Response.json(
      { error: "lat and lon query parameters are required" },
      { status: 400 },
    );
  const kept = await getFestivals(timezone, place);
  return Response.json(kept?.festivals ?? null, {
    headers: {
      // A list with a gap is good for now, but not for the rest of the day.
      "Cache-Control": kept?.isWhole ? "public, s-maxage=86400" : "no-store",
    },
  });
}
