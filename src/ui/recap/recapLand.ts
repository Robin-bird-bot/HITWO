/**
 * The land of a recorded section (80, section 1.5): the hike's own, from the
 * same seed, section and nodes, at the recap's smaller scale.
 */
import { BALANCE } from '../../config/balance';
import { landCellUnits, landScale } from '../map/illustrated/device';
import { landInput, landKey } from '../map/illustrated/land/input';
import type { LandRequest } from '../map/illustrated/landService';
import type { RecapCard } from './recapPlan';

/** The land's request for a recorded section, at the recap's own scale. */
export function recapLand(card: RecapCard, seed: number): LandRequest {
  const input = landInput(card.section, card.geo.illustrated, {
    runSeed: seed,
    sectionIndex: card.rec.index,
    cellUnits: landCellUnits(),
    paletteBands: card.rec.bands,
  });
  const scale = landScale() * BALANCE.ui.recap.landScale;
  return { key: `${landKey(input)}@${scale}`, input, scale };
}
