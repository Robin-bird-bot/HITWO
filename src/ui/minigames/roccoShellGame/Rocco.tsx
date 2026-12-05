/**
 * Rocco the raccoon's head, in the GPS greens (scene units): the host of
 * Rocco's Shell Game, and the dealer in Raccoon Cards.
 */
import { g } from '../../../minigames/greens';

export function Rocco({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <path
        d={`M${x - 16} ${y - 6} l-4 -12 l12 6z M${x + 16} ${y - 6} l4 -12 l-12 6z`}
        fill={g(2)}
      />
      <ellipse cx={x} cy={y} rx={20} ry={15} fill={g(3)} />
      <path d={`M${x - 18} ${y - 2} q18 -10 36 0 q-6 8 -18 8 q-12 0 -18 -8z`} fill={g(0)} />
      <circle cx={x - 8} cy={y - 1} r={2.5} fill={g(9)} />
      <circle cx={x + 8} cy={y - 1} r={2.5} fill={g(9)} />
      <ellipse cx={x} cy={y + 8} rx={7} ry={5} fill={g(7)} />
      <circle cx={x} cy={y + 6} r={2} fill={g(0)} />
    </g>
  );
}
