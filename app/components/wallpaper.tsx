"use client";

import { useId, useMemo } from "react";
import type { CalendarDate } from "@/lib/calendar/date";
import { type DesignId, renderDesign } from "@/lib/designs";

/** The size every preview is drawn at. CSS scales it to fit. */
const PREVIEW_SIZE = { width: 1179, height: 2556 };

/** One design drawn in the page, from the same code that makes the PNG. */
export function Wallpaper({
  design,
  date,
  latitude,
  motion = false,
}: {
  design: DesignId;
  date: CalendarDate;
  latitude: number;
  motion?: boolean;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const { year, month, day } = date;
  const svg = useMemo(
    () =>
      renderDesign(design, {
        ...PREVIEW_SIZE,
        date: { year, month, day },
        latitude,
        motion,
        uid,
      }),
    [design, year, month, day, latitude, motion, uid],
  );

  return (
    <div
      aria-hidden="true"
      className="h-full w-full [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: our own drawing, with no outside input in it
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
