import type { CalendarDate, YearProgress } from "@/lib/calendar/date";

export interface DesignContext extends CalendarDate, YearProgress {
  /** Drawing height. Every design draws on a canvas 1000 units wide. */
  height: number;
  /** Pixels per unit, for designs that line up with whole pixels. */
  scale: number;
  /** Degrees north, used by designs that depend on the sky. */
  latitude: number;
  /** Adds the animation. Off for the PNG, which can only hold one frame. */
  motion: boolean;
  /**
   * Prefix for ids, classes and animation names. Styles inside an inline SVG
   * apply to the whole page, so without it one drawing would move another.
   */
  uid: string;
}

export interface Design {
  name: string;
  description: string;
  /** Returns the inside of an <svg> with viewBox "0 0 1000 {height}". */
  draw: (ctx: DesignContext) => string;
}
