/**
 * The test's box (61-play-together-test.md, section 8): Dodge's box at the
 * prototype's size (`BALANCE.together.box`), in the middle of the space
 * between Dodge's two HUDs (there's no portrait over it). Scene units
 * (320 × 240). Both hikers and the pretend player keep inside it.
 */
import { BALANCE } from '../config/balance';
import { HUD, SCREEN, type Box } from '../minigames/dodge/geometry';

export function testBox(): Box {
  const [w, h] = BALANCE.together.box;
  return { cx: SCREEN.w / 2, cy: (HUD.top + HUD.bottom) / 2, w, h };
}
