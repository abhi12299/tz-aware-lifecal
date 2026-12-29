import type { SkyData } from "@/lib/astronomy/feeds";
import type { CalendarDate, YearProgress } from "@/lib/calendar/date";
import type { Festival } from "@/lib/occasions/occasions";
import type { Terrain } from "@/lib/terrain/terrain";
import type { Forecast } from "@/lib/weather/forecast";
import type { CoatName } from "./cat/coat-list";
import type { Drawings } from "./occasion/scene";

export interface DesignContext extends CalendarDate, YearProgress {
  /** Drawing height. Every design draws on a canvas 1000 units wide. */
  height: number;
  /** Pixels per unit, for designs that line up with whole pixels. */
  scale: number;
  /** Where the viewer is, for designs that depend on the sky. */
  latitude: number;
  longitude: number;
  /** The exact moment, for designs that change through the day. */
  now: Date;
  timezone: string;
  /** Stars, meteor showers, comets and asteroids. */
  sky: SkyData;
  /** The weather around now, when it is known. */
  forecast?: Forecast | null;
  /** The land around the viewer, when it is known. */
  terrain?: Terrain | null;
  /** What is kept in the viewer's country, when it is known. */
  festivals?: Festival[] | null;
  /** What people put out on them. Without it only the names show. */
  drawings?: Drawings;
  /** Adds the animation. Off for the PNG, which can only hold one frame. */
  motion: boolean;
  /**
   * Prefix for ids, classes and animation names. Styles inside an inline SVG
   * apply to the whole page, so without it one drawing would move another.
   */
  uid: string;
}

/** What a design can show of the world outside. */
export type Need = "stars" | "weather" | "land";

export interface Design {
  name: string;
  description: string;
  /**
   * What it has to be told about the place and the moment. A design with this
   * changes through the day, the others only with the date.
   */
  needs?: Need[];
  /** The stored pictures that it draws then, which have to be loaded first. */
  coats?: (ctx: DesignContext) => CoatName[];
  /** Returns the inside of an <svg> with viewBox "0 0 1000 {height}". */
  draw: (ctx: DesignContext) => string;
}
