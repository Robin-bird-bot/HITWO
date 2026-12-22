/**
 * What the land is built from (Phase 10.5, section 8): the run seed, the
 * section's index and biome, and its tiles, nodes and paths. Nothing else, so
 * the same run always gets the same land and nothing needs saving.
 */
import { AREAS } from '../../../../content/areas';
import { BIOME_IDS, BIOMES } from '../../../../content/biomes';
import type { BiomeId, NodeKind, Section } from '../../../../engine';
import { HEX } from '../../mapLayout';
import type { MapGeometry } from '../geometry';
import type { NameLists } from './features';
import type { LandInput, PaletteBand } from './model';
import { paletteFor } from './palette';

type NameFile = NameLists & {
  _note?: string;
  /** Each new biome's own lists by kind, and the Oregon Coast's ocean (43-phase-12f.md, section 6). */
  biomes?: Partial<Record<BiomeId, Partial<NameLists> & { ocean?: string[] }>>;
};

const NAME_FILES = import.meta.glob<NameFile>('/public/assets/map/oregon-names.json', {
  eager: true,
  import: 'default',
});

const NAME_FILE: NameFile = Object.values(NAME_FILES)[0] ?? ({} as NameFile);

/** The Oregon place names (public/assets/map/oregon-names.json). */
export const OREGON_NAMES: NameLists = (() => {
  const raw = NAME_FILE;
  const { river, creek, pond, lookout, woods, meadow, peak, falls } = raw;
  return {
    river: river ?? [],
    creek: creek ?? [],
    pond: pond ?? [],
    lookout: lookout ?? [],
    woods: woods ?? [],
    meadow: meadow ?? [],
    peak: peak ?? [],
    falls: falls ?? [],
  };
})();

/**
 * A biome's place names: its own list for a kind replaces the shared one, and
 * kinds it leaves out use the shared list. The Oregon Coast also names its
 * ocean ("Pacific Ocean").
 */
export function namesFor(biome: BiomeId | undefined): NameLists & { ocean?: string } {
  const own = biome ? NAME_FILE.biomes?.[biome] : undefined;
  if (!own) return OREGON_NAMES;
  const out = { ...OREGON_NAMES };
  for (const k of Object.keys(OREGON_NAMES) as (keyof NameLists)[]) {
    if (own[k]?.length) out[k] = own[k];
  }
  return { ...out, ...(own.ocean?.[0] ? { ocean: own.ocean[0] } : {}) };
}

/**
 * The biome a palette belongs to (each new biome has its own palette; the
 * Nightmare Lands' three areas each have one, so a loop painted all in The
 * Blaze's still gets the Nightmare Lands' names).
 */
export const biomeOfPalette = (palette: string): BiomeId | undefined =>
  BIOME_IDS.find((b) => BIOMES[b].palette === palette) ??
  (AREAS.some((a) => a.palette === palette) ? 'nightmareLands' : undefined);

export function landInput(
  section: Section,
  geo: MapGeometry,
  {
    runSeed,
    sectionIndex,
    cellUnits,
    paletteBands,
  }: {
    runSeed: number;
    sectionIndex: number;
    cellUnits: number;
    paletteBands?: readonly PaletteBand[] | undefined;
  },
): LandInput {
  const tiles = Object.values(section.tiles)
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((t) => ({
      id: t.id,
      row: t.row,
      x: geo.centers[t.id]?.x ?? 0,
      y: geo.centers[t.id]?.y ?? 0,
      scale: geo.scales[t.id] ?? 1,
      kind: t.kind,
      special: t.special,
      nodes: t.nodes.map((n) => n.type) as NodeKind[],
    }));
  const paths = section.lines.map((l) => ({ id: l.id, kind: l.kind, pts: geo.paths[l.id] ?? [] }));
  return {
    runSeed,
    sectionIndex,
    // One band is the whole land's palette (Endless's loops: all The Blaze; 56, section 15.2).
    palette: paletteBands?.length === 1 ? paletteBands[0]!.palette : paletteFor(section.biome),
    tiles,
    paths,
    hexR: HEX.h / 2,
    cellUnits,
    ...(paletteBands && paletteBands.length > 1 ? { paletteBands: [...paletteBands] } : {}),
  };
}

/**
 * The land is made once per section and kept: nodes that change later (a
 * challenge takes one away, a Planter adds one) don't redraw it. A reload
 * draws it from the nodes as they are then.
 */
const pinned = new Map<string, LandInput>();

export function sectionLandInput(
  section: Section,
  geo: MapGeometry,
  opts: {
    runSeed: number;
    sectionIndex: number;
    cellUnits: number;
    paletteBands?: readonly PaletteBand[] | undefined;
  },
): LandInput {
  const bands = (opts.paletteBands ?? []).map((b) => `${b.fromRow}${b.palette}`).join(',');
  // The biome and the tiles' ids too: the debug panel can remake a section in place in another
  // biome, with the same trailhead id and as many tiles (79, section 3).
  const tiles = Object.keys(section.tiles).join(',');
  const id = `${opts.runSeed}:${opts.sectionIndex}:${opts.cellUnits}:${section.biome}:${section.trailheadId}:${tiles}:${bands}`;
  const hit = pinned.get(id);
  if (hit) return hit;
  const input = landInput(section, geo, opts);
  pinned.clear();
  pinned.set(id, input);
  return input;
}

/** A fingerprint of what the land is built from: a new one means a new land. */
export const landKey = (input: LandInput): string =>
  JSON.stringify([
    input.runSeed,
    input.sectionIndex,
    input.palette,
    input.cellUnits,
    input.tiles.map((t) => [t.id, Math.round(t.x), Math.round(t.y), t.nodes.join('')]),
    input.paletteBands ?? [],
  ]);
