/**
 * The booklet trail's land (81-booklet-second-edition.md, section 6): one
 * land for Movement, the Action Wheel and Day and Night, drawn beside the
 * hike's own (`sideLand`), at a smaller scale. The booklet asks for it as it
 * opens and holds on to it until it closes, so it's ready by page 5.
 */
import { MAP_STYLE } from '../../../config/mapStyle';
import { landCellUnits, landScale } from '../../map/illustrated/device';
import { mapGeometry, type MapGeometry } from '../../map/illustrated/geometry';
import { landInput, landKey } from '../../map/illustrated/land/input';
import type { LandRequest, LandStatus } from '../../map/illustrated/landService';
import { useSideLand } from '../../map/illustrated/sideLand';
import { useMapStyle, type MapStyle } from '../../map/mapStyleSetting';
import { DEMO_SEED, trailGame, trailSection } from './demoState';

/** The trail's shape in each map style; it never changes, so it's worked out once. */
const shapes = new Map<MapStyle, MapGeometry>();
export function bookGeometry(style: MapStyle): MapGeometry {
  let geo = shapes.get(style);
  if (!geo) {
    geo = mapGeometry(trailSection(trailGame()), { style, runSeed: DEMO_SEED, sectionIndex: 0 });
    shapes.set(style, geo);
  }
  return geo;
}

const asked = new Map<string, LandRequest>();

/** The land's request at this device's scale. */
export function bookLandRequest(): LandRequest {
  const cellUnits = landCellUnits();
  const scale = landScale() * MAP_STYLE.booklet.landScale;
  const id = `${cellUnits}@${scale}`;
  let req = asked.get(id);
  if (!req) {
    const input = landInput(trailSection(trailGame()), bookGeometry('illustrated'), {
      runSeed: DEMO_SEED,
      sectionIndex: 0,
      cellUnits,
    });
    req = { key: `${landKey(input)}@${scale}`, input, scale };
    asked.set(id, req);
  }
  return req;
}

/** The trail's land, asked for (and held) while this is on the page; nothing for the Classic map. */
export function useBookLand(): LandStatus {
  const style = useMapStyle();
  return useSideLand(style === 'illustrated' ? bookLandRequest() : null);
}
