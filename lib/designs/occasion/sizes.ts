/**
 * How big things are, in metres. What is drawn follows from this and from how
 * far off its place is, so nothing can outgrow the houses behind it. If a thing
 * would be too small to see, it needs a place that is nearer, not a bigger size.
 */
export const METRES = {
  /** A flag of paper on a string: across, down, and from one to the next. */
  flag: { wide: 0.3, tall: 0.36, gap: 0.5 },
  /** A bulb on a string, and from one to the next. */
  bulb: { wide: 0.08, gap: 0.62 },
  /** Small bulbs along the edges of a wall or a roof. */
  fairy: { wide: 0.05, gap: 0.34 },
  /** A pole on the kerb of the roof. */
  pole: { tall: 1.95, wide: 0.07 },
  /** How far a string sinks between two poles, as a share of its length. */
  sag: 0.055,
  /** One bow of a chain along the kerb, and how deep it hangs. */
  bow: { wide: 1.55, deep: 0.34 },
  /** A link of a paper chain. */
  link: { wide: 0.15, tall: 0.1 },
  confetti: 0.045,
} as const;
