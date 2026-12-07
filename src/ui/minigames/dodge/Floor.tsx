/**
 * Dodge's floor patches (52-gallery-dodge-biome-games-and-muffin.md, section 2;
 * 53-dec-7-fixes-games-and-dodge-weather.md, section 8): the sand as one
 * smooth shape, no cell edges or outline. The cells of a clump join and
 * their outer corners are rounded (`patchPath`), filled with the spotted
 * tile at one tile pixel to a scene unit, one sheet of it under the box.
 * Drawn in scene units, under everything else in the box; the patches
 * stretch with the box.
 */
import { useId } from 'react';
import type { Box, DodgeState } from '../../../minigames/dodge/logic';
import { patchPath } from '../../../minigames/dodge/sand';
import { art } from './parts/drawTypes';
import styles from './Dodge.module.css';

/**
 * The sand: one seamless 32 × 32 tile (`tools/art/dec7/floors.py`), spotted
 * like Stardew Valley's, in real color like the hot floor. TODO(wyatt): a
 * greens version if the tan looks out of place.
 */
const SAND_TILE = art('sand.png');
const TILE_PX = 32;

/** An id for this game's patterns, safe in `url(#…)`. */
const useSafeId = (): string => `dodge${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

/** The patches, under everything in the box. */
export function FloorPatches({ game, box }: { game: DodgeState; box: Box }) {
  const id = useSafeId();
  const sand = game.sand ?? [];
  if (!sand.length) return null;
  const left = box.cx - box.w / 2;
  const top = box.cy - box.h / 2;
  return (
    <svg className={styles.svg} viewBox="0 0 320 240" aria-hidden="true">
      <defs>
        {/* One sheet of the tile under the box, seen through the patches. */}
        <pattern
          id={`${id}-sand`}
          patternUnits="userSpaceOnUse"
          x={left}
          y={top}
          width={TILE_PX}
          height={TILE_PX}
        >
          <image href={SAND_TILE} width={TILE_PX} height={TILE_PX} className={styles.tile} />
        </pattern>
      </defs>
      <path
        d={patchPath(box, sand)}
        fill={`url(#${id}-sand)`}
        data-patch="sand"
        data-cells={sand.length}
      />
    </svg>
  );
}
