/**
 * Wyatt's magma (50-gallery-mode-fixes-and-new-looks.md, section 9): one
 * seamless 32 × 32 pixel tile for Dodge's hot floor and Floor Is Lava's lava,
 * rendered by `tools/art/dec6/layers.py` from the mock-ups' `magma_tile()`.
 * Drawn one tile pixel to one scene unit, `image-rendering: pixelated`.
 */
import { asset } from '../../../config/assets';

export const MAGMA_TILE = asset('minigames/lava/magma.png');

/** The tile's size in scene units. */
export const MAGMA_PX = 32;

/**
 * Dodge's hot floor (51-past-hikes-pop-up-shops-and-trail-signs.md, section
 * 7; 52, section 3): gray stones with thin orange cracks, flecked with red,
 * at 80 % brightness. One seamless 64 × 64 tile, drawn by
 * `tools/art/dec6/hotfloor.py`, one tile pixel to a scene unit. It's still:
 * no drift, no glow. Floor Is Lava keeps the magma; it is lava.
 */
export const HOT_FLOOR_TILE = asset('minigames/lava/hot-floor.png');

/** The hot floor tile's size in scene units. */
export const HOT_FLOOR_PX = 64;
