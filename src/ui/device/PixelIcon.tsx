/**
 * A pixel icon (62-posters-covers-and-colors.md, section 3): rows of
 * characters drawn as one `<rect>` per pixel, with crisp edges. Painted with
 * the helpers in `pixelGrid.ts`. How are you playing? and Play Together
 * (61-play-together-test.md, section 6.2) both use it.
 */
import type { ReactNode } from 'react';
import { PIXEL_COLORS } from './pixelGrid';

export function PixelIcon({
  rows,
  className,
  label,
}: {
  rows: readonly string[];
  className?: string;
  /** Said by screen readers; without it the icon is hidden from them. */
  label?: string;
}) {
  const w = Math.max(0, ...rows.map((r) => r.length));
  const cells: ReactNode[] = [];
  rows.forEach((r, y) =>
    [...r].forEach((ch, x) => {
      const c = PIXEL_COLORS[ch];
      if (c) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={c} />);
    }),
  );
  return (
    <svg
      className={className}
      viewBox={`-1 -1 ${w + 2} ${rows.length + 2}`}
      shapeRendering="crispEdges"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {cells}
    </svg>
  );
}
