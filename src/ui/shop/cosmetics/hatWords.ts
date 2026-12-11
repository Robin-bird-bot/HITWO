/**
 * The hats' words (55-game-text.md, "Hats"): their places, the line under
 * them, trying on, and the Hat Fitter's.
 */
import type { HatSlot } from '../../../content/hats';

/** `HEAD` or `FACE`, under each hat's name. */
export const SLOT_WORDS: Readonly<Record<HatSlot, string>> = { head: 'HEAD', face: 'FACE' };

export const HATS_LINE =
  'A HIKER CAN WEAR ONE ON THEIR HEAD AND ONE ON THEIR FACE. VARIANTS DON’T WEAR HATS.';

/** `TRY IT ON · PIRATE HAT` */
export const tryItOn = (hatName: string): string => `TRY IT ON · ${hatName.toUpperCase()}`;

/** `PUT IT ON PEARL` */
export const putItOn = (name: string): string => `PUT IT ON ${name.toUpperCase()}`;

export const TAKE_IT_OFF = 'TAKE IT OFF';

/** `WEARING NOW: PEARL, FINN`, or `WEARING NOW: NOBODY`. */
export const wearingNow = (names: readonly string[]): string =>
  `WEARING NOW: ${names.length ? names.map((n) => n.toUpperCase()).join(', ') : 'NOBODY'}`;

/** A variant's face, on hover. */
export const VARIANTS_NO_HATS = 'Variants don’t wear hats.';

/** As the confirm says it: "Buy the Pirate Hat for 80 golden caps?" */
export const hatThing = (hatName: string): string => `the ${hatName}`;

// ------------------------------------------------------------ the Hat Fitter (debug)

export const FITTER = {
  /** Said by screen readers: the buttons show the game's triangles. */
  prev: 'Previous hiker',
  next: 'Next hiker',
  head: 'HEAD',
  face: 'FACE',
  save: 'SAVE',
  copy: 'COPY JSON',
  /** Drops this portrait's save, back to portraits.json's fit. */
  reset: 'USE THE FILE’S FIT',
  hint: 'Drag to move, a corner to size, the dot to tilt.',
} as const;
