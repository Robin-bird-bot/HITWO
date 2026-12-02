/** Each biome's land layers for the backdrop (docs/ASSETS.md). */
import { ASSETS } from '../../config/assets';
import type { BiomeId } from '../../engine';
import { BIOMES, type BaseBiome } from '../../content/biomes';

/** Land layers back to front, with how fast each moves when the map scrolls. */
export const BASE_LAND: Record<BaseBiome, readonly { src: string; parallax: number }[]> = {
  meadow: [
    { src: ASSETS.land.blueMountains, parallax: 0.15 },
    { src: ASSETS.land.greenRidge, parallax: 0.3 },
    { src: ASSETS.land.grassHills, parallax: 0.5 },
  ],
  // The UI overhaul (Phase 12) adds the Boreal Forest and Alpine art.
  borealForest: [],
  alpine: [],
};

/** A biome's backdrop layers: its slot's first biome's until it has art of its own (Claude's call). */
export const BIOME_LAND = (id: BiomeId): readonly { src: string; parallax: number }[] =>
  BASE_LAND[BIOMES[id].base];
