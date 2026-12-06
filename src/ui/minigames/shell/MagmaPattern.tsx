/**
 * Wyatt's magma as an SVG pattern (50-gallery-mode-fixes-and-new-looks.md,
 * section 9), for scenes drawn in SVG: fill a shape with `url(#id)`. One tile
 * pixel to a scene unit. `shift` drifts it a whole pixel at a time, down twice
 * as fast as across, as the mock-ups' `magma(shift)` does; leave it at 0 for
 * Reduced Motion.
 */
import { MAGMA_PX, MAGMA_TILE } from './magma';

export function MagmaPattern({ id, shift = 0 }: { id: string; shift?: number }) {
  const s = Math.floor(shift);
  return (
    <pattern
      id={id}
      patternUnits="userSpaceOnUse"
      width={MAGMA_PX}
      height={MAGMA_PX}
      patternTransform={
        s ? `translate(${Math.floor(s / 2) % MAGMA_PX} ${s % MAGMA_PX})` : undefined
      }
    >
      <image
        href={MAGMA_TILE}
        width={MAGMA_PX}
        height={MAGMA_PX}
        style={{ imageRendering: 'pixelated' }}
      />
    </pattern>
  );
}
