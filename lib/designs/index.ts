import type { SkyData } from "@/lib/astronomy/feeds";
import { type CalendarDate, yearProgress } from "@/lib/calendar/date";
import type { Festival } from "@/lib/occasions/occasions";
import type { Terrain } from "@/lib/terrain/terrain";
import type { Forecast } from "@/lib/weather/forecast";
import { classic } from "./classic";
import { countdown } from "./countdown";
import { horizon } from "./horizon";
import { live } from "./live";
import { moon } from "./moon";
import type { Drawings } from "./occasion/scene";
import { n, WIDTH } from "./svg";
import type { Design } from "./types";

export const DESIGNS = {
  live,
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
    now: Date;
    timezone: string;
    latitude: number;
    longitude: number;
    sky: SkyData;
    forecast?: Forecast | null;
    terrain?: Terrain | null;
    festivals?: Festival[] | null;
    drawings?: Drawings;
    motion?: boolean;
    uid?: string;
  },
): string {
  const { width, height, date, motion = false, uid = id, ...viewer } = options;
  const canvasHeight = (height / width) * WIDTH;
  const inner = DESIGNS[id].draw({
    ...date,
    ...yearProgress(date),
    ...viewer,
    height: canvasHeight,
    scale: width / WIDTH,
    motion,
    uid: `${uid}-`,
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${WIDTH} ${n(canvasHeight)}">${inner}</svg>`;
}
