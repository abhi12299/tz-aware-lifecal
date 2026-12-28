import type { NAMES } from "@/lib/terrain/region-map";
import type { Custom } from "./occasions";

/**
 * A country or a part of one, by its code in ISO 3166. A few countries are only
 * on the map in parts.
 */
export type Code = (typeof NAMES)[number] | "ID" | "IN" | "LK" | "MY" | "PH";

/**
 * Whether a holiday is kept at a place in the way that is drawn. A calendar only
 * says that a country has the day, so this can take a drawing away, but it never
 * adds a day. The sources are in HOLIDAYS.md.
 */
export type Truth =
  | "drawn"
  /** The day is kept, but in another way, so there is only its name. */
  | "named"
  /** It is hardly kept there. */
  | "none";

interface Rule {
  /** What holds in all places that are not listed. */
  other: Truth;
  drawn?: Code[];
  named?: Code[];
  none?: Code[];
  /** Where nothing is put out on the evening before. */
  noEve?: Code[];
}

/** Parts of India where few people keep the days of the Hindu calendar. */
const HILLS: Code[] = ["IN-ML", "IN-MZ", "IN-NL"];
const FAR: Code[] = [...HILLS, "IN-LD"];

const RULES: Partial<Record<Custom, Rule>> = {
  party: { other: "drawn", named: ["BN", "SO"] },
  tree: { other: "drawn", named: ["BD", "BN", "SD"], none: ["PK"] },
  tree7: { other: "drawn", named: ["SD"] },
  lanterns: {
    other: "named",
    drawn: ["CN", "HK", "MO", "MY", "SG", "TW", "VN", "PH", "ID"],
    named: ["CN-XJ", "CN-XZ", "ID-AC"],
  },
  lamps: {
    other: "drawn",
    named: ["MM", "LK", "IN-AR", "IN-KL", "IN-LA", "IN-MN"],
    // The districts in the middle, the north and the east of Sri Lanka.
    drawn: [
      "LK-21",
      "LK-22",
      "LK-23",
      "LK-41",
      "LK-42",
      "LK-43",
      "LK-44",
      "LK-45",
      "LK-51",
      "LK-52",
      "LK-53",
    ],
    none: ["IN-MZ", "IN-NL", "IN-LD", "MY-13"],
  },
  colors: {
    other: "drawn",
    named: ["BD", "MU", "IN-AR", "IN-LA", "IN-PY", "IN-SK", "IN-AN", ...HILLS],
    none: ["IN-KL", "IN-TN", "IN-LD"],
    // The fire there is of another kind, or on another evening.
    noEve: ["NP", "IN-MN"],
  },
  kites: { other: "named", drawn: ["IN-DL", "IN-UP"] },
  kitefest: {
    other: "named",
    drawn: ["IN-GJ", "IN-RJ", "IN-TS", "IN-MP", "IN-MH", "IN-DH"],
    none: FAR,
  },
  pot: {
    other: "named",
    drawn: [
      "IN-MH",
      "IN-GJ",
      "IN-GA",
      "IN-CG",
      "IN-MP",
      "IN-TN",
      "IN-AP",
      "IN-TS",
    ],
    none: FAR,
  },
  thread: {
    other: "named",
    drawn: [
      "IN-BR",
      "IN-CG",
      "IN-DL",
      "IN-GJ",
      "IN-HP",
      "IN-HR",
      "IN-JH",
      "IN-MH",
      "IN-MP",
      "IN-OD",
      "IN-PB",
      "IN-RJ",
      "IN-TS",
      "IN-UK",
      "IN-UP",
      "IN-WB",
    ],
    none: ["IN-KL", "IN-TN", ...FAR],
  },
  pumpkin: {
    other: "named",
    // In India the owner of lifecal wants it.
    drawn: ["US", "CA", "GB", "IE", "IS", "DK", "DE", "IN"],
  },
  moon: { other: "drawn", named: ["CN-XJ", "CN-XZ"] },
  boat: {
    other: "drawn",
    named: [
      "CN-BJ",
      "CN-GS",
      "CN-HA",
      "CN-HE",
      "CN-HL",
      "CN-JL",
      "CN-LN",
      "CN-NM",
      "CN-NX",
      "CN-QH",
      "CN-SD",
      "CN-SN",
      "CN-SX",
      "CN-TJ",
      "CN-XJ",
      "CN-XZ",
    ],
  },
  tents: { other: "named", drawn: ["KZ", "KG"] },
  // People on Åland raise a pole and light no fire.
  fire: { other: "drawn", named: ["FI-01"] },
  water: { other: "drawn", named: ["TH-94", "TH-95", "TH-96"] },
};

/** Whether the evening before has a drawing too, if the day has one. */
export const hasEve = (
  custom: Custom,
  country: string,
  region: string | null,
) => !RULES[custom]?.noEve?.some((one) => one === region || one === country);

/** Whether a day belongs to that part of a country more than to others. */
export const isAtHome = (custom: Custom, region: string | null) =>
  RULES[custom]?.drawn?.some((one) => one === region) ?? false;

/** The part of a country counts before the country itself. */
export function truthAt(
  custom: Custom,
  country: string,
  region: string | null,
): Truth {
  const rule = RULES[custom];
  if (!rule) return "drawn";
  for (const code of [region, country])
    for (const truth of ["none", "named", "drawn"] as const)
      if (code && rule[truth]?.some((one) => one === code)) return truth;
  return rule.other;
}
