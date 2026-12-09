/**
 * Black Diamond's backdrop by area (56-custom-black-diamond-and-shop.md,
 * section 11.4): a grade over the land and sky that warms from The Ashes'
 * cold grey to The Blaze's firelight, and the glow it adds. The numbers are
 * in `BALANCE.ui.nightmare.backdrop`.
 */
import { BALANCE } from '../../config/balance';

const B = BALANCE.ui.nightmare.backdrop;
/** The ember glow, `#FF6A2A`. */
const EMBER = '255,106,42';
/** The Blaze's sky. */
const FIRE = '255,122,42';

export interface AreaGrade {
  /** A CSS filter over the land and sky. */
  filter: string;
  /** A glow over it all, if the area has one. */
  glow?: string;
}

/** An area's grade (past the last: the last's). */
export function areaGrade(area: number): AreaGrade {
  const i = Math.max(0, Math.min(area, B.grades.length - 1));
  const filter = B.grades[i] ?? '';
  // The Embers: an ember glow along the bottom.
  if (i === 1) {
    return {
      filter,
      glow: `linear-gradient(to top, rgba(${EMBER},${B.emberGlow}) 0%, rgba(${EMBER},0) 30%)`,
    };
  }
  // The Blaze: an orange glow in the sky, and the firelight along the bottom.
  if (i >= 2) {
    return {
      filter,
      glow:
        `linear-gradient(to bottom, rgba(${FIRE},${B.blazeSkyGlow}) 0%, rgba(${FIRE},0) 45%), ` +
        `linear-gradient(to top, rgba(${EMBER},${B.blazeGroundGlow}) 0%, rgba(${EMBER},0) 35%)`,
    };
  }
  return { filter };
}
