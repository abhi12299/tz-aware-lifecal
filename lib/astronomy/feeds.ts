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
  if (!response.ok) throw new Error(`status ${response.status}`);
  return response;
}

/** How long a source has to itself before the next one is asked as well. */
const HEAD_START = 5000;

type Source<T> = [name: string, load: () => Promise<T>];

/** The first good answer, asking the sources in order of preference. */
async function firstGood<T>([
  [name, load],
  ...others
]: Source<T>[]): Promise<T> {
  const answer = load().catch((error) => {
    const reason = error instanceof Error ? error.message : "unknown";
    console.warn(`[sky] ${name} failed: ${reason}`);
    throw new Error(`${name}: ${reason}`);
  });
  if (others.length === 0) return answer;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const isSlow = new Promise<false>((resolve) => {
    timer = setTimeout(resolve, HEAD_START, false);
  });
  const isDone = answer.then(
    () => true,
    () => false,
  );
  const isGood = await Promise.race([isDone, isSlow]);
  clearTimeout(timer);
  return isGood ? answer : Promise.any([answer, firstGood(others)]);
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

/** Yale Bright Star Catalogue, down to magnitude 4.3. */
export function loadStars(): Promise<StarList> {
  const vizier = (host: string) => async () => {
    const table = await get(
      `https://${host}/viz-bin/asu-tsv?-source=V/50/catalog&-out=Name&-out=_RAJ2000&-out=_DEJ2000&-out=Vmag&-out=B-V&Vmag=%3C4.3&-out.max=2000&-oc.form=dec`,
    );
    return readStars(await table.text(), "\t");
  };
  return firstGood([
    ["VizieR", vizier("vizier.cds.unistra.fr")],
    ["VizieR at Harvard", vizier("vizier.cfa.harvard.edu")],
    [
      "NASA HEASARC",
      async () => {
        const query =
          "SELECT alt_name, ra, dec, vmag, bv_color FROM bsc5p WHERE vmag < 4.3 ORDER BY ra";
        const table = await get(
          `https://heasarc.gsfc.nasa.gov/xamin/vo/tap/sync?${new URLSearchParams(
            { REQUEST: "doQuery", LANG: "ADQL", FORMAT: "text", QUERY: query },
          )}`,
        );
        return readStars(await table.text(), "|");
      },
    ],
  ]);
}

function readStars(table: string, separator: string): StarList {
  const stars: Star[] = [];
  const places = new Map<string, number>();
  // A few double stars have no colour, which makes them white.
  for (const line of table.split("\n")) {
    const [label, ra, dec, magnitude, color] = line.split(separator);
    if (!/^\s*\d/.test(ra ?? "")) continue;
    // Fixed width: Flamsteed number, Bayer letter with suffix, constellation.
    const name = label.trim().padStart(10);
    const code = name.slice(7, 10);
    for (const part of [name.slice(3, 7), name.slice(0, 3)]) {
      const key = `${part.replace(/\s/g, "")}.${code}`;
      if (!places.has(key)) places.set(key, stars.length);
    }
    const round = (value: string) => Math.round(Number(value) * 100) / 100;
    stars.push([
      round(ra),
      round(dec),
      round(magnitude),
      round(color.replace("null", "")),
    ]);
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
export function loadShowers(): Promise<Shower[]> {
  const file = "plugins/MeteorShowers/resources/MeteorShowers.json";
  const from = (folder: string) => async () =>
    readShowers(await (await get(`https://${folder}/${file}`)).json());
  return firstGood([
    ["GitHub", from("raw.githubusercontent.com/Stellarium/stellarium/master")],
    ["jsDelivr", from("cdn.jsdelivr.net/gh/Stellarium/stellarium@master")],
  ]);
}

function readShowers({
  showers,
}: {
  showers: Record<string, ShowerRecord>;
}): Shower[] {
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

const today = () => Math.floor(Date.now() / 86_400_000 + JULIAN_1970);

/** Comets near the Sun around now that could get bright. */
export function loadComets(): Promise<Comet[]> {
  return firstGood([
    ["JPL comets", loadJplComets],
    ["Minor Planet Center", loadMpcComets],
  ]);
}

async function loadJplComets(): Promise<Comet[]> {
  const filter = {
    AND: [
      `q|LT|${COMET_REACH}`,
      `M1|LT|${COMET_FAINTEST}`,
      { OR: [`tp|RG|${today() - 400}|${today() + 400}`, "per_y|LT|100"] },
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
    return readComet(fullName, {
      eccentricity: e,
      perihelion: q,
      perihelionDay: tp,
      node,
      argument,
      inclination,
      brightness,
      fade,
    });
  });
}

/** The columns are described at minorplanetcenter.net/iau/info/CometOrbitFormat.html */
async function loadMpcComets(): Promise<Comet[]> {
  const response = await get(
    "https://www.minorplanetcenter.net/iau/MPCORB/CometEls.txt",
  );
  const comets = (await response.text()).split("\n").flatMap((line) => {
    const number = (from: number, to: number) =>
      Number.parseFloat(line.slice(from - 1, to));
    const midnight = Date.UTC(number(15, 18), number(20, 21) - 1, 1);
    return readComet(line.slice(102, 158).trim(), {
      eccentricity: number(42, 49),
      perihelion: number(31, 39),
      perihelionDay: midnight / 86_400_000 + JULIAN_1970 + number(23, 29) - 1,
      node: number(62, 69),
      argument: number(52, 59),
      inclination: number(72, 79),
      brightness: number(92, 95),
      fade: number(97, 100) * 2.5,
    });
  });
  expect(comets.length > 0, "No comets");
  return comets;
}

/** A comet comes this close to the Sun, in au, and is at least this bright. */
const COMET_REACH = 2;
const COMET_FAINTEST = 15;

/** The comet, or nothing if it is unknown, lost, faint or far from its visit. */
function readComet(fullName: string, orbit: Omit<Comet, "name">): Comet[] {
  const { fade, ...needed } = orbit;
  const { eccentricity: e, perihelion: q, perihelionDay: tp } = orbit;
  // A "D/" comet has broken up or been lost.
  if (/^\s*\d*D\//.test(fullName)) return [];
  if (!Object.values(needed).every(Number.isFinite)) return [];
  if (q >= COMET_REACH || orbit.brightness >= COMET_FAINTEST) return [];
  // Bring a returning comet's date forward to its nearest visit.
  const period = e < 0.98 ? (q / (1 - e)) ** 1.5 * 365.25 : null;
  const visits = period ? Math.round((today() - tp) / period) : 0;
  const perihelionDay = tp + visits * (period ?? 0);
  // Planets tug at orbits, so dates more than two visits away are guesses.
  if (Math.abs(visits) > 2 || Math.abs(perihelionDay - today()) > 400)
    return [];
  return [
    {
      name:
        /\(([^)]+)\)/.exec(fullName)?.[1] ??
        (fullName.split("/")[1] ?? fullName).trim(),
      ...orbit,
      perihelionDay,
      fade: Number.isFinite(fade) ? fade : 10,
    },
  ];
}

const MOON_DISTANCE_AU = 0.0025696;

/** How many days ahead to look, how far from Earth in au, and how small. */
const FLYBY_DAYS = 45;
const FLYBY_REACH = 0.0125;
const FLYBY_FAINTEST = 27;

/** Asteroids about to pass close by. */
export function loadFlybys(): Promise<Flyby[]> {
  return firstGood([
    ["JPL close approaches", loadJplFlybys],
    ["ESA close approaches", loadEsaFlybys],
  ]);
}

async function loadJplFlybys(): Promise<Flyby[]> {
  const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const response = await get(
    `https://ssd-api.jpl.nasa.gov/cad.api?${new URLSearchParams({
      "date-min": day(Date.now() - 86_400_000),
      "date-max": day(Date.now() + FLYBY_DAYS * 86_400_000),
      "dist-max": String(FLYBY_REACH),
      "h-max": String(FLYBY_FAINTEST),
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
  return table.data.map((row) =>
    readFlyby(
      row[name],
      (Number(row[jd]) - JULIAN_1970) * 86_400_000,
      Number(row[distance]),
      Number(row[h]),
    ),
  );
}

/** A table for the year ahead. It has the day but not the hour, so noon it is. */
async function loadEsaFlybys(): Promise<Flyby[]> {
  const response = await get(
    "https://neo.ssa.esa.int/PSDB-portlet/download?file=esa_upcoming_close_app",
  );
  const table = await response.text();
  expect(/Miss Distance/.test(table), "No asteroid table");
  const rows = table.split("\n").flatMap((line) => {
    const cells = line.split("|").map((cell) => cell.trim());
    const at = Date.parse(`${cells[1]}T12:00Z`);
    const [distance, h] = [Number(cells[3]), Number(cells[7])];
    return [at, distance, h].every(Number.isFinite)
      ? [{ name: cells[0], at, distance, h }]
      : [];
  });
  expect(rows.length > 0, "No asteroids");
  return rows
    .filter(
      ({ at, distance, h }) =>
        at > Date.now() - 1.5 * 86_400_000 &&
        at < Date.now() + FLYBY_DAYS * 86_400_000 &&
        distance <= FLYBY_REACH &&
        h <= FLYBY_FAINTEST,
    )
    .map(({ name, at, distance, h }) =>
      // "2026XP5" is written "2026 XP5".
      readFlyby(name.replace(/^(\d{4})(?=[A-Z])/, "$1 "), at, distance, h),
    );
}

function readFlyby(name: string, at: number, au: number, h: number): Flyby {
  return {
    name,
    at: Math.round(at),
    moonDistances: Math.round((au / MOON_DISTANCE_AU) * 10) / 10,
    // Assumes a typical surface that reflects 14% of the light.
    metres: Math.round((1_329_000 / Math.sqrt(0.14)) * 10 ** (-h / 5)),
  };
}
