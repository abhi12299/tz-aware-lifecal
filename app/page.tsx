import { COMET_LIMIT } from "@/lib/astronomy/almanac";
import { comet } from "@/lib/astronomy/ephemeris";
import type { SkyData } from "@/lib/astronomy/feeds";
import { getSkyData } from "@/lib/astronomy/sky-data";
import { Home } from "./components/home";

/** Rebuilt in the background at most once an hour, to pick up new sky lists. */
export const revalidate = 3600;

const DAY = 86_400_000;

/** Without the comets that stay too faint to see on any day of this year. */
function withoutFaintComets(sky: SkyData): SkyData {
  const start = Date.UTC(new Date().getUTCFullYear(), 0, 1);
  const days = Array.from({ length: 367 }, (_, i) => new Date(start + i * DAY));
  return {
    ...sky,
    comets: sky.comets.filter((orbit) =>
      days.some((day) => comet(orbit, day).magnitude < COMET_LIMIT),
    ),
  };
}

export default async function Page() {
  return (
    <Home
      sky={withoutFaintComets(await getSkyData(Number.POSITIVE_INFINITY))}
    />
  );
}
