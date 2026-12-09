/**
 * A level's trail-sign mark (54-difficulty-storm-and-food.md, section 5.2):
 * ● Easy, ■ Medium, ▲ Hard, ◆ Black Diamond, and Custom's small gear
 * (56-custom-black-diamond-and-shop.md, section 8), as an SVG shape centered
 * on (x, y) with size `s`.
 */
import type { DifficultyId } from '../../config/difficulty';

/** A level's mark, or a Custom hike's. */
export type MarkId = DifficultyId | 'custom';

/** Custom's gear: [8] teeth around a ring with a hole (even-odd), size `s`. */
function gearPath(x: number, y: number, s: number): string {
  const teeth = 8;
  const outer = s * 1.1;
  const inner = s * 0.8;
  const pts: string[] = [];
  for (let i = 0; i < teeth * 4; i++) {
    const a = (i / (teeth * 4)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 4 < 2 ? outer : inner;
    pts.push(`${(x + r * Math.cos(a)).toFixed(2)},${(y + r * Math.sin(a)).toFixed(2)}`);
  }
  const hole = s * 0.38;
  return (
    `M${pts.join('L')}Z` +
    `M${x + hole},${y}a${hole},${hole} 0 1 0 ${-2 * hole},0a${hole},${hole} 0 1 0 ${2 * hole},0Z`
  );
}

export function MarkShape({
  level,
  x,
  y,
  s,
  fill,
  stroke = 'none',
  strokeWidth = 2.5,
}: {
  level: MarkId;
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
    case 'custom':
      return <path d={gearPath(x, y, s)} fillRule="evenodd" {...p} />;
  }
}

/** The mark on its own, as a small inline picture (the buttons' cream cutouts). */
export function LevelMark({
  level,
  size,
  fill = '#FFF8EA',
}: {
  level: MarkId;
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
