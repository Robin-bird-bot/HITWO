/**
 * The land's colors (public/assets/map/palettes.json): one palette per biome,
 * 4 tones per land type from shadow to highlight. Read through a glob so it
 * works in the game, a worker and the tests.
 */
import { BIOMES } from '../../../../content/biomes';
import type { BiomeId } from '../../../../engine';

export type PaletteName = 'meadow' | 'boreal' | 'alpine';

/**
 * A biome's own land rules (41-phase-12d.md, section 5): how much is forest
 * and rock, and its trees. Left out, the Meadow's (`MAP_STYLE.land`) apply.
 */
export interface LandLook {
  conifers?: number;
  forestAt?: number;
  rockAt?: number;
  crownScale?: number;
  crownStep?: number;
  /** Extra kettle lakes in the woods (Boreal). */
  lakes?: number;
  /** Alpine (42-phase-12e.md, section 16): the forest floor above the snow line is snow too. */
  snowForest?: boolean;
  /** Alpine: trees carry snow from this far below the snow line (0–1 of the height), more higher up. */
  snowTrees?: number;
}

export interface Palette {
  meadowA: string[];
  meadowB: string[];
  forestFloor: string[];
  rock: string[];
  bank: string[];
  crown: string[];
  crownShadow: string;
  autumn: string[][];
  autumnShare: number;
  snowAbove?: number;
  /** Snow's 4 tones, shadow to highlight (Alpine). */
  snow?: string[];
  land?: LandLook;
  water: { sand: string; shallows: string; water: string; deep: string; ripple: string };
  contour: string;
  haze: string;
  flowers: string[];
}

export interface PaperLook {
  base: string;
  graphite: string;
  ink: string;
  hatch: number;
}

type PalettesJson = Record<PaletteName, Palette> & { paper: PaperLook };

const FILES = import.meta.glob<PalettesJson>('/public/assets/map/palettes.json', {
  eager: true,
  import: 'default',
});
const JSON_PALETTES = Object.values(FILES)[0] as PalettesJson;

export const PALETTES: Readonly<Record<PaletteName, Palette>> = {
  meadow: JSON_PALETTES.meadow,
  boreal: JSON_PALETTES.boreal,
  alpine: JSON_PALETTES.alpine,
};
export const PAPER: PaperLook = JSON_PALETTES.paper;

/**
 * Each section uses its own biome's palette (41-phase-12d.md, section 5): the
 * Boreal Forest's `boreal` and the Alpine's `alpine`. Off, every section uses
 * the Meadow's, as it did from Phase 10.5 to Phase 12c.
 */
export const BIOME_PALETTES = true;

/**
 * A section's palette from its biome. A biome without a palette of its own
 * yet uses its slot's first biome's (43-phase-12f.md, section 4).
 */
export function paletteFor(biome: BiomeId): PaletteName {
  if (!BIOME_PALETTES) return 'meadow';
  const base = BIOMES[biome]?.base ?? 'meadow';
  if (base === 'borealForest') return 'boreal';
  if (base === 'alpine') return 'alpine';
  return 'meadow';
}

/** "#AABBCC" as 0–255 numbers. */
export function rgbOf(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
