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
  /** A pole tied to the parapet of a roof. */
  pole: { tall: 2.5, wide: 0.07 },
  /** How far a string sinks between two poles, as a share of its length. */
  sag: 0.055,
  /** The tree that a town sets up on its square. */
  tree: { wide: 7.2, tall: 12 },
  /** A ball on such a tree, and the star on its top. */
  bauble: 0.42,
  star: 0.95,
  /** A lamp post on a square. */
  post: { tall: 5, wide: 0.16 },
} as const;
