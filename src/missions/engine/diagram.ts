/**
 * The power panel diagram's coordinate space. Every mission draws its
 * station as a ladder in this space: the supply rail along the top, the
 * return rail along the bottom, the battery on the left.
 */
export const DIAGRAM = {
  w: 1240,
  h: 520,
  /** The supply rail. */
  top: 96,
  /** The return rail. */
  ret: 452,
  /** The battery symbol's ends, at x = 70. */
  batTop: 245,
  batBottom: 315,
} as const;
