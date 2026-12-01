/**
 * The title plays wildlife, not music (41-phase-12d.md, section 7): the
 * Meadow's trail ambience, following the pixel scene's own sky and weather.
 * By day the Meadow's day bed with birds, a woodpecker and twigs; from dusk
 * to dawn its night bed with owls and frogs; and rain, snow or wind on top in
 * the scene's weather spells.
 */
import type { AmbienceScene } from '../../audio/ambience';
import { BALANCE } from '../../config/balance';
import type { TitleWeather } from './pixelScene';

const NIGHT = BALANCE.ui.overhaul.pixelTitle.night;

/** Night on the title: the scene's time (0–1 around the day) from dusk to dawn. */
export const titleNight = (t: number): boolean => t >= NIGHT[0] && t < NIGHT[1];

/** The ambience for the title's sky (night or day) and weather. */
export function titleAmbience(night: boolean, weather: TitleWeather): AmbienceScene {
  return {
    place: 'trail',
    biome: 'meadow',
    title: true,
    ...(night ? { night: true } : {}),
    ...(weather !== 'clear' ? { weather } : {}),
  };
}
