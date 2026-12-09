/**
 * The land's colors (public/assets/map/palettes.json): one palette per biome,
 * 4 tones per land type from shadow to highlight. Read through a glob so it
 * works in the game, a worker and the tests.
 */
import { BIOMES } from '../../../../content/biomes';
import type { BiomeId } from '../../../../engine';

/** Biome 1's options, Biome 2's, then Biome 3's (43-phase-12f.md, section 6). */
export const PALETTE_NAMES = [
  'meadow',
  'coast',
  'desert',
  'lakes',
  'boreal',
  'marsh',
  'painted',
  'hardwoods',
  'alpine',
  'lava',
  'glacier',
  // The Nightmare Lands' three areas (56-custom-black-diamond-and-shop.md, section 11.4).
  'nightmare-ash',
  'nightmare-ember',
  'nightmare-blaze',
] as const;
export type PaletteName = (typeof PALETTE_NAMES)[number];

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
  /** The Oregon Coast (43-phase-12f.md, section 5): the ocean fills the land west of the tiles. */
  ocean?: boolean;
  /** Kettle lakes this many times their usual size (Lake Country's big lakes). */
  lakeScale?: number;
  /**
   * How close a kettle lake may come to a tile and to a path, in units
   * (`MAP_STYLE.land.kettle`'s `fromTile` and `fromPath` when left out). Below
   * zero, lakes may lie under tiles and paths: Lake Country's tiles out on the water.
   */
  lakeGap?: number;
  lakePathGap?: number;
  /** The Painted Hills: how many color bands the height is cut into (`stripes`). */
  stripeK?: number;
  /** Rock takes the bands too (default); Glacier Fields leave their moraine rock grey. */
  stripeRock?: boolean;
}

/** How a palette's paths look (43-phase-12f.md, section 7). */
export interface PathLookOverride {
  /** The Marshland: paved paths are drawn as boardwalks. */
  boardwalk?: boolean;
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
  /**
   * The Painted Hills: bands of color for open ground, by height, each 4 tones
   * shadow to highlight. They replace meadow and rock colors.
   */
  stripes?: string[][];
  paths?: PathLookOverride;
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

export const PALETTES: Readonly<Record<PaletteName, Palette>> = Object.fromEntries(
  PALETTE_NAMES.map((n) => [n, JSON_PALETTES[n]]),
) as Record<PaletteName, Palette>;
export const PAPER: PaperLook = JSON_PALETTES.paper;

/**
 * Each section uses its own biome's palette (41-phase-12d.md, section 5): the
 * Boreal Forest's `boreal` and the Alpine's `alpine`. Off, every section uses
 * the Meadow's, as it did from Phase 10.5 to Phase 12c.
 */
export const BIOME_PALETTES = true;

/**
 * Dev only: `?mapPalette=marsh` in the address paints every section with that
 * palette, to look at a biome's map before a run can roll it.
 */
function devPalette(): PaletteName | undefined {
  if (!import.meta.env?.DEV || typeof location === 'undefined') return undefined;
  const p = new URLSearchParams(location.search).get('mapPalette');
  return p && (PALETTE_NAMES as readonly string[]).includes(p) ? (p as PaletteName) : undefined;
}

/** A section's palette from its biome (`palette` in src/content/biomes.ts). */
export function paletteFor(biome: BiomeId): PaletteName {
  if (!BIOME_PALETTES) return 'meadow';
  const own = BIOMES[biome]?.palette;
  const known = own && (PALETTE_NAMES as readonly string[]).includes(own);
  return devPalette() ?? (known ? (own as PaletteName) : 'meadow');
}

/** The Marshland's boardwalks: does this biome draw paved paths as boardwalks? */
export function boardwalksIn(biome: BiomeId): boolean {
  return !!PALETTES[paletteFor(biome)].paths?.boardwalk;
}

/** "#AABBCC" as 0–255 numbers. */
export function rgbOf(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
