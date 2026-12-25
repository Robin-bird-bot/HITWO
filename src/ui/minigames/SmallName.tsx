/** Another player's name, small over their hiker, in their color. SVG, in scene units: (x, y) is its bottom middle. */
import type { OnlinePlayer } from './onlinePlay';

export function SmallName({
  player,
  x,
  y,
  opacity,
}: {
  player: OnlinePlayer;
  x: number;
  y: number;
  opacity?: number;
}) {
  return (
    <text
      x={Math.round(x)}
      y={y}
      fontSize={5}
      textAnchor="middle"
      fill={player.color}
      stroke={player.light ? '#1d2820' : '#f4f8dc'}
      strokeWidth={1.4}
      strokeLinejoin="round"
      paintOrder="stroke"
      opacity={opacity}
      fontFamily="var(--font-pixel)"
    >
      {player.name.toUpperCase()}
    </text>
  );
}
