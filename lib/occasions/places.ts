/**
 * Groups of timezones, since a timezone is the only thing that names a country
 * here. A name that ends in "/" stands for all of them that start so. Phones
 * still send some old names, such as Asia/Calcutta, so both are listed.
 */
const zones = (names: string) => names.trim().split(/\s+/);

export const INDIA = zones("Asia/Kolkata Asia/Calcutta");
export const NEPAL = zones("Asia/Kathmandu Asia/Katmandu");
export const VIETNAM = zones("Asia/Ho_Chi_Minh Asia/Saigon");
export const TURKEY = zones("Europe/Istanbul Asia/Istanbul");
const SINGAPORE = zones("Asia/Singapore");
const MALAYSIA = zones("Asia/Kuala_Lumpur Asia/Kuching");
export const MALAY = [...SINGAPORE, ...MALAYSIA, ...zones("Asia/Brunei")];
export const INDONESIA = zones(
  "Asia/Jakarta Asia/Pontianak Asia/Makassar Asia/Jayapura",
);
const SRI_LANKA = zones("Asia/Colombo");

/** Where Tamil families brought the festival, and it is a public holiday. */
export const TAMIL = [...SINGAPORE, ...MALAYSIA, ...SRI_LANKA];

export const CHINESE = [
  ...zones("Asia/Shanghai Asia/Urumqi Asia/Hong_Kong Asia/Macau Asia/Taipei"),
  ...SINGAPORE,
  ...MALAYSIA,
];

/** Where Eid waits for a crescent seen in the country itself. */
export const OWN_CRESCENT = [
  ...INDIA,
  ...zones("Asia/Karachi Asia/Dhaka Asia/Muscat Africa/Casablanca"),
];
export const ARAB = zones(`
  Asia/Riyadh Asia/Dubai Asia/Qatar Asia/Bahrain Asia/Kuwait Asia/Aden
  Asia/Baghdad Asia/Amman Asia/Beirut Asia/Damascus Asia/Gaza Asia/Hebron
  Africa/Cairo Africa/Tripoli Africa/Tunis Africa/Algiers Africa/Khartoum`);

/** Where Christmas is kept on 7 January, by the older calendar. */
export const CHRISTMAS_LATE = zones(`
  Europe/Moscow Europe/Kaliningrad Europe/Samara Europe/Volgograd Europe/Kirov
  Europe/Saratov Europe/Astrakhan Europe/Ulyanovsk Asia/Yekaterinburg Asia/Omsk
  Asia/Novosibirsk Asia/Barnaul Asia/Tomsk Asia/Novokuznetsk Asia/Krasnoyarsk
  Asia/Irkutsk Asia/Chita Asia/Yakutsk Asia/Vladivostok Asia/Magadan
  Asia/Sakhalin Asia/Kamchatka Europe/Belgrade Europe/Podgorica Europe/Skopje
  Europe/Minsk Asia/Tbilisi Africa/Addis_Ababa Africa/Cairo`);

const AFRICA = zones(`
  Africa/Johannesburg Africa/Windhoek Africa/Gaborone Africa/Harare
  Africa/Lusaka Africa/Maputo Africa/Luanda Africa/Nairobi Africa/Kampala
  Africa/Kigali Africa/Dar_es_Salaam Africa/Lagos Africa/Accra Africa/Abidjan
  Africa/Douala Africa/Kinshasa Africa/Lubumbashi Africa/Blantyre
  Africa/Brazzaville Africa/Libreville Africa/Bujumbura Africa/Bangui
  Africa/Maseru Africa/Mbabane Africa/Monrovia Africa/Lome Africa/Porto-Novo
  Africa/Malabo Africa/Sao_Tome Africa/Ceuta`);
const WEST = zones("America/ Europe/ Atlantic/ Australia/ Pacific/");
const EAST = [
  ...zones("Asia/Manila Asia/Hong_Kong Asia/Macau Asia/Seoul Asia/Beirut"),
  ...zones("Asia/Dili Indian/Mauritius Indian/Reunion Indian/Mahe"),
  ...zones("Indian/Antananarivo Indian/Christmas Indian/Cocos"),
  ...INDIA,
  ...MALAYSIA,
  ...SINGAPORE,
];

/** Where it is kept on 25 December, but for those above and Turkey. */
export const CHRISTMAS = [...WEST, ...AFRICA, ...EAST, "Asia/Tokyo"];

/** Where people meet at midnight to see the year in, with fireworks. */
export const MIDNIGHT = [
  ...WEST,
  ...AFRICA,
  ...EAST,
  ...VIETNAM,
  ...INDONESIA,
  ...CHRISTMAS_LATE.filter((zone) => zone !== "Africa/Addis_Ababa"),
  ...zones("Asia/Dubai Asia/Bangkok Asia/Taipei Asia/Colombo Asia/Yerevan"),
];

/**
 * Where 1 January is a holiday, but not one with fireworks. Countries with
 * another new year of their own, such as Nepal, Iran and Ethiopia, are on no
 * list.
 */
export const QUIET_MIDNIGHT = zones("Asia/Tokyo Asia/Shanghai Asia/Urumqi");

export const isAmong = (timezone: string, names: string[]) =>
  names.some((name) =>
    name.endsWith("/") ? timezone.startsWith(name) : timezone === name,
  );
