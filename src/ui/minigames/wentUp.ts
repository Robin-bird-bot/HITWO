/**
 * A sound for a count that went up (76-daily-paths-geocache-and-gallery.md,
 * section 6): only when it's higher than it was, and never in a still frame,
 * which is built with counts already above zero.
 */
export const wentUp = (before: number, now: number, still = false): boolean =>
  !still && now > before;
