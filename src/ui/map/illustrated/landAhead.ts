/**
 * The hike's land, asked for before the trail screen is up
 * (97-co-op-changes.md, section 1.2): as soon as there's a hike, while the
 * packing screen closes and under the loading screen. The same request as the
 * trail screen's own, so it finds the land drawn, or on its way.
 */
import { useEffect } from 'react';
import type { GameState, Section } from '../../../engine';
import { gameStore } from '../../app/gameStore';
import { paletteBandsFor } from '../areaLook';
import { MAP_STYLE_SETTING } from '../mapStyleSetting';
import { landCellUnits, landScale } from './device';
import { mapGeometry, type MapGeometry } from './geometry';
import { landKey, sectionLandInput } from './land/input';
import type { PaletteBand } from './land/model';
import { requestLand, type LandRequest } from './landService';

/** A section's land as this device draws it. */
export function hikeLand(
  section: Section,
  geo: MapGeometry,
  at: { runSeed: number; sectionIndex: number; bands: readonly PaletteBand[] },
): LandRequest {
  const input = sectionLandInput(section, geo, {
    runSeed: at.runSeed,
    sectionIndex: at.sectionIndex,
    cellUnits: landCellUnits(),
    ...(at.bands.length ? { paletteBands: at.bands } : {}),
  });
  return { key: landKey(input), input, scale: landScale() };
}

/** The land of the section this hike is on, as the trail screen will ask for it. */
export function landOf(state: GameState): LandRequest {
  const at = { runSeed: state.seed, sectionIndex: state.sectionIndex };
  const geo = mapGeometry(state.section, { style: 'illustrated', ...at });
  return hikeLand(state.section, geo, { ...at, bands: paletteBandsFor(state) ?? [] });
}

/** Asks for each hike's first land as it opens. Once the trail screen is up, it asks for its own. */
export function useLandAhead(): void {
  useEffect(() => {
    let was: string | undefined;
    const look = () => {
      const state = gameStore.getState();
      const now = state ? `${state.seed}:${state.sectionIndex}` : undefined;
      if (now === was) return;
      const opened = was === undefined;
      was = now;
      if (state && opened && MAP_STYLE_SETTING.get() === 'illustrated') requestLand(landOf(state));
    };
    look();
    return gameStore.subscribe(look);
  }, []);
}
