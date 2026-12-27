import { readPlace } from "@/lib/calendar/location";
import { getTerrain } from "@/lib/terrain/terrain-data";

/** The land for the preview on the page. The PNG looks it up by itself. */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const place = readPlace(searchParams.get("lat"), searchParams.get("lon"));
  if (!place)
    return Response.json(
      { error: "lat and lon query parameters are required" },
      { status: 400 },
    );
  const terrain = await getTerrain(place);
  return Response.json(terrain, {
    headers: {
      "Cache-Control": terrain ? "public, s-maxage=86400" : "no-store",
    },
  });
}
