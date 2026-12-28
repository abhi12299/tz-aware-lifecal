import type { Place } from "@/lib/astronomy/ephemeris";
import { momentInTimezone } from "./date";

/**
 * The main city of common timezones, and of those where a holiday is drawn, for
 * when nothing better is known. Some browsers still use the older names.
 */
const CITIES: Record<string, [latitude: number, longitude: number]> = {
  "Africa/Cairo": [30, 31.2],
  "Africa/Johannesburg": [-26, 28],
  "Africa/Lagos": [6.5, 3.4],
  "Africa/Nairobi": [-1.3, 36.8],
  "Africa/Sao_Tome": [0.3, 6.7],
  "America/Anchorage": [61, -149.9],
  "America/Argentina/Buenos_Aires": [-34.6, -58.4],
  "America/Bogota": [4.7, -74.1],
  "America/Buenos_Aires": [-34.6, -58.4],
  "America/Chicago": [41.9, -87.6],
  "America/Denver": [39.7, -105],
  "America/Guyana": [6.8, -58.2],
  "America/Halifax": [44.6, -63.6],
  "America/Lima": [-12, -77],
  "America/Los_Angeles": [34, -118.2],
  "America/Mexico_City": [19.4, -99.1],
  "America/New_York": [40.7, -74],
  "America/Paramaribo": [5.9, -55.2],
  "America/Phoenix": [33.4, -112.1],
  "America/Port_of_Spain": [10.7, -61.5],
  "America/Santiago": [-33.4, -70.7],
  "America/Sao_Paulo": [-23.5, -46.6],
  "America/Toronto": [43.7, -79.4],
  "America/Vancouver": [49.3, -123.1],
  "Asia/Almaty": [43.2, 76.9],
  "Asia/Bangkok": [13.8, 100.5],
  "Asia/Bishkek": [42.9, 74.6],
  "Asia/Calcutta": [28.6, 77.2],
  "Asia/Colombo": [6.9, 79.9],
  "Asia/Dhaka": [23.8, 90.4],
  "Asia/Dubai": [25.2, 55.3],
  "Asia/Ho_Chi_Minh": [10.8, 106.7],
  "Asia/Hong_Kong": [22.3, 114.2],
  "Asia/Jakarta": [-6.2, 106.8],
  "Asia/Jerusalem": [31.8, 35.2],
  "Asia/Karachi": [24.9, 67],
  "Asia/Kathmandu": [27.7, 85.3],
  "Asia/Katmandu": [27.7, 85.3],
  "Asia/Kolkata": [28.6, 77.2],
  "Asia/Kuala_Lumpur": [3.1, 101.7],
  "Asia/Macau": [22.2, 113.5],
  "Asia/Manila": [14.6, 121],
  "Asia/Rangoon": [16.8, 96.2],
  "Asia/Riyadh": [24.7, 46.7],
  "Asia/Saigon": [10.8, 106.7],
  "Asia/Seoul": [37.6, 127],
  "Asia/Shanghai": [31.2, 121.5],
  "Asia/Singapore": [1.35, 103.8],
  "Asia/Taipei": [25, 121.6],
  "Asia/Tokyo": [35.7, 139.7],
  "Asia/Ulaanbaatar": [47.9, 106.9],
  "Asia/Yangon": [16.8, 96.2],
  "Atlantic/Cape_Verde": [14.9, -23.5],
  "Atlantic/Reykjavik": [64.1, -21.9],
  "Australia/Adelaide": [-34.9, 138.6],
  "Australia/Brisbane": [-27.5, 153],
  "Australia/Melbourne": [-37.8, 145],
  "Australia/Perth": [-32, 115.9],
  "Australia/Sydney": [-33.9, 151.2],
  "Europe/Amsterdam": [52.4, 4.9],
  "Europe/Athens": [38, 23.7],
  "Europe/Berlin": [52.5, 13.4],
  "Europe/Bucharest": [44.4, 26.1],
  "Europe/Chisinau": [47, 28.9],
  "Europe/Copenhagen": [55.7, 12.6],
  "Europe/Dublin": [53.3, -6.3],
  "Europe/Helsinki": [60.2, 24.9],
  "Europe/Istanbul": [41, 29],
  "Europe/Lisbon": [38.7, -9.1],
  "Europe/London": [51.5, -0.1],
  "Europe/Madrid": [40.4, -3.7],
  "Europe/Moscow": [55.8, 37.6],
  "Europe/Oslo": [59.9, 10.8],
  "Europe/Paris": [48.9, 2.4],
  "Europe/Riga": [56.9, 24.1],
  "Europe/Rome": [41.9, 12.5],
  "Europe/Stockholm": [59.3, 18.1],
  "Europe/Tallinn": [59.4, 24.7],
  "Europe/Vilnius": [54.7, 25.3],
  "Europe/Warsaw": [52.2, 21],
  "Europe/Zurich": [47.4, 8.5],
  "Indian/Mauritius": [-20.2, 57.5],
  "Pacific/Apia": [-13.8, -171.8],
  "Pacific/Auckland": [-36.8, 174.8],
  "Pacific/Efate": [-17.7, 168.3],
  "Pacific/Fiji": [-18.1, 178.4],
  "Pacific/Honolulu": [21.3, -157.9],
};

const DEFAULT_LATITUDE = 40;

export function placeForTimezone(timezone: string): Place {
  const city = CITIES[timezone];
  if (city) return { latitude: city[0], longitude: city[1] };
  // Clocks follow the Sun, so winter time gives a rough longitude: 15° an hour.
  const january = { year: 2026, month: 1, day: 1 };
  const offset =
    Date.UTC(2026, 0, 1) - momentInTimezone(january, 0, timezone).getTime();
  const longitude = (offset / 3_600_000) * 15;
  return {
    latitude: DEFAULT_LATITUDE,
    // Some islands are ahead of the date line, though they lie behind it.
    longitude: longitude > 180 ? longitude - 360 : longitude,
  };
}

/** Degrees that a clock can be off the Sun, as in the far west of China. */
const STRAY = 52;
/** Degrees that a country can reach north or south of its main city. */
const REACH = 27;

/**
 * Whether a place can have the clock that came with it. The two are sent apart,
 * and either may be a guess.
 */
export function fitsClock(
  { latitude, longitude }: Place,
  timezone: string,
  /** Minutes that the clock is ahead of Greenwich. */
  ahead: number,
): boolean {
  const off = ((((ahead / 4 - longitude) % 360) + 540) % 360) - 180;
  if (Math.abs(off) > STRAY) return false;
  const city = CITIES[timezone];
  return !city || Math.abs(latitude - city[0]) < REACH;
}

function readDegrees(value: string | null, limit: number): number | null {
  if (!value?.trim()) return null;
  const degrees = Number(value);
  return Number.isFinite(degrees) && Math.abs(degrees) <= limit
    ? degrees
    : null;
}

export function readPlace(
  latitude: string | null,
  longitude: string | null,
): Place | null {
  const place = {
    latitude: readDegrees(latitude, 90),
    longitude: readDegrees(longitude, 180),
  };
  return place.latitude === null || place.longitude === null
    ? null
    : (place as Place);
}

/** Place from the link, then from Vercel's IP lookup, then the timezone. */
export function resolvePlace(
  request: Request,
  params: URLSearchParams,
  timezone: string,
): Place {
  const { headers } = request;
  return (
    readPlace(params.get("lat"), params.get("lon")) ??
    readPlace(
      headers.get("x-vercel-ip-latitude"),
      headers.get("x-vercel-ip-longitude"),
    ) ??
    placeForTimezone(timezone)
  );
}
