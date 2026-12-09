/**
 * Black Diamond's three areas (56-custom-black-diamond-and-shop.md, section
 * 11.2): the thirds of the Nightmare Lands' long trail, each a tier higher
 * and more fiery. The names are Claude's.
 */
export interface AreaDef {
  /** "The Embers", in a sentence "the Embers". */
  name: string;
  the: string;
  /** Whose: "the Embers’" (edge), "the Blaze’s" (56-game-text.md, the storm catching up). */
  whose: string;
  /** "THE EMBERS", on signs. */
  caps: string;
  /** Its band of the illustrated map (`public/assets/map/palettes.json`). */
  palette: 'nightmare-ash' | 'nightmare-ember' | 'nightmare-blaze';
  /** Its music piece (56, section 16). */
  music: 'nightmareAshes' | 'nightmareEmbers' | 'nightmareBlaze';
}

export const AREAS: readonly AreaDef[] = [
  {
    name: 'The Ashes',
    the: 'the Ashes',
    whose: 'the Ashes’',
    caps: 'THE ASHES',
    palette: 'nightmare-ash',
    music: 'nightmareAshes',
  },
  {
    name: 'The Embers',
    the: 'the Embers',
    whose: 'the Embers’',
    caps: 'THE EMBERS',
    palette: 'nightmare-ember',
    music: 'nightmareEmbers',
  },
  {
    name: 'The Blaze',
    the: 'the Blaze',
    whose: 'the Blaze’s',
    caps: 'THE BLAZE',
    palette: 'nightmare-blaze',
    music: 'nightmareBlaze',
  },
];

/** An area by its index (past the end: the last). */
export const areaDef = (index: number): AreaDef =>
  AREAS[Math.max(0, Math.min(AREAS.length - 1, index))]!;
