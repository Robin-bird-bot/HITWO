/**
 * The station's dark, with a flashlight's circle cut out of it
 * (48-hikers-games-and-gallery.md, section 6.8): Resource Memory's dark from
 * Tier IV. The same dark as the station's headlamp scenes (StationScene),
 * here with a soft-edged circle where the light falls.
 */
import { useId } from 'react';

/** The station's dark: its color, and how much it hides. */
export const DARK = '#0b1209';
export const DARKNESS = 0.94;

export function Flashlight({
  x,
  y,
  r,
  width = 320,
  height = 240,
  darkness = DARKNESS,
}: {
  /** Where the light falls (scene px), and its radius. */
  x: number;
  y: number;
  r: number;
  width?: number;
  height?: number;
  darkness?: number;
}) {
  const id = useId().replace(/:/g, '');
  return (
    <g pointerEvents="none">
      <defs>
        <radialGradient id={`${id}g`}>
          <stop offset="0.72" stopColor="#000" />
          <stop offset="1" stopColor="#fff" />
        </radialGradient>
        <mask id={`${id}m`}>
          <rect width={width} height={height} fill="#fff" />
          <circle cx={x} cy={y} r={r} fill={`url(#${id}g)`} />
        </mask>
      </defs>
      <rect width={width} height={height} fill={DARK} opacity={darkness} mask={`url(#${id}m)`} />
    </g>
  );
}
