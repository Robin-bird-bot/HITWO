/**
 * The patches sewn on a trail pass (46-menu-and-trail-passes.md, section
 * 3.7). Placeholders: TODO(wyatt): what patches should be, and what earns
 * them.
 */
import { BALANCE } from '../config/balance';

export type PatchId = 'firstHike' | 'firstSummit' | 'fiveBiomes' | 'allBiomes';

/** The part of a pass's record a patch looks at. */
export interface PatchRecord {
  finished: number;
  summits: number;
  biomes: readonly string[];
}

export interface PatchDef {
  id: PatchId;
  name: string;
  /** The patch's cloth. */
  color: string;
  /** The stitched picture: a boot, a flag on a peak, a compass or a folded map. */
  icon: 'boot' | 'peak' | 'compass' | 'map';
  /** How to earn it, under its outline in the Gallery (48, section 10.1). */
  how: string;
  earned(record: PatchRecord): boolean;
  placeholder: true;
}

export const PATCHES: readonly PatchDef[] = [
  {
    id: 'firstHike',
    name: 'First Hike',
    color: '#2E7D6B',
    icon: 'boot',
    how: 'Finish a hike.',
    earned: (r) => r.finished >= 1,
    placeholder: true,
  },
  {
    id: 'firstSummit',
    name: 'First Summit',
    color: '#C1502E',
    icon: 'peak',
    how: 'Reach a summit.',
    earned: (r) => r.summits >= 1,
    placeholder: true,
  },
  {
    id: 'fiveBiomes',
    name: 'Five Biomes',
    color: '#2F6FA8',
    icon: 'compass',
    how: 'Visit five biomes.',
    earned: (r) => r.biomes.length >= 5,
    placeholder: true,
  },
  {
    id: 'allBiomes',
    name: 'Every Biome',
    color: '#D99A2B',
    icon: 'map',
    how: 'Visit every biome.',
    // The run's biomes: the Nightmare Lands (Black Diamond's only) isn't needed (Claude's call).
    earned: (r) => BALANCE.run.slots.flat().every((b) => r.biomes.includes(b)),
    placeholder: true,
  },
];

export const PATCH_BY_ID: ReadonlyMap<PatchId, PatchDef> = new Map(PATCHES.map((p) => [p.id, p]));
