import { type CalendarDate, yearProgress } from "@/lib/calendar/date";
import { classic } from "./classic";
import { countdown } from "./countdown";
import { daylight } from "./daylight";
import { horizon } from "./horizon";
import { loom } from "./loom";
import { moon } from "./moon";
import { n, WIDTH } from "./svg";
import type { Design } from "./types";

export const DESIGNS = {
  daylight,
  loom,
  countdown,
  horizon,
  moon,
  classic,
} satisfies Record<string, Design>;

export type DesignId = keyof typeof DESIGNS;

export const DESIGN_IDS = Object.keys(DESIGNS) as DesignId[];

/** What a link without a design gets, so existing shortcuts keep their look. */
export const DEFAULT_DESIGN: DesignId = "classic";

export function isDesignId(value: string): value is DesignId {
  return Object.hasOwn(DESIGNS, value);
}

export function renderDesign(
  id: DesignId,
  options: {
    width: number;
    height: number;
    date: CalendarDate;
    latitude: number;
    motion?: boolean;
    uid?: string;
  },
): string {
  const { width, height, date, latitude, motion = false, uid = id } = options;
  const canvasHeight = (height / width) * WIDTH;
  const inner = DESIGNS[id].draw({
    ...date,
    ...yearProgress(date),
    height: canvasHeight,
    scale: width / WIDTH,
    latitude,
    motion,
    uid: `${uid}-`,
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${WIDTH} ${n(canvasHeight)}">${inner}</svg>`;
}
