"use client";

import { useId, useMemo } from "react";
import type { SkyData } from "@/lib/astronomy/feeds";
import { momentInTimezone } from "@/lib/calendar/date";
import { type DesignId, renderDesign } from "@/lib/designs";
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
  const weather = design === "live" ? forecast : null;
  const land = design === "live" ? terrain : null;
  const kept = design === "live" ? festivals : null;
  const put = design === "live" ? drawings : undefined;
  // Dots is laid out in whole pixels, so it needs all of them.
  const across = design === "classic" ? SCREEN.width : width;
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
    [design, viewer, sky, weather, land, kept, put, across, motion, uid],
  );

  return (
    <div
      aria-hidden="true"
      className="h-full w-full [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: our own drawing, with outside data only as checked numbers and names drawn as outlines
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
