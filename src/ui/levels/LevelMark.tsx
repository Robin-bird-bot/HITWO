/**
 * A level's trail-sign mark (54-difficulty-storm-and-food.md, section 5.2):
 * ● Easy, ■ Medium, ▲ Hard, ◆ Black Diamond, as an SVG shape centered on
 * (x, y) with size `s`.
 */
import type { DifficultyId } from '../../config/difficulty';

export function MarkShape({
  level,
  x,
  y,
  s,
  fill,
  stroke = 'none',
  strokeWidth = 2.5,
}: {
  level: DifficultyId;
  x: number;
  y: number;
  s: number;
  fill: string;
  stroke?: string;
  strokeWidth?: number;
}) {
  const p = { fill, stroke, strokeWidth } as const;
  switch (level) {
    case 'easy':
      return <circle cx={x} cy={y} r={s} {...p} />;
    case 'medium':
      return <rect x={x - s * 0.9} y={y - s * 0.9} width={s * 1.8} height={s * 1.8} {...p} />;
    case 'hard':
      return (
        <polygon
          points={`${x},${y - s * 1.15} ${x + s * 1.1},${y + s * 0.8} ${x - s * 1.1},${y + s * 0.8}`}
          {...p}
        />
      );
    case 'blackDiamond':
      return (
        <polygon
          points={`${x},${y - s * 1.2} ${x + s * 1.05},${y} ${x},${y + s * 1.2} ${x - s * 1.05},${y}`}
          {...p}
        />
      );
  }
}

/** The mark on its own, as a small inline picture (the buttons' cream cutouts). */
export function LevelMark({
  level,
  size,
  fill = '#FFF8EA',
}: {
  level: DifficultyId;
  size: number;
  fill?: string;
}) {
  const h = size / 2;
  // Each shape's size within the box, so they read as the same weight.
  const s =
    level === 'medium'
      ? h * 0.7
      : level === 'hard'
        ? h * 0.82
        : level === 'easy'
          ? h * 0.78
          : h * 0.8;
  return (
    <svg width={size} height={size} viewBox={`${-h} ${-h} ${size} ${size}`} aria-hidden="true">
      <MarkShape level={level} x={0} y={level === 'hard' ? h * 0.1 : 0} s={s} fill={fill} />
    </svg>
  );
}
