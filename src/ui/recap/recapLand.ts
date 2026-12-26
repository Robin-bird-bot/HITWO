/**
 * The land of a recorded section (80, section 1.5): the hike's own, from the
 * same seed, section and nodes, at the recap's smaller scale.
 */
import { useEffect } from 'react';
import { BALANCE } from '../../config/balance';
import { MAP_STYLE } from '../../config/mapStyle';
import { landCellUnits, landScale } from '../map/illustrated/device';
import { isHikeOver, sectionOfRecord, type GameState, type TrailRecord } from '../../engine';
import { runBiomes } from '../../engine/run';
import { mapGeometry } from '../map/illustrated/geometry';
import { landInput, landKey } from '../map/illustrated/land/input';
import type { LandRequest } from '../map/illustrated/landService';
import { sideLand } from '../map/illustrated/sideLand';
import { useMapStyle } from '../map/mapStyleSetting';
import { useLighter } from '../app/device';
import type { RecapCard } from './recapPlan';

/** The land's request for a recorded section, at the recap's own scale. */
export function recapLand(
  card: Pick<RecapCard, 'rec' | 'section'> & { geo: Pick<RecapCard['geo'], 'illustrated'> },
  seed: number,
): LandRequest {
  const input = landInput(card.section, card.geo.illustrated, {
    runSeed: seed,
    sectionIndex: card.rec.index,
    cellUnits: landCellUnits(),
    paletteBands: card.rec.bands,
  });
  const scale = landScale() * BALANCE.ui.recap.landScale;
  return { key: `${landKey(input)}@${scale}`, input, scale };
}

/**
 * The lands to have ready for a recap (97-co-op-changes.md, section 2): its
 * first maps, as many as can be held while one more is always free to draw.
 * The same requests as the recap's own, so it finds them drawn.
 */
export function recapLands(trail: TrailRecord, seed: number): LandRequest[] {
  return trail.sections.slice(0, MAP_STYLE.sideLand.keep - 1).map((rec) => {
    const section = sectionOfRecord(rec);
    const at = { runSeed: seed, sectionIndex: rec.index };
    const illustrated = mapGeometry(section, { style: 'illustrated', ...at });
    return recapLand({ rec, section, geo: { illustrated } }, seed);
  });
}

/**
 * Whether the recap's lands should be drawn by now: the hike is over, or (not
 * with Lighter effects, whose device has the hike's own map to draw) someone
 * is [2] rows from the last checkpoint, or in.
 */
export function recapSoon(state: GameState, light: boolean): boolean {
  if (!state.trail) return false;
  if (isHikeOver(state)) return true;
  if (light || state.endless || state.sectionIndex < runBiomes(state).length - 1) return false;
  const { tiles, checkpointId } = state.section;
  const top = tiles[checkpointId]?.row ?? Infinity;
  return state.hikers.some(
    (h) =>
      h.status === 'checkedIn' ||
      (h.status === 'active' &&
        (tiles[h.tileId]?.row ?? 0) >= top - BALANCE.ui.recap.landsFromRows),
  );
}

/**
 * Draws the recap's lands ahead of it and keeps them through the score, so
 * TRAIL RECAP has them too. Let go with the hike's screen.
 */
export function useRecapLands(state: GameState): void {
  const light = useLighter();
  const wanted = useMapStyle() === 'illustrated' && recapSoon(state, light);
  const { trail, seed } = state;
  // Only the maps count: they're the same from the section's start to the hike's end.
  const at = wanted ? `${seed}:${trail!.sections.map((s) => s.index).join()}` : '';
  useEffect(() => {
    if (!at || !trail) return;
    const offs = recapLands(trail, seed).map((r) => sideLand.want(r));
    return () => {
      for (const off of offs) off();
    };
    // `at` says which maps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);
}
