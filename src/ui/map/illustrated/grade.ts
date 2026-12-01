/**
 * The land's grade for the moment (Phase 10.5, section 9): night, the
 * weather, and the route view, plus warm glows at night where hikers camp
 * (a Campsite with hikers on it, or a shelter someone slept in). Sit by the
 * Fire glows too once it's built (it's still held).
 */
import type { GameState, WeatherId } from '../../../engine';
import type { MapGeometry } from './geometry';
import type { Grade } from './landGl';

export interface GradeOverride {
  night?: boolean;
  weather?: WeatherId;
}

/**
 * The land's own weather (41-phase-12d.md, section 6): the painted weather
 * over the map draws the rain, snow and heat now, so the land only bends
 * under the heat (`shimmer`, land pixels). Without it (the debug map), the
 * land's old weather grades still apply.
 */
export interface LandWeather {
  shimmer: number;
}

export function landGrade(
  state: GameState,
  routes: boolean,
  land: { x0: number; y0: number },
  geo: MapGeometry,
  force: GradeOverride = {},
  painted: LandWeather | null = null,
): Omit<Grade, 'time'> {
  const night = force.night ?? state.phase === 'night';
  // With the painted weather on, the land has no weather grade of its own.
  const weather = painted ? 'clear' : (force.weather ?? state.weather?.today ?? 'clear');
  const glows: { x: number; y: number }[] = [];
  if (night) {
    for (const t of Object.values(state.section.tiles)) {
      const here = state.hikers.filter((h) => h.tileId === t.id && h.status === 'active');
      if (!here.length) continue;
      const camp = t.special === 'campsite';
      const shelter = !!t.shelters?.length && here.some((h) => h.slept);
      const c = geo.centers[t.id];
      if ((camp || shelter) && c) glows.push({ x: c.x - land.x0, y: c.y - land.y0 });
    }
  }
  return {
    night: night ? 1 : 0,
    rain: weather === 'rain' ? 1 : 0,
    snow: weather === 'snow' ? 1 : 0,
    heat: weather === 'heatwave' ? 1 : 0,
    routes: routes ? 1 : 0,
    streaks: weather === 'rain' ? 1 : 0,
    shimmer: painted?.shimmer ?? 0,
    glows,
  };
}
