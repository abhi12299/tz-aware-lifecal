/**
 * Where things are in the sky. Sun and Moon follow Meeus, "Astronomical
 * Algorithms" (chapters 25 and 47, largest terms); planets follow JPL's
 * "Approximate Positions of the Planets" for 1800–2050. Checked against JPL
 * Horizons: Sun and Moon within 0.005 of a degree, planets within 0.1.
 */

import type { Comet } from "./feeds";

const RAD = Math.PI / 180;
const sin = (degrees: number) => Math.sin(degrees * RAD);
const cos = (degrees: number) => Math.cos(degrees * RAD);
const asin = (value: number) =>
  Math.asin(Math.min(1, Math.max(-1, value))) / RAD;
const atan2 = (y: number, x: number) => Math.atan2(y, x) / RAD;
export const wrap = (degrees: number) => ((degrees % 360) + 360) % 360;

export interface Place {
  /** Degrees north. */
  latitude: number;
  /** Degrees east. */
  longitude: number;
}

/** A direction as seen from the ground: height, and compass bearing. */
export interface Horizontal {
  altitude: number;
  azimuth: number;
}

/** A direction among the stars. */
export interface Equatorial {
  ra: number;
  dec: number;
}

interface Ecliptic {
  longitude: number;
  latitude: number;
}

export type PlanetName = "Mercury" | "Venus" | "Mars" | "Jupiter" | "Saturn";

const daysSince2000 = (date: Date) => date.getTime() / 86_400_000 - 10957.5;
/** Orbits run on uniform time, about 69 seconds ahead of the clock. */
const centuries = (date: Date) => (daysSince2000(date) + 69 / 86400) / 36525;

function toEquatorial(
  { longitude, latitude }: Ecliptic,
  date: Date,
): Equatorial {
  const tilt = 23.439291 - 0.0130042 * centuries(date);
  return {
    ra: wrap(
      atan2(
        sin(longitude) * cos(tilt) - Math.tan(latitude * RAD) * sin(tilt),
        cos(longitude),
      ),
    ),
    dec: asin(
      sin(latitude) * cos(tilt) + cos(latitude) * sin(tilt) * sin(longitude),
    ),
  };
}

export function toHorizontal(
  { ra, dec }: Equatorial,
  { latitude, longitude }: Place,
  date: Date,
): Horizontal {
  const sidereal =
    280.46061837 + 360.98564736629 * daysSince2000(date) + longitude;
  const hourAngle = sidereal - ra;
  return {
    altitude: asin(
      sin(latitude) * sin(dec) + cos(latitude) * cos(dec) * cos(hourAngle),
    ),
    azimuth: wrap(
      atan2(
        -cos(dec) * sin(hourAngle),
        sin(dec) * cos(latitude) - cos(dec) * cos(hourAngle) * sin(latitude),
      ),
    ),
  };
}

/** Angle between two directions. */
export function separation(a: Horizontal, b: Horizontal): number {
  const x =
    sin(a.altitude) * sin(b.altitude) +
    cos(a.altitude) * cos(b.altitude) * cos(a.azimuth - b.azimuth);
  return Math.acos(Math.min(1, Math.max(-1, x))) / RAD;
}

/** Which way to go from one direction to another: 0 is up, 90 is right. */
export function bearing(from: Horizontal, to: Horizontal): number {
  const turn = to.azimuth - from.azimuth;
  return atan2(
    sin(turn) * cos(to.altitude),
    cos(from.altitude) * sin(to.altitude) -
      sin(from.altitude) * cos(to.altitude) * cos(turn),
  );
}

/** The point reached by travelling `distance` degrees along a bearing. */
export function travel(
  from: Horizontal,
  direction: number,
  distance: number,
): Horizontal {
  const altitude = asin(
    sin(from.altitude) * cos(distance) +
      cos(from.altitude) * sin(distance) * cos(direction),
  );
  return {
    altitude,
    azimuth: wrap(
      from.azimuth +
        atan2(
          sin(direction) * sin(distance) * cos(from.altitude),
          cos(distance) - sin(from.altitude) * sin(altitude),
        ),
    ),
  };
}

/** The Sun's longitude along the ecliptic, and its distance in au. */
export function sunEcliptic(date: Date): Ecliptic & { distance: number } {
  const t = centuries(date);
  const anomaly = 357.52911 + 35999.05029 * t;
  const centre =
    (1.914602 - 0.004817 * t) * sin(anomaly) +
    0.019993 * sin(2 * anomaly) +
    0.000289 * sin(3 * anomaly);
  // Pulls from Venus, Jupiter and the Moon. Counted from 1900, as published.
  const c = t + 1;
  const pulls =
    0.00134 * cos(153.23 + 22518.7541 * c) +
    0.00154 * cos(216.57 + 45037.5082 * c) +
    0.002 * cos(312.69 + 32964.3577 * c) +
    0.00179 * sin(350.74 + 445267.1142 * c);
  return {
    longitude: wrap(280.46646 + 36000.76983 * t + centre + pulls - 0.00569),
    latitude: 0,
    distance: 0.99972 / (1 + 0.016709 * cos(anomaly + centre)),
  };
}

/** D, M, M', F, then the size of the term in longitude and in distance. */
const MOON_LONGITUDE = [
  [0, 0, 1, 0, 6288774, -20905355],
  [2, 0, -1, 0, 1274027, -3699111],
  [2, 0, 0, 0, 658314, -2955968],
  [0, 0, 2, 0, 213618, -569925],
  [0, 1, 0, 0, -185116, 48888],
  [0, 0, 0, 2, -114332, -3149],
  [2, 0, -2, 0, 58793, 246158],
  [2, -1, -1, 0, 57066, -152138],
  [2, 0, 1, 0, 53322, -170733],
  [2, -1, 0, 0, 45758, -204586],
  [0, 1, -1, 0, -40923, -129620],
  [1, 0, 0, 0, -34720, 108743],
  [0, 1, 1, 0, -30383, 104755],
  [2, 0, 0, -2, 15327, 10321],
  [0, 0, 1, 2, -12528, 0],
  [0, 0, 1, -2, 10980, 79661],
  [4, 0, -1, 0, 10675, -34782],
  [0, 0, 3, 0, 10034, -23210],
  [4, 0, -2, 0, 8548, -21636],
  [2, 1, -1, 0, -7888, 24208],
  [2, 1, 0, 0, -6766, 30824],
  [1, 0, -1, 0, -5163, -8379],
  [1, 1, 0, 0, 4987, -16675],
  [2, -1, 1, 0, 4036, -12831],
  [2, 0, 2, 0, 3994, -10445],
  [4, 0, 0, 0, 3861, -11650],
  [2, 0, -3, 0, 3665, 14403],
  [0, 1, -2, 0, -2689, -7003],
  [2, 0, -1, 2, -2602, 0],
  [2, -1, -2, 0, 2390, 10056],
  [1, 0, 1, 0, -2348, 6322],
  [2, -2, 0, 0, 2236, -9884],
  [0, 1, 2, 0, -2120, 5751],
  [0, 2, 0, 0, -2069, 0],
  [2, -2, -1, 0, 2048, -4950],
  [2, 0, 1, -2, -1773, 4130],
  [2, 0, 0, 2, -1595, 0],
  [4, -1, -1, 0, 1215, -3958],
  [0, 0, 2, 2, -1110, 0],
  [3, 0, -1, 0, -892, 3258],
  [2, 1, 1, 0, -810, 2616],
  [4, -1, -2, 0, 759, -1897],
  [0, 2, -1, 0, -713, -2117],
  [2, 2, -1, 0, -700, 2354],
  [2, 1, -2, 0, 691, 0],
  [2, -1, 0, -2, 596, 0],
  [4, 0, 1, 0, 549, -1423],
  [0, 0, 4, 0, 537, -1117],
  [4, -1, 0, 0, 520, -1571],
];
const MOON_LATITUDE = [
  [0, 0, 0, 1, 5128122],
  [0, 0, 1, 1, 280602],
  [0, 0, 1, -1, 277693],
  [2, 0, 0, -1, 173237],
  [2, 0, -1, 1, 55413],
  [2, 0, -1, -1, 46271],
  [2, 0, 0, 1, 32573],
  [0, 0, 2, 1, 17198],
  [2, 0, 1, -1, 9266],
  [0, 0, 2, -1, 8822],
  [2, -1, 0, -1, 8216],
  [2, 0, -2, -1, 4324],
  [2, 0, 1, 1, 4200],
  [2, 1, 0, -1, -3359],
  [2, -1, -1, 1, 2463],
  [2, -1, 0, 1, 2211],
  [2, -1, -1, -1, 2065],
  [0, 1, -1, -1, -1870],
  [4, 0, -1, -1, 1828],
  [0, 1, 0, 1, -1794],
  [0, 0, 0, 3, -1749],
  [0, 1, -1, 1, -1565],
  [1, 0, 0, 1, -1491],
  [0, 1, 1, 1, -1475],
  [0, 1, 1, -1, -1410],
  [0, 1, 0, -1, -1344],
  [1, 0, 0, -1, -1335],
  [0, 0, 3, 1, 1107],
  [4, 0, 0, -1, 1021],
];

/** The Moon's place on the ecliptic, and its distance in km. */
export function moonEcliptic(date: Date): Ecliptic & { distance: number } {
  const t = centuries(date);
  const angles = [
    297.8501921 + 445267.1114034 * t,
    357.5291092 + 35999.0502909 * t,
    134.9633964 + 477198.8675055 * t,
    93.272095 + 483202.0175233 * t,
  ];
  const argument = (term: number[]) =>
    angles.reduce((sum, angle, i) => sum + term[i] * angle, 0);
  const mean = 218.3164477 + 481267.88123421 * t;
  // Tugs from Venus and Jupiter, and from the Earth not being a sphere.
  const venus = 119.75 + 131.849 * t;
  const jupiter = 53.09 + 479264.29 * t;
  let longitude =
    mean +
    0.003958 * sin(venus) +
    0.001962 * sin(mean - angles[3]) +
    0.000318 * sin(jupiter);
  let latitude =
    -0.002235 * sin(mean) +
    0.000382 * sin(313.45 + 481266.484 * t) +
    0.00035 * sin(venus) * cos(angles[3]);
  let distance = 385000.56;
  for (const term of MOON_LONGITUDE) {
    longitude += (term[4] / 1e6) * sin(argument(term));
    distance += (term[5] / 1000) * cos(argument(term));
  }
  for (const term of MOON_LATITUDE)
    latitude += (term[4] / 1e6) * sin(argument(term));
  return { longitude: wrap(longitude), latitude, distance };
}

/** a, e, inclination, mean longitude, perihelion, node; then change a century. */
const ORBITS: Record<PlanetName | "Earth", [number[], number[]]> = {
  Mercury: [
    [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593],
    [
      0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689,
      -0.12534081,
    ],
  ],
  Venus: [
    [
      0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718,
      76.67984255,
    ],
    [
      0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329,
      -0.27769418,
    ],
  ],
  Earth: [
    [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0],
    [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
  ],
  Mars: [
    [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891],
    [
      0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088,
      -0.29257343,
    ],
  ],
  Jupiter: [
    [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909],
    [
      -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668,
      0.20469106,
    ],
  ],
  Saturn: [
    [
      9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831,
      113.66242448,
    ],
    [
      -0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216,
      -0.28867794,
    ],
  ],
};

/** Position around the Sun in au, on the ecliptic of 2000. */
function heliocentric(name: PlanetName | "Earth", t: number): number[] {
  const [start, rate] = ORBITS[name];
  const [a, e, inclination, meanLongitude, perihelion, node] = start.map(
    (value, i) => value + rate[i] * t,
  );
  const mean = wrap(meanLongitude - perihelion);
  let eccentric = mean + (e / RAD) * sin(mean);
  for (let i = 0; i < 5; i++)
    eccentric +=
      (mean - eccentric + (e / RAD) * sin(eccentric)) /
      (1 - e * cos(eccentric));
  const x = a * (cos(eccentric) - e);
  const y = a * Math.sqrt(1 - e * e) * sin(eccentric);
  const w = perihelion - node;
  return tiltOrbit(x, y, w, node, inclination);
}

/** Turns a position within an orbit's own plane into one on the ecliptic. */
function tiltOrbit(
  x: number,
  y: number,
  argument: number,
  node: number,
  inclination: number,
): number[] {
  const along = x * cos(argument) - y * sin(argument);
  const across = x * sin(argument) + y * cos(argument);
  return [
    along * cos(node) - across * sin(node) * cos(inclination),
    along * sin(node) + across * cos(node) * cos(inclination),
    across * sin(inclination),
  ];
}

/** Brightness at 1 au from both Sun and Earth, and how fast it fades by phase. */
const BRIGHTNESS: Record<PlanetName, [number, number]> = {
  Mercury: [-0.36, 0.027],
  Venus: [-4.34, 0.013],
  Mars: [-1.51, 0.016],
  Jupiter: [-9.25, 0.005],
  Saturn: [-8.9, 0.044],
};

export interface Planet extends Equatorial {
  name: PlanetName;
  /** Lower is brighter: Venus is about -4, the faintest visible stars 6. */
  magnitude: number;
  /** Angle at the planet between the Sun and us: 0 is full, 180 is new. */
  phase: number;
}

export const PLANETS = Object.keys(BRIGHTNESS) as PlanetName[];

export function planet(name: PlanetName, date: Date): Planet {
  const t = centuries(date);
  const earth = heliocentric("Earth", t);
  const place = (at: number) => {
    const body = heliocentric(name, at);
    const seen = body.map((v, i) => v - earth[i]);
    return { body, seen, distance: Math.hypot(...seen) };
  };
  // Look back by the time its light took to arrive.
  const lightDays = place(t).distance * 0.0057755;
  const { body, seen, distance } = place(t - lightDays / 36525);
  const sunDistance = Math.hypot(...body);
  const phase =
    Math.acos(
      body.reduce((sum, v, i) => sum + v * seen[i], 0) /
        (sunDistance * distance),
    ) / RAD;
  const [base, fade] = BRIGHTNESS[name];
  return {
    name,
    magnitude: base + 5 * Math.log10(sunDistance * distance) + fade * phase,
    phase,
    ...seenAmongStars(seen, distance, date),
  };
}

/** Where each north pole points among the stars, from the IAU. */
const POLES: Record<PlanetName | "Sun", Equatorial> = {
  Sun: { ra: 286.13, dec: 63.87 },
  Mercury: { ra: 281.01, dec: 61.41 },
  Venus: { ra: 272.76, dec: 67.16 },
  Mars: { ra: 317.68, dec: 52.89 },
  Jupiter: { ra: 268.06, dec: 64.5 },
  Saturn: { ra: 40.59, dec: 83.54 },
};

/** How a planet or the Sun is turned as seen from here, in degrees. */
export function planetTilt(
  name: PlanetName | "Sun",
  seen: Horizontal,
  place: Place,
  date: Date,
): { north: number; lean: number } {
  const pole = toHorizontal(POLES[name], place, date);
  return {
    /** Which way its north pole points on screen: 0 is up, 90 is right. */
    north: bearing(seen, pole),
    /** How far the north pole leans toward us. Below 0 we see the south. */
    lean: separation(seen, pole) - 90,
  };
}

function seenAmongStars(
  seen: number[],
  distance: number,
  date: Date,
): Equatorial {
  return toEquatorial(
    {
      // The equinox has drifted since 2000.
      longitude: wrap(atan2(seen[1], seen[0]) + 1.39697 * centuries(date)),
      latitude: asin(seen[2] / distance),
    },
    date,
  );
}

/**
 * A comet's place and likely brightness. Comet orbits can be ellipses or open
 * curves, so this solves Kepler's equation in the form that covers both.
 */
export function comet(
  orbit: Comet,
  date: Date,
): Equatorial & { magnitude: number } {
  const { eccentricity: e, perihelion: q } = orbit;
  const k = 0.01720209895;
  const days = daysSince2000(date) + 2451545 - orbit.perihelionDay;
  const curve = (1 - e) / q;
  const stumpff = (z: number) => {
    if (Math.abs(z) < 1e-6) return [0.5 - z / 24, 1 / 6 - z / 120];
    const root = Math.sqrt(Math.abs(z));
    return z > 0
      ? [(1 - Math.cos(root)) / z, (root - Math.sin(root)) / root ** 3]
      : [(1 - Math.cosh(root)) / z, (Math.sinh(root) - root) / root ** 3];
  };
  // Time grows steadily with x, so halving the range always finds it.
  let [low, high] = [-60, 60];
  let x = 0;
  for (let i = 0; i < 60; i++) {
    x = (low + high) / 2;
    const s = stumpff(curve * x * x)[1];
    if (x ** 3 * s * (1 - curve * q) + q * x < k * days) low = x;
    else high = x;
  }
  const [c, s] = stumpff(curve * x * x);
  const speed = k * Math.sqrt((1 + e) / q);
  const body = tiltOrbit(
    q * (1 - (x * x * c) / q),
    speed * (days - (x ** 3 * s) / k),
    orbit.argument,
    orbit.node,
    orbit.inclination,
  );
  const earth = heliocentric("Earth", centuries(date));
  const seen = body.map((v, i) => v - earth[i]);
  const distance = Math.hypot(...seen);
  return {
    ...seenAmongStars(seen, distance, date),
    magnitude:
      orbit.brightness +
      5 * Math.log10(distance) +
      orbit.fade * Math.log10(Math.hypot(...body)),
  };
}

/** Angle from the Sun along the ecliptic: 180 is opposite it in the sky. */
export function elongation({ ra, dec }: Equatorial, date: Date): number {
  const tilt = 23.4393;
  const longitude = atan2(
    sin(ra) * cos(tilt) + Math.tan(dec * RAD) * sin(tilt),
    cos(ra),
  );
  return wrap(longitude - sunEcliptic(date).longitude);
}

export function sunPosition(place: Place, date: Date): Horizontal {
  const { altitude, azimuth } = toHorizontal(
    toEquatorial(sunEcliptic(date), date),
    place,
    date,
  );
  // Standing on the surface, not at the centre, lowers it by a hair. That is
  // enough to decide whether an eclipse is total.
  return { altitude: altitude - 0.00244 * cos(altitude), azimuth };
}

export interface MoonView extends Horizontal {
  /** km from the observer. */
  distance: number;
}

/** The Moon is near enough that standing on the ground shifts it by a degree. */
export function moonPosition(place: Place, date: Date): MoonView {
  const ecliptic = moonEcliptic(date);
  const { altitude, azimuth } = toHorizontal(
    toEquatorial(ecliptic, date),
    place,
    date,
  );
  // The Earth is squashed, so "down" points slightly away from its centre.
  const radius = 6378.14 * (0.99833 + 0.00167 * cos(2 * place.latitude));
  const lean = 0.1924 * sin(2 * place.latitude);
  const up = ecliptic.distance * sin(altitude) - radius * cos(lean);
  const flat = ecliptic.distance * cos(altitude);
  const north = flat * cos(azimuth) + radius * sin(lean);
  const east = flat * sin(azimuth);
  return {
    altitude: atan2(up, Math.hypot(north, east)),
    azimuth: wrap(atan2(east, north)),
    distance: Math.hypot(up, north, east),
  };
}

/** 0 is new, 0.25 first quarter, 0.5 full, 0.75 last quarter. */
export function moonPhaseAt(date: Date): number {
  return wrap(moonEcliptic(date).longitude - sunEcliptic(date).longitude) / 360;
}

const ECLIPTIC_POLE: Equatorial = { ra: 270, dec: 66.56 };

/** Which way the Moon's north pole points on screen: 0 is up, 90 is right. */
export function moonNorth(place: Place, date: Date): number {
  return bearing(
    moonPosition(place, date),
    toHorizontal(ECLIPTIC_POLE, place, date),
  );
}

/** Apparent radius of the Sun and Moon, in degrees. */
export const sunRadius = (date: Date) => 0.2666 / sunEcliptic(date).distance;
export const moonRadius = (distance: number) => asin(1737.4 / distance);

/** How far the Moon is from the middle of Earth's shadow, in degrees. */
export function shadowOffset(date: Date): number {
  const moon = moonEcliptic(date);
  const gap = wrap(moon.longitude - sunEcliptic(date).longitude) - 180;
  return Math.hypot(gap * cos(moon.latitude), moon.latitude);
}

/** Radius of Earth's full shadow where the Moon crosses it, in degrees. */
export function shadowRadius(date: Date): number {
  const parallax = asin(6378 / moonEcliptic(date).distance);
  return 1.02 * (parallax + 0.0024 - sunRadius(date));
}

/**
 * Which way the middle of Earth's shadow lies from the Moon: 0 is up, 90 is
 * right. Both are taken as seen from the centre of the Earth. Standing on the
 * ground moves them together, by more than the shadow is wide.
 */
export function shadowBearing(place: Place, date: Date): number {
  const seen = (spot: Ecliptic) =>
    toHorizontal(toEquatorial(spot, date), place, date);
  const { longitude } = sunEcliptic(date);
  return bearing(
    seen(moonEcliptic(date)),
    seen({ longitude: longitude + 180, latitude: 0 }),
  );
}

/** A point on the Milky Way, from its longitude around the galaxy. */
export function galactic(longitude: number, latitude = 0): Equatorial {
  const pole = { ra: 192.85948, dec: 27.12825 };
  const l = 122.93192 - longitude;
  const dec = asin(
    sin(latitude) * sin(pole.dec) + cos(latitude) * cos(pole.dec) * cos(l),
  );
  return {
    ra: wrap(
      pole.ra +
        atan2(
          cos(latitude) * sin(l),
          sin(latitude) * cos(pole.dec) -
            cos(latitude) * sin(pole.dec) * cos(l),
        ),
    ),
    dec,
  };
}
