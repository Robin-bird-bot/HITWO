/**
 * A list that scrolls has more below what shows (with a pixel's slack for
 * rounding): its bottom fades while it does (63-phone-patch.md, section 6).
 */
export const moreBelow = (top: number, height: number, full: number): boolean =>
  top + height < full - 1;
