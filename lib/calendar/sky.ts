const RAD = Math.PI / 180;

/**
 * Hours in the day that the sun spends above `altitude` degrees. The default is
 * sunrise to sunset, allowing for the sun's size and the bending of its light.
 */
export function hoursOfLight(
  dayOfYear: number,
  latitude: number,
  altitude = -0.833,
): number {
  const tilt =
    -23.44 * RAD * Math.cos(((2 * Math.PI) / 365.25) * (dayOfYear + 9));
  const lat = latitude * RAD;
  const cosHourAngle =
    (Math.sin(altitude * RAD) - Math.sin(lat) * Math.sin(tilt)) /
    (Math.cos(lat) * Math.cos(tilt));
  const hourAngle = Math.acos(Math.min(1, Math.max(-1, cosHourAngle)));
  return (hourAngle / Math.PI) * 24;
}

/**
 * How far the moon is through its cycle at a moment: 0 is new, 0.25 first
 * quarter, 0.5 full, 0.75 last quarter. Uses the largest terms of Meeus,
 * "Astronomical Algorithms", chapter 48.
 */
export function moonPhase(date: Date): number {
  const centuries = (date.getTime() / 86_400_000 + 2440587.5 - 2451545) / 36525;
  const elongation = 297.8501921 + 445267.1114034 * centuries;
  const sun = (357.5291092 + 35999.0502909 * centuries) * RAD;
  const moon = (134.9633964 + 477198.8675055 * centuries) * RAD;
  const d = elongation * RAD;
  const corrected =
    elongation +
    6.289 * Math.sin(moon) -
    2.1 * Math.sin(sun) +
    1.274 * Math.sin(2 * d - moon) +
    0.658 * Math.sin(2 * d) +
    0.214 * Math.sin(2 * moon) +
    0.11 * Math.sin(d);
  return (((corrected % 360) + 360) % 360) / 360;
}

/** Share of the moon's face that is lit, from 0 to 1. */
export function moonlight(phase: number): number {
  return (1 - Math.cos(phase * 2 * Math.PI)) / 2;
}
