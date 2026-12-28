import { readPlace } from "@/lib/calendar/location";
import { getForecast } from "@/lib/weather/forecast-data";

/** The forecast for the preview on the page. The PNG looks it up by itself. */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const place = readPlace(searchParams.get("lat"), searchParams.get("lon"));
  if (!place)
    return Response.json(
      { error: "lat and lon query parameters are required" },
      { status: 400 },
    );
  const forecast = await getForecast(place);
  return Response.json(forecast, {
    headers: {
      "Cache-Control": forecast
        ? "public, max-age=300, s-maxage=600, stale-while-revalidate=600"
        : "no-store",
    },
  });
}
