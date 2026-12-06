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
