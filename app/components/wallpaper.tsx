"use client";

import { useId, useMemo } from "react";
import type { SkyData } from "@/lib/astronomy/feeds";
import { momentInTimezone } from "@/lib/calendar/date";
import { type DesignId, renderDesign } from "@/lib/designs";
import type { Terrain } from "@/lib/terrain/terrain";
import type { Forecast } from "@/lib/weather/forecast";
import type { Viewer } from "./use-device";

/** The size every preview is drawn at. CSS scales it to fit. */
const PREVIEW_SIZE = { width: 1179, height: 2556 };

/** One design drawn in the page, from the same code that makes the PNG. */
export function Wallpaper({
  design,
  viewer,
  sky,
  forecast,
  terrain,
  motion = false,
}: {
  design: DesignId;
  viewer: Viewer;
  sky: SkyData;
  forecast: Forecast | null;
  terrain: Terrain | null;
  motion?: boolean;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const svg = useMemo(
    () =>
      renderDesign(design, {
        ...PREVIEW_SIZE,
        ...viewer.place,
        date: viewer.date,
        now: momentInTimezone(viewer.date, viewer.minutes, viewer.timezone),
        timezone: viewer.timezone,
        sky,
        forecast,
        terrain,
        motion,
        uid,
      }),
    [design, viewer, sky, forecast, terrain, motion, uid],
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
