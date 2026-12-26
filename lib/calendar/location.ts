/** Rough latitudes for common timezones, for when nothing better is known. */
const LATITUDES: Record<string, number> = {
  "Africa/Cairo": 30,
  "Africa/Johannesburg": -26,
  "Africa/Lagos": 6.5,
  "Africa/Nairobi": -1.3,
  "America/Anchorage": 61,
  "America/Argentina/Buenos_Aires": -34.6,
  "America/Bogota": 4.7,
  "America/Buenos_Aires": -34.6,
  "America/Chicago": 41.9,
  "America/Denver": 39.7,
  "America/Halifax": 44.6,
  "America/Lima": -12,
  "America/Los_Angeles": 34,
  "America/Mexico_City": 19.4,
  "America/New_York": 40.7,
  "America/Phoenix": 33.4,
  "America/Santiago": -33.4,
  "America/Sao_Paulo": -23.5,
  "America/Toronto": 43.7,
  "America/Vancouver": 49.3,
  "Asia/Bangkok": 13.8,
  "Asia/Calcutta": 28.6,
  "Asia/Colombo": 6.9,
  "Asia/Dhaka": 23.8,
  "Asia/Dubai": 25.2,
  "Asia/Ho_Chi_Minh": 10.8,
  "Asia/Hong_Kong": 22.3,
  "Asia/Jakarta": -6.2,
  "Asia/Jerusalem": 31.8,
  "Asia/Karachi": 24.9,
  "Asia/Kathmandu": 27.7,
  "Asia/Kolkata": 28.6,
  "Asia/Manila": 14.6,
  "Asia/Riyadh": 24.7,
  "Asia/Seoul": 37.6,
  "Asia/Shanghai": 31.2,
  "Asia/Singapore": 1.35,
  "Asia/Taipei": 25,
  "Asia/Tokyo": 35.7,
  "Atlantic/Reykjavik": 64.1,
  "Australia/Adelaide": -34.9,
  "Australia/Brisbane": -27.5,
  "Australia/Melbourne": -37.8,
  "Australia/Perth": -32,
  "Australia/Sydney": -33.9,
  "Europe/Amsterdam": 52.4,
  "Europe/Athens": 38,
  "Europe/Berlin": 52.5,
  "Europe/Dublin": 53.3,
  "Europe/Helsinki": 60.2,
  "Europe/Istanbul": 41,
  "Europe/Lisbon": 38.7,
  "Europe/London": 51.5,
  "Europe/Madrid": 40.4,
  "Europe/Moscow": 55.8,
  "Europe/Oslo": 59.9,
  "Europe/Paris": 48.9,
  "Europe/Rome": 41.9,
  "Europe/Stockholm": 59.3,
  "Europe/Warsaw": 52.2,
  "Europe/Zurich": 47.4,
  "Pacific/Auckland": -36.8,
  "Pacific/Honolulu": 21.3,
};

const DEFAULT_LATITUDE = 40;

export function latitudeForTimezone(timezone: string): number {
  return LATITUDES[timezone] ?? DEFAULT_LATITUDE;
}

function parseLatitude(value: string | null): number | null {
  if (!value) return null;
  const latitude = Number(value);
  return Number.isFinite(latitude) && Math.abs(latitude) <= 90
    ? latitude
    : null;
}

/** Latitude from the link, then from Vercel's IP lookup, then a rough guess. */
export function resolveLatitude(
  request: Request,
  latParam: string | null,
  timezone: string,
): number {
  return (
    parseLatitude(latParam) ??
    parseLatitude(request.headers.get("x-vercel-ip-latitude")) ??
    latitudeForTimezone(timezone)
  );
}
