/**
 * The landmarks that Live sky can draw: the id of each at Wikidata, which says
 * where it stands and how tall it is, and the drawing for it. To add one, add a
 * row here and a drawing under that name in `lib/designs/landmark`, then run
 * `pnpm refresh-landmarks`.
 */
export const LANDMARKS = [
  // India
  { id: "Q245347", name: "India Gate", drawing: "indiaGate" },
  { id: "Q187635", name: "Qutb Minar", drawing: "qutbMinar" },
  { id: "Q9141", name: "Taj Mahal", drawing: "tajMahal" },
  { id: "Q864862", name: "Gateway of India", drawing: "gatewayOfIndia" },
  { id: "Q739641", name: "Howrah Bridge", drawing: "howrahBridge" },
  { id: "Q1771696", name: "Charminar", drawing: "charminar" },
  { id: "Q836531", name: "Hawa Mahal", drawing: "hawaMahal" },
  { id: "Q180422", name: "Harmandir Sahib", drawing: "goldenTemple" },
  { id: "Q3595166", name: "Fort Kochi", drawing: "fishingNets" },
  { id: "Q283257", name: "Vidhana Soudha", drawing: "vidhanaSoudha" },
  { id: "Q1424358", name: "Meenakshi Temple", drawing: "maduraiTower" },
  { id: "Q1587164", name: "Kapaleeshwarar Temple", drawing: "chennaiTower" },
  // The rest of South Asia, and the South East
  { id: "Q330872", name: "Badshahi Mosque", drawing: "badshahiMosque" },
  { id: "Q500983", name: "Faisal Mosque", drawing: "faisalMosque" },
  { id: "Q497536", name: "Jatiya Sangsad Bhaban", drawing: "dhakaParliament" },
  { id: "Q889902", name: "Boudha Stupa", drawing: "boudhanath" },
  { id: "Q272153", name: "Sigiriya", drawing: "sigiriya", isLand: true },
  { id: "Q464535", name: "Shwedagon Pagoda", drawing: "shwedagon" },
  { id: "Q724970", name: "Wat Arun", drawing: "watArun" },
  { id: "Q43473", name: "Angkor Wat", drawing: "angkorWat" },
  { id: "Q190128", name: "Ha Long Bay", drawing: "haLongBay", isLand: true },
  { id: "Q83063", name: "Petronas Towers", drawing: "petronasTowers" },
  { id: "Q548679", name: "Marina Bay Sands", drawing: "marinaBaySands" },
  { id: "Q145151", name: "National Monument, Jakarta", drawing: "monas" },
  { id: "Q1484", name: "Mayon", drawing: "mayon", isLand: true },
  // East Asia
  { id: "Q125445", name: "Temple of Heaven", drawing: "hallOfPrayer" },
  { id: "Q212610", name: "Great Wall at Mutianyu", drawing: "greatWall" },
  { id: "Q798826", name: "Great Wall at Badaling", drawing: "greatWall" },
  { id: "Q223207", name: "Oriental Pearl Tower", drawing: "orientalPearl" },
  { id: "Q214855", name: "Bank of China Tower", drawing: "bankOfChina" },
  { id: "Q83101", name: "Taipei 101", drawing: "taipei101" },
  { id: "Q69134", name: "N Seoul Tower", drawing: "seoulTower" },
  { id: "Q183536", name: "Tokyo Tower", drawing: "tokyoTower" },
  { id: "Q39231", name: "Mount Fuji", drawing: "mountFuji", isLand: true },
  { id: "Q1046403", name: "To-ji", drawing: "toji" },
  { id: "Q191763", name: "Itsukushima Shrine", drawing: "greatTorii" },
  // The Gulf, Iran and Africa
  { id: "Q12495", name: "Burj Khalifa", drawing: "burjKhalifa" },
  { id: "Q656743", name: "Kingdom Centre", drawing: "kingdomCentre" },
  { id: "Q1335640", name: "Kuwait Towers", drawing: "kuwaitTowers" },
  { id: "Q1140026", name: "Azadi Tower", drawing: "azadiTower" },
  { id: "Q37200", name: "Pyramids of Giza", drawing: "pyramids" },
  { id: "Q41346", name: "Hassan II Mosque", drawing: "hassanMosque" },
  { id: "Q683632", name: "Great Mosque of Djenné", drawing: "djenneMosque" },
  { id: "Q788084", name: "Avenue of the Baobabs", drawing: "baobabs" },
  { id: "Q7296", name: "Kilimanjaro", drawing: "kilimanjaro", isLand: true },
  {
    id: "Q213360",
    name: "Table Mountain",
    drawing: "tableMountain",
    isLand: true,
  },
  // Europe
  { id: "Q243", name: "Eiffel Tower", drawing: "eiffelTower" },
  { id: "Q20892", name: "Mont-Saint-Michel", drawing: "montSaintMichel" },
  { id: "Q41225", name: "Big Ben", drawing: "elizabethTower" },
  { id: "Q39671", name: "Stonehenge", drawing: "stonehenge" },
  { id: "Q82425", name: "Brandenburg Gate", drawing: "brandenburgGate" },
  { id: "Q4176", name: "Cologne Cathedral", drawing: "cologneCathedral" },
  { id: "Q12012965", name: "Windmills of Kinderdijk", drawing: "windmills" },
  { id: "Q136661", name: "Zaanse Schans", drawing: "windmills" },
  { id: "Q1374", name: "Matterhorn", drawing: "matterhorn", isLand: true },
  { id: "Q10285", name: "Colosseum", drawing: "colosseum" },
  { id: "Q39054", name: "Leaning Tower of Pisa", drawing: "towerOfPisa" },
  { id: "Q48435", name: "Sagrada Família", drawing: "sagradaFamilia" },
  { id: "Q215003", name: "Belém Tower", drawing: "belemTower" },
  { id: "Q10288", name: "Parthenon", drawing: "parthenon" },
  { id: "Q80541", name: "Sultan Ahmed Mosque", drawing: "sultanAhmedMosque" },
  { id: "Q129846", name: "Saint Basil's Cathedral", drawing: "saintBasil" },
  { id: "Q830054", name: "Saint Sophia, Kyiv", drawing: "sophiaBellTower" },
  { id: "Q271466", name: "Hallgrímskirkja", drawing: "hallgrimskirkja" },
  // The Americas
  { id: "Q9202", name: "Statue of Liberty", drawing: "statueOfLiberty" },
  {
    id: "Q54109",
    name: "United States Capitol",
    drawing: "unitedStatesCapitol",
  },
  { id: "Q29294", name: "Willis Tower", drawing: "willisTower" },
  { id: "Q2027162", name: "Gateway Arch", drawing: "gatewayArch" },
  {
    id: "Q7987055",
    name: "Mitten Buttes",
    drawing: "mittenButtes",
    isLand: true,
  },
  { id: "Q44440", name: "Golden Gate Bridge", drawing: "goldenGateBridge" },
  { id: "Q5317", name: "Space Needle", drawing: "spaceNeedle" },
  { id: "Q134883", name: "CN Tower", drawing: "cnTower" },
  {
    id: "Q928541",
    name: "Angel of Independence",
    drawing: "angelOfIndependence",
  },
  { id: "Q1128327", name: "El Castillo, Chichén Itzá", drawing: "elCastillo" },
  { id: "Q79961", name: "Christ the Redeemer", drawing: "redeemer" },
  {
    id: "Q4155889",
    name: "National Congress of Brazil",
    drawing: "congressOfBrasilia",
  },
  { id: "Q3448354", name: "Ahu Tongariki", drawing: "moai" },
  // Oceania
  { id: "Q45178", name: "Sydney Opera House", drawing: "sydneyHarbour" },
  { id: "Q33910", name: "Uluru", drawing: "uluru", isLand: true },
  { id: "Q722125", name: "Sky Tower", drawing: "skyTower" },
] as const satisfies Row[];

interface Row {
  id: string;
  name: string;
  drawing: string;
  /** A mountain, a rock or islands: seen from farther off, and drawn as land. */
  isLand?: boolean;
}

export type DrawingName = (typeof LANDMARKS)[number]["drawing"];
