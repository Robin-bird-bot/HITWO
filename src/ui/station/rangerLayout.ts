/**
 * Where the ranger and their speech bubble sit (36-phase-12b.md,
 * section 14). Each picture is 465 × 800 but the
 * figures fill very different amounts of it, so each shopkeeper has a
 * `scale` that grows their box from its bottom right: feet stay on the
 * floor and the right edge stays put. The bubble's right edge follows the
 * ranger's left edge, so they never overlap.
 */
import { BALANCE } from '../../config/balance';

const S = BALANCE.ui.overhaul.station;

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The ranger's box on the stage, grown from its bottom right by `scale`. */
export function keeperBox(scale: number): Box {
  const { right, bottom, width, height } = S.keeper;
  const w = width * scale;
  const h = height * scale;
  return { left: right - w, top: bottom - h, width: w, height: h };
}

/** The bubble's left edge and width: [24 px] left of the ranger, never narrower than [420 px]. */
export function bubbleBox(scale: number): { left: number; width: number } {
  const right = keeperBox(scale).left - S.bubbleGapPx;
  const left = Math.min(S.bubbleLeft, right - S.bubbleMinPx);
  return { left, width: right - left };
}

/** The bubble's right edge (stage px): "Talk to" sits there when the bubble is closed. */
export const bubbleRight = (scale: number): number => {
  const b = bubbleBox(scale);
  return b.left + b.width;
};
