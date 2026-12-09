/**
 * The biomes (43-phase-12f.md, section 4): one table for everything a biome
 * is called and what it borrows until it has its own.
 *
 * Each run picks one biome per slot (`BALANCE.run.slots`). A new biome has
 * no backdrop art, sounds or music of its own yet, so it uses its slot's
 * first biome's (`base`): Biome 1 options the Meadow's, Biome 2 options the
 * Boreal Forest's, Biome 3 options the Alpine's (Claude's call). What
 * changes by biome (nodes, weather, resources, trail lines) is in
 * `BALANCE.biomes`.
 */
import type { BiomeId } from '../engine/types';

/** A slot's first biome, whose art, sounds and music a new biome borrows. */
export type BaseBiome = 'meadow' | 'borealForest' | 'alpine';

export interface BiomeDef {
  id: BiomeId;
  /** "Oregon Coast". */
  name: string;
  /** "the Oregon Coast", in a sentence. */
  the: string;
  /** "OREGON COAST", on signs and the map's corner box. */
  caps: string;
  /** Which biome of the run it can be: 0, 1 or 2. */
  slot: 0 | 1 | 2;
  /** The illustrated map's palette (`public/assets/map/palettes.json`). */
  palette: string;
  /** Whose backdrop layers, ambience and music it uses until it has its own. */
  base: BaseBiome;
  /**
   * Its own ambience beds, `amb.<beds>.day` and `.night` (44-phase-12g.md,
   * section 11); without them it uses its slot's.
   */
  beds?: 'coast' | 'desert' | 'glacier' | 'lava';
  /**
   * Its line on the biome card, for a biome with an effect
   * (56-custom-black-diamond-and-shop.md, section 10.2).
   */
  effectLine?: string;
  /** The shopkeeper's tip on What's ahead (section 3). Claude's call: placeholders. */
  tip: string;
  /** A Biome 3's peak, on Summit Reached (section 12). Claude's call. */
  summitName?: string;
  /**
   * Its color on a trail pass's BIOMES VISITED hexes
   * (46-menu-and-trail-passes.md, section 2.3).
   */
  passColor: string;
  /**
   * Its name on the menu's biome tag and a pass's footer: "THE MEADOW", or
   * its `caps` (the prototype's: only the Meadow and the Alpine take "THE").
   */
  tag: string;
}

/** Each biome's pass color (46, section 2.3). */
const PASS_COLOR: Record<BiomeId, string> = {
  meadow: '#7FA66A',
  oregonCoast: '#4E9A9D',
  highDesert: '#D9A066',
  lakeCountry: '#5E8FB8',
  borealForest: '#2F5B4D',
  marshland: '#6E9C7E',
  paintedHills: '#B86A8A',
  autumnHardwoods: '#D98A3A',
  alpine: '#BFD3E6',
  lavaLands: '#C1502E',
  glacierFields: '#8FC4D9',
  nightmareLands: '#5A4A44',
};

const def = (
  id: BiomeId,
  name: string,
  slot: 0 | 1 | 2,
  palette: string,
  tip: string,
  more: Partial<BiomeDef> = {},
): BiomeDef => ({
  id,
  name,
  the: `the ${name}`,
  caps: name.toUpperCase(),
  slot,
  palette,
  base: (['meadow', 'borealForest', 'alpine'] as const)[slot],
  tip,
  passColor: PASS_COLOR[id],
  tag: name.toUpperCase(),
  ...more,
});

export const BIOMES: Readonly<Record<BiomeId, BiomeDef>> = {
  meadow: def(
    'meadow',
    'Meadow',
    0,
    'meadow',
    'Easy walking out there. Good place to stock up before the hills.',
    { tag: 'THE MEADOW' },
  ),
  oregonCoast: def(
    'oregonCoast',
    'Oregon Coast',
    0,
    'coast',
    'Bring something warm. The wind off the ocean goes right through your fur!',
    { beds: 'coast' },
  ),
  highDesert: def(
    'highDesert',
    'High Desert',
    0,
    'desert',
    'Fill every bottle you’ve got. Out there the water hides.',
    { beds: 'desert' },
  ),
  lakeCountry: def(
    'lakeCountry',
    'Lake Country',
    0,
    'lakes',
    'So many lakes! Some trail markers are right out on the water.',
    { the: 'Lake Country' },
  ),
  borealForest: def(
    'borealForest',
    'Boreal Forest',
    1,
    'boreal',
    'Rain most days up there. Keep your bedroll dry.',
  ),
  marshland: def(
    'marshland',
    'Marshland',
    1,
    'marsh',
    'Stay on the boardwalks. The mud wants your shoes.',
  ),
  paintedHills: def(
    'paintedHills',
    'Painted Hills',
    1,
    'painted',
    'Watch the ground! Old bones everywhere in those hills.',
    // Wyatt (Dec 2): "Add Desert Monolith to painted hills as well."
    { beds: 'desert' },
  ),
  autumnHardwoods: def(
    'autumnHardwoods',
    'Autumn Hardwoods',
    1,
    'hardwoods',
    'The leaves are turning! Mushrooms everywhere under them.',
  ),
  alpine: def(
    'alpine',
    'Alpine',
    2,
    'alpine',
    'Snow and whiteouts up top. It’s the last push to the summit!',
    { summitName: 'Mount Jefferson', tag: 'THE ALPINE' },
  ),
  lavaLands: def(
    'lavaLands',
    'Lava Lands',
    2,
    'lava',
    'That black rock is sharp! Watch your paws on the lava, all the way to the crater rim.',
    { the: 'the Lava Lands', summitName: 'Newberry Crater Rim', beds: 'lava' },
  ),
  glacierFields: def(
    'glacierFields',
    'Glacier Fields',
    2,
    'glacier',
    'Ice the whole way up. Mind the blue cracks, they go down forever.',
    { the: 'the Glacier Fields', summitName: 'Mount Hood', beds: 'glacier' },
  ),
  // 56-custom-black-diamond-and-shop.md, section 10.1: in no run slot (Black
  // Diamond's trail and Custom pick it); it ends on a summit, so it's a slot-2
  // biome, with the Boreal Forest's backdrop until it has its own and the
  // Lava Lands' ambience. Three Fingered Jack is Claude's call.
  nightmareLands: def(
    'nightmareLands',
    'Nightmare Lands',
    2,
    'nightmare-ember',
    'It all burned up there. What’s left goes fast, so only take what you need.',
    {
      the: 'the Nightmare Lands',
      base: 'borealForest',
      beds: 'lava',
      summitName: 'Three Fingered Jack',
      effectLine: 'BURNED · ABUNDANCE DROPS ×2',
    },
  ),
};

/** Every biome, in slot order. */
export const BIOME_IDS: readonly BiomeId[] = Object.keys(BIOMES) as BiomeId[];

/** A biome's entry (an unknown id, from a damaged save, reads as the Meadow). */
export const biome = (id: BiomeId | string | undefined): BiomeDef =>
  BIOMES[(id ?? 'meadow') as BiomeId] ?? BIOMES.meadow;
