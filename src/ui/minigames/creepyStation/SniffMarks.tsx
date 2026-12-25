/**
 * The "?" over a bear sniffing at a hiding spot
 * (55-medium-fixes-caps-and-the-shop.md, section 2.3), for the bears in the
 * hiker's area, and over one that's confused where a noise drew it (online:
 * 96-online-movement-games.md, section 3.2). It's drawn over the dark, so it
 * always shows, even where no light falls on the bear (the bear itself shows
 * only in the light).
 */
import { areaOf, type CreepyState } from '../../../minigames/creepyStation/logic';
import { g } from '../../../minigames/greens';
import { sx, sy } from '../station/coords';

export function SniffMarks({
  game,
  confused = [],
}: {
  game: Pick<CreepyState, 'areas' | 'bears' | 'pos'>;
  /** The bears (their numbers) standing confused. */
  confused?: readonly number[];
}) {
  const here = areaOf(game, game.pos);
  return (
    <g data-sniff-marks="">
      {game.bears.map((b, k) =>
        (b.mode === 'sniff' || confused.includes(k)) && areaOf(game, b.pos) === here ? (
          <QuestionMark key={k} pos={b.pos} />
        ) : null,
      )}
    </g>
  );
}

/** The "?" over a bear. */
export function QuestionMark({ pos }: { pos: { x: number; y: number } }) {
  return (
    <text
      x={sx(pos.x)}
      y={sy(pos.y) - 6}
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
  );
}
