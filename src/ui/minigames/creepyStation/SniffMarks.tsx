/**
 * The "?" over a bear sniffing at a hiding spot
 * (55-medium-fixes-caps-and-the-shop.md, section 2.3), for the bears in the
 * hiker's area. It's drawn over the dark, so it always shows, even where no
 * light falls on the bear (the bear itself shows only in the light).
 */
import { areaOf, type CreepyState } from '../../../minigames/creepyStation/logic';
import { g } from '../../../minigames/greens';
import { sx, sy } from '../station/coords';

export function SniffMarks({ game }: { game: Pick<CreepyState, 'areas' | 'bears' | 'pos'> }) {
  const here = areaOf(game, game.pos);
  return (
    <g data-sniff-marks="">
      {game.bears.map((b, k) =>
        b.mode === 'sniff' && areaOf(game, b.pos) === here ? (
          <text
            key={k}
            x={sx(b.pos.x)}
            y={sy(b.pos.y) - 6}
            fontSize={8}
            textAnchor="middle"
            fill={g(9)}
            stroke={g(0)}
            strokeWidth={0.6}
            paintOrder="stroke"
            fontFamily="var(--font-pixel)"
          >
            ?
          </text>
        ) : null,
      )}
    </g>
  );
}
