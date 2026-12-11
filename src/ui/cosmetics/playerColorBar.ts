/**
 * A player color on a bar or tag (56-custom-black-diamond-and-shop.md,
 * sections 19.1 and 19.5), and the timings every moving color shares as CSS
 * variables. The round pieces (rings, edges, swatches) are in
 * `playerColorLook.tsx`.
 */
import type { CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import {
  playerColor,
  type ColorLook,
  type PlayerColor,
  type PlayerColorId,
} from '../../content/playerColors';
import styles from './PlayerColor.module.css';

const C = BALANCE.cosmetics.colors;
const LOOP: Readonly<Record<ColorLook, number>> = C.loopSec;

/**
 * A weather color's second and third loops (62-posters-covers-and-colors.md,
 * section 5.4): Rain's clouds; Thunderstorm's clouds and bolt; Heat Wave's
 * haze and glare.
 */
const WEATHER_LOOPS: Partial<Record<ColorLook, { loop2: number; loop3?: number }>> = {
  rain: { loop2: C.loopSec.rainClouds },
  thunderstorm: { loop2: C.loopSec.thunderClouds, loop3: C.loopSec.thunderBolt },
  heatwave: { loop2: C.loopSec.heatwaveHaze, loop3: C.loopSec.heatwaveGlare },
};

/** An animated color's timings (and a gem's five facets), as CSS variables (none for a solid one). */
export function colorVars(c: PlayerColor): CSSProperties {
  if (!c.look) return {};
  const weather = WEATHER_LOOPS[c.look];
  return {
    '--loop': `${LOOP[c.look]}s`,
    ...(c.look === 'trippy' ? { '--loop2': `${C.loopSec.trippyHues}s` } : {}),
    ...(c.look === 'opal' ? { '--loop2': `${C.loopSec.opalHues}s` } : {}),
    ...(weather ? { '--loop2': `${weather.loop2}s` } : {}),
    ...(weather?.loop3 ? { '--loop3': `${weather.loop3}s` } : {}),
    ...(c.facets ? Object.fromEntries(c.facets.map((f, i) => [`--g${i + 1}`, f])) : {}),
    ...(c.shine
      ? {
          '--gleam': `${C.shine.gleamSec}s`,
          '--glint': `${C.shine.glintSec}s`,
          '--spark': `${C.shine.sparkleSec}s`,
        }
      : {}),
  } as CSSProperties;
}

/** What a host spreads to wear a color as a bar or tag. */
export interface BarProps {
  className: string;
  style: CSSProperties;
  'data-look'?: ColorLook;
  'data-shine'?: '';
  'data-ink'?: 'dark';
  'data-player-color': PlayerColorId;
}

/**
 * A bar or tag in a player color: its moving fill (an animated color), its
 * gleam (a shine) and its ink (dark on a light color; the host's own light
 * ink on the rest). Merge `className` and `style` with the host's own; a
 * solid color keeps the host's background.
 */
export function colorBar(id: PlayerColorId | undefined): BarProps {
  const c = playerColor(id);
  return {
    className: [styles.fill, styles.ink, styles.gleam].join(' '),
    style: colorVars(c),
    ...(c.look ? { 'data-look': c.look } : {}),
    ...(c.shine ? { 'data-shine': '' as const } : {}),
    ...(c.light ? { 'data-ink': 'dark' as const } : {}),
    'data-player-color': c.id,
  };
}

/** Where a ring's sparkles sit (% of its box) and when each twinkles (s), spread round it. */
export function sparkSpots(n: number, sec: number): { x: number; y: number; delay: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const a = ((i / n) * 360 - 50) * (Math.PI / 180);
    return {
      x: Math.round(50 + 46 * Math.cos(a)),
      y: Math.round(50 + 46 * Math.sin(a)),
      delay: Math.round(((i * sec) / n) * 100) / 100,
    };
  });
}
