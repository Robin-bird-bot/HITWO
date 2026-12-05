/**
 * The trailcam stamp along the bottom of the night event's picture
 * (48-hikers-games-and-gallery.md, section 8): CAM 01–04 by the tile, the
 * temperature by the biome and the weather, the moon by the night, the day,
 * and a time between 11 PM and 4 AM. Seeded by the run, so it reads the same
 * every time the window opens.
 */
import { BALANCE } from '../../config/balance';
import type { GameState } from '../../engine';
import type { NightEventShown } from './NightEventWindow';

const T = BALANCE.ui.trailcam;

export interface TrailcamStamp {
  cam: string;
  temp: string;
  /** How much of the moon is lit, 0 (new) to 1 (full). */
  moon: number;
  day: string;
  time: string;
}

/** A small, steady hash (FNV-1a) of the parts. */
function hash(...parts: (string | number)[]): number {
  let h = 0x811c9dc5;
  for (const ch of parts.join('|')) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** The moon by the night: new, waxing to full, waning back. */
export const moonOf = (day: number): number => {
  const k = ((day % T.moonNights) + T.moonNights) % T.moonNights;
  return 1 - Math.abs(k / (T.moonNights / 2) - 1);
};

/** "03:12 AM", "11:47 PM". */
export function clockText(minutesAfter: number): string {
  const total = (T.fromHour * 60 + minutesAfter) % (24 * 60);
  const h24 = Math.floor(total / 60);
  const m = total % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`;
}

/** The night's temperature (°F): set in snow and a heatwave, else the biome's, moved a little. */
export function temperatureOf(state: GameState, day: number): number {
  const weather = state.weather.today;
  if (weather === 'snow') return T.snowF;
  if (weather === 'heatwave') return T.heatwaveF;
  const base = T.biomeF[state.section.biome] ?? T.biomeF.meadow!;
  const moved = weather === 'rain' ? T.rainF : weather === 'wind' ? T.windF : 0;
  const jitter = (hash(state.seed, day, 'temp') % (2 * T.jitterF + 1)) - T.jitterF;
  return base + moved + jitter;
}

export function trailcamStamp(state: GameState, event: NightEventShown): TrailcamStamp {
  // The camera: the tile of the first hiker it hit (or was safe from).
  const who = event.hits[0]?.hikerId ?? event.safe[0]?.hikerId;
  const tile = state.hikers.find((h) => h.id === who)?.tileId ?? state.section.trailheadId;
  const cam = (hash(state.seed, state.sectionIndex, tile) % 4) + 1;
  return {
    cam: `CAM ${String(cam).padStart(2, '0')}`,
    temp: `${temperatureOf(state, event.day)}°F`,
    moon: moonOf(event.day),
    day: `DAY ${event.day}`,
    time: clockText(hash(state.seed, event.day, 'time') % T.spanMinutes),
  };
}
