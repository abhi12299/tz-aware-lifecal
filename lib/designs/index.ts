import type { SkyData } from "@/lib/astronomy/feeds";
import { type CalendarDate, yearProgress } from "@/lib/calendar/date";
import type { Festival } from "@/lib/occasions/occasions";
import type { Terrain } from "@/lib/terrain/terrain";
import type { Forecast } from "@/lib/weather/forecast";
import type { CoatName } from "./cat/coat-list";
import { classic } from "./classic";
import { countdown } from "./countdown";
import { horizon } from "./horizon";
import { live } from "./live";
import { moon } from "./moon";
import type { Drawings } from "./occasion/scene";
import { n, WIDTH } from "./svg";
import type { Design, DesignContext, Need } from "./types";
import { window } from "./window";

export const DESIGNS = {
  live,
  window,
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

/** Whether a design has to be told about the stars, the weather or the land. */
export function isInNeedOf(id: DesignId, need: Need): boolean {
  const { needs }: Design = DESIGNS[id];
  return needs?.includes(need) ?? false;
}

/** Whether it changes through the day, and not only with the date. */
export function isHourly(id: DesignId): boolean {
  return "needs" in DESIGNS[id];
}

export interface DesignOptions {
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
}

function contextFor(id: DesignId, options: DesignOptions): DesignContext {
  const { width, height, date, motion = false, uid = id, ...viewer } = options;
  return {
    ...date,
    ...yearProgress(date),
    ...viewer,
    height: (height / width) * WIDTH,
    scale: width / WIDTH,
    motion,
    uid: `${uid}-`,
  };
}

/** The stored pictures that have to be loaded before it can be drawn. */
export function coatsOf(id: DesignId, options: DesignOptions): CoatName[] {
  const { coats }: Design = DESIGNS[id];
  return coats?.(contextFor(id, options)) ?? [];
}

/** Whether it has any stored pictures, which may come in later. */
export function hasStored(id: DesignId): boolean {
  return "coats" in DESIGNS[id];
}

export function renderDesign(id: DesignId, options: DesignOptions): string {
  const { width, height } = options;
  const context = contextFor(id, options);
  const inner = DESIGNS[id].draw(context);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${WIDTH} ${n(context.height)}">${inner}</svg>`;
}
