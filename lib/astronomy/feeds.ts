/**
 * The lists that come from outside, and how to read them. Each loader checks
 * what it got and throws if it looks wrong, so a broken source can never
 * replace good data.
 */

/** Right ascension and declination (J2000, degrees), magnitude, B-V colour. */
export type Star = [number, number, number, number];

export interface StarList {
  stars: Star[];
  /** Constellations, as lines joining stars by their place in the list. */
  figures: { name: string; lines: number[][] }[];
}

export interface Shower {
  name: string;
  /** Start, peak and end as the Sun's longitude, the same every year. */
  start: number;
  peak: number;
  end: number;
  /** How fast it builds and fades, where that has been measured. */
  build: number | null;
  fade: number | null;
  ra: number;
  dec: number;
  /** Meteors an hour at the peak under a perfect sky. */
  hourly: number;
}

export interface Comet {
  name: string;
  eccentricity: number;
  /** Closest distance to the Sun in au, and the Julian day it gets there. */
  perihelion: number;
  perihelionDay: number;
  node: number;
  argument: number;
  inclination: number;
  brightness: number;
  fade: number;
}

export interface Flyby {
  name: string;
  /** Milliseconds since 1970. */
  at: number;
  /** In units of the Moon's average distance. */
  moonDistances: number;
  /** Rough width in metres, from its brightness. */
  metres: number;
}

export interface SkyData {
  starList: StarList;
  showers: Shower[];
  comets: Comet[];
  flybys: Flyby[];
}

/** Long, because some are slow and no picture waits for them. */
const TIMEOUT = 20_000;

async function get(url: string): Promise<Response> {
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!response.ok) throw new Error(`${response.status} from ${url}`);
  return response;
}

function expect(condition: boolean, problem: string): asserts condition {
  if (!condition) throw new Error(problem);
}

/** Runs of stars, by Bayer letter. The code is added unless already there. */
const FIGURES: [name: string, code: string, runs: string][] = [
  ["Orion", "Ori", "Lam Alp Zet Kap Bet Del Gam Lam|Alp Gam|Del Eps Zet"],
  ["Taurus", "Tau", "Zet Alp Gam Eps Bet|Gam Lam"],
  ["Gemini", "Gem", "Mu Eps Alp Bet Del Zet Gam"],
  ["Canis Major", "CMa", "Bet Alp Omi2 Del Eps|Del Eta"],
  ["Canis Minor", "CMi", "Alp Bet"],
  ["Auriga", "Aur", "Alp Bet The Bet.Tau Iot Alp"],
  ["Leo", "Leo", "Alp Eta Gam1 Zet Mu Eps|Gam1 Del Bet The Alp"],
  ["Virgo", "Vir", "Alp Gam Del Eps|Gam Eta Bet|Alp Zet Del"],
  ["Bootes", "Boo", "Eta Alp Eps Del Bet Gam Rho Alp"],
  ["Corvus", "Crv", "Gam Del Bet Eps Gam"],
  ["Corona Borealis", "CrB", "The Bet Alp Gam Eps"],
  ["Hercules", "Her", "Bet Zet Eta Pi Eps Zet|Eps Del"],
  ["Libra", "Lib", "Gam Bet Alp2 Sig"],
  [
    "Scorpius",
    "Sco",
    "Bet1 Del Sig Alp Tau Eps Mu1 Zet2 Eta The Iot1 Kap Lam|Del Pi",
  ],
  [
    "Sagittarius",
    "Sgr",
    "Gam2 Del Eps Gam2|Del Lam Phi Del|Phi Sig Tau Zet Phi|Zet Eps",
  ],
  ["Lyra", "Lyr", "Alp Bet Gam Alp"],
  ["Cygnus", "Cyg", "Alp Gam Eta Bet1|Del Gam Eps"],
  ["Aquila", "Aql", "Bet Alp Gam Zet|Alp Del Lam|Del The Bet"],
  ["Capricornus", "Cap", "Alp2 Bet Ome Zet Del Iot The Alp2"],
  ["Pegasus", "Peg", "Alp Bet Alp.And Gam Alp Zet The Eps|Bet Eta"],
  ["Andromeda", "And", "Alp Del Bet Gam1"],
  ["Aries", "Ari", "Bet Alp 41"],
  ["Perseus", "Per", "Gam Alp Del Eps Zet|Alp Bet"],
  ["Cassiopeia", "Cas", "Bet Alp Gam Del Eps"],
  ["Ursa Major", "UMa", "Alp Bet Gam Del Alp|Del Eps Zet Eta"],
  ["Crux", "Cru", "Alp1 Gam|Bet Del"],
  ["Centaurus", "Cen", "Alp1 Bet Eps Zet The"],
  ["Grus", "Gru", "Gam Alp Bet Eps"],
];

/** Two copies of the VizieR archive, because either can be down. */
const STAR_MIRRORS = [
  "https://vizier.cds.unistra.fr",
  "https://vizier.cfa.harvard.edu",
];

/** Yale Bright Star Catalogue (VizieR V/50), down to magnitude 4.3. */
export async function loadStars(): Promise<StarList> {
  const query =
    "/viz-bin/asu-tsv?-source=V/50/catalog&-out=Name&-out=_RAJ2000" +
    "&-out=_DEJ2000&-out=Vmag&-out=B-V&Vmag=%3C4.3&-out.max=2000&-oc.form=dec";
  return Promise.any(
    STAR_MIRRORS.map(async (host) =>
      readStars(await (await get(host + query)).text()),
    ),
  );
}

function readStars(table: string): StarList {
  const stars: Star[] = [];
  const places = new Map<string, number>();
  for (const line of table.split("\n")) {
    const [name, ra, dec, magnitude, color] = line.split("\t");
    if (!/^\d/.test(ra ?? "")) continue;
    // Fixed width: Flamsteed number, Bayer letter with suffix, constellation.
    const code = name.slice(7, 10);
    for (const label of [name.slice(3, 7), name.slice(0, 3)]) {
      const key = `${label.replace(/\s/g, "")}.${code}`;
      if (!places.has(key)) places.set(key, stars.length);
    }
    const round = (value: string) => Math.round(Number(value) * 100) / 100;
    stars.push([round(ra), round(dec), round(magnitude), round(color)]);
  }
  expect(stars.length > 600 && stars.length < 1000, "Wrong number of stars");
  expect(stars.flat().every(Number.isFinite), "Unreadable star");
  const figures = FIGURES.map(([name, code, runs]) => ({
    name,
    lines: runs.split("|").map((run) =>
      run.split(" ").map((star) => {
        const place = places.get(star.includes(".") ? star : `${star}.${code}`);
        expect(place !== undefined, `${name} is missing ${star}`);
        return place;
      }),
    ),
  }));
  return { stars, figures };
}

const GREEK: Record<string, string> = {
  α: "Alpha",
  β: "Beta",
  γ: "Gamma",
  δ: "Delta",
  ε: "Epsilon",
  η: "Eta",
  ι: "Iota",
  κ: "Kappa",
  π: "Pi",
  σ: "Sigma",
  τ: "Tau",
};

/** Usual rates for showers that the source only gives a range for. */
const USUAL_RATES: Record<string, number> = {
  QUA: 80,
  LYR: 18,
  ETA: 50,
  DRA: 5,
  STA: 7,
  LEO: 10,
  URS: 10,
};

interface ShowerRecord {
  designation: string;
  radiantAlpha: number;
  radiantDelta: number;
  activity: {
    year: string;
    zhr?: number;
    start?: number;
    finish?: number;
    peak?: number;
    b1?: number;
    b2?: number;
  }[];
}

/** Stellarium's shower list, which follows the yearly IMO calendar. */
export async function loadShowers(): Promise<Shower[]> {
  const response = await get(
    "https://raw.githubusercontent.com/Stellarium/stellarium/master/plugins/MeteorShowers/resources/MeteorShowers.json",
  );
  const { showers } = (await response.json()) as {
    showers: Record<string, ShowerRecord>;
  };
  const thisYear = String(new Date().getUTCFullYear());
  const list = Object.entries(showers).flatMap(([code, record]) => {
    const usual = record.activity.find(({ year }) => year === "generic");
    const forecast = record.activity.find(({ year }) => year === thisYear);
    const { zhr, start, finish, peak, b1, b2 } = { ...usual, ...forecast };
    const hourly = zhr && zhr > 0 ? zhr : USUAL_RATES[code];
    // Too weak to notice, or up in daylight.
    if (!hourly || hourly < 5 || record.designation.startsWith("Daytime"))
      return [];
    expect(
      [start, finish, peak, record.radiantAlpha, record.radiantDelta].every(
        Number.isFinite,
      ),
      `Unreadable shower ${code}`,
    );
    return {
      name: record.designation
        .replace(/^April /, "")
        .replace(/([α-ω])-/g, (_, letter) => `${GREEK[letter] ?? ""} `)
        .replace(/s$/, ""),
      start: start as number,
      peak: peak as number,
      end: finish as number,
      build: b1 ?? null,
      fade: b2 ?? null,
      ra: record.radiantAlpha,
      dec: record.radiantDelta,
      hourly,
    };
  });
  expect(list.length >= 10, "Too few meteor showers");
  for (const name of ["Perseid", "Geminid", "Quadrantid"])
    expect(
      list.some((s) => s.name === name),
      `No ${name}s`,
    );
  return list;
}

const JULIAN_1970 = 2440587.5;

/** Comets near the Sun around now that could get bright, from JPL. */
export async function loadComets(): Promise<Comet[]> {
  const today = Math.floor(Date.now() / 86_400_000 + JULIAN_1970);
  const filter = {
    AND: [
      "q|LT|2",
      "M1|LT|15",
      { OR: [`tp|RG|${today - 400}|${today + 400}`, "per_y|LT|100"] },
    ],
  };
  const response = await get(
    `https://ssd-api.jpl.nasa.gov/sbdb_query.api?${new URLSearchParams({
      fields: "full_name,e,q,tp,om,w,i,M1,K1",
      "sb-kind": "c",
      "sb-cdata": JSON.stringify(filter),
    })}`,
  );
  const { data } = (await response.json()) as { data: string[][] };
  expect(Array.isArray(data), "No comet table");
  return data.flatMap(([fullName, ...values]) => {
    const [e, q, tp, node, argument, inclination, brightness, fade] =
      values.map((v) => (v === null ? Number.NaN : Number(v)));
    // A "D/" comet has broken up or been lost.
    if (/^\s*\d*D\//.test(fullName)) return [];
    if (
      ![e, q, tp, node, argument, inclination, brightness].every(
        Number.isFinite,
      )
    )
      return [];
    // Bring a returning comet's date forward to its nearest visit.
    const period = e < 0.98 ? (q / (1 - e)) ** 1.5 * 365.25 : null;
    const visits = period ? Math.round((today - tp) / period) : 0;
    const perihelionDay = tp + visits * (period ?? 0);
    // Planets tug at orbits, so dates more than two visits away are guesses.
    if (Math.abs(visits) > 2 || Math.abs(perihelionDay - today) > 400)
      return [];
    return {
      name: /\(([^)]+)\)/.exec(fullName)?.[1] ?? fullName.split("/")[1].trim(),
      eccentricity: e,
      perihelion: q,
      perihelionDay,
      node,
      argument,
      inclination,
      brightness,
      fade: Number.isFinite(fade) ? fade : 10,
    };
  });
}

const MOON_DISTANCE_AU = 0.0025696;

/** Asteroids about to pass close by, from JPL's close approach table. */
export async function loadFlybys(): Promise<Flyby[]> {
  const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const response = await get(
    `https://ssd-api.jpl.nasa.gov/cad.api?${new URLSearchParams({
      "date-min": day(Date.now() - 86_400_000),
      "date-max": day(Date.now() + 45 * 86_400_000),
      "dist-max": "0.0125",
      "h-max": "27",
    })}`,
  );
  const table = (await response.json()) as {
    count: number | string;
    fields?: string[];
    data?: string[][];
  };
  expect(table.count !== undefined, "No asteroid table");
  if (!table.data || !table.fields) return [];
  const [name, jd, distance, h] = ["des", "jd", "dist", "h"].map((field) =>
    (table.fields as string[]).indexOf(field),
  );
  return table.data.map((row) => ({
    name: row[name],
    at: Math.round((Number(row[jd]) - JULIAN_1970) * 86_400_000),
    moonDistances:
      Math.round((Number(row[distance]) / MOON_DISTANCE_AU) * 10) / 10,
    // Assumes a typical surface that reflects 14% of the light.
    metres: Math.round(
      (1_329_000 / Math.sqrt(0.14)) * 10 ** (-Number(row[h]) / 5),
    ),
  }));
}
