"use client";

import { useEffect, useId, useMemo, useSyncExternalStore } from "react";
import type { SkyData } from "@/lib/astronomy/feeds";
import { momentInTimezone } from "@/lib/calendar/date";
import {
  type DesignId,
  hasStored,
  isInNeedOf,
  renderDesign,
} from "@/lib/designs";
import { countCoats, missedCoats, onCoat } from "@/lib/designs/cat/coats";
import { fetchMissedCoats } from "@/lib/designs/cat/coats-page";
import type { Drawings } from "@/lib/designs/occasion/scene";
import type { Festival } from "@/lib/occasions/occasions";
import type { Terrain } from "@/lib/terrain/terrain";
import type { Forecast } from "@/lib/weather/forecast";
import type { Viewer } from "./use-device";

/** The shape of the screen in the previews. */
const SCREEN = { width: 1179, height: 2556 };

/** One design drawn in the page, from the same code that makes the PNG. */
export function Wallpaper({
  design,
  viewer,
  sky,
  forecast,
  terrain,
  festivals,
  drawings,
  width = 640,
  motion = false,
}: {
  design: DesignId;
  viewer: Viewer;
  sky: SkyData;
  forecast: Forecast | null;
  terrain: Terrain | null;
  festivals: Festival[] | null;
  drawings: Drawings | undefined;
  /** About how many pixels wide it shows. Its photos are made to that size. */
  width?: number;
  motion?: boolean;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  // The others have no weather or land, so they need not be drawn again for it.
  const weather = isInNeedOf(design, "weather") ? forecast : null;
  const land = isInNeedOf(design, "land") ? terrain : null;
  const kept = isInNeedOf(design, "land") ? festivals : null;
  const put = isInNeedOf(design, "land") ? drawings : undefined;
  // Dots is laid out in whole pixels, so it needs all of them.
  const across = design === "classic" ? SCREEN.width : width;
  // Drawn without its cat first, and again when that has come in.
  const arrivals = useSyncExternalStore(onCoat, countCoats, () => 0);
  const cats = hasStored(design) ? arrivals : 0;
  // biome-ignore lint/correctness/useExhaustiveDependencies: see cats
  const svg = useMemo(
    () =>
      renderDesign(design, {
        width: across,
        height: (across * SCREEN.height) / SCREEN.width,
        ...viewer.place,
        date: viewer.date,
        now: momentInTimezone(viewer.date, viewer.minutes, viewer.timezone),
        timezone: viewer.timezone,
        sky,
        forecast: weather,
        terrain: land,
        festivals: kept,
        drawings: put,
        motion,
        uid,
      }),
    [design, viewer, sky, weather, land, kept, put, across, motion, uid, cats],
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: looks after each drawing
  useEffect(() => {
    // Without its cat the picture is still a picture.
    if (missedCoats().length > 0) fetchMissedCoats().catch(() => {});
  }, [svg]);

  return (
    <div
      aria-hidden="true"
      className="h-full w-full [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: our own drawing, with outside data only as checked numbers and names drawn as outlines
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
