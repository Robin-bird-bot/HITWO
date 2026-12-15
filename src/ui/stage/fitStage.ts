/**
 * The game is laid out on a fixed 1600×1000 logical stage, the same size as
 * the mockups, and scaled to fit the window with letterboxing (CLAUDE.md rule 8).
 *
 * In Phone mode with the Phone layout setting on NEW, the hike is laid out on
 * the phone stage instead (70-phone-hike.md, section 2): [440] stage px tall,
 * as wide as the phone's safe area allows at that scale ([760]–[1000]).
 */
import { BALANCE } from '../../config/balance';
import type { SafeArea } from '../minigames/phone/layout';

export const STAGE_WIDTH = 1600;
export const STAGE_HEIGHT = 1000;

export interface StageFit {
  /** Screen pixels per stage pixel. */
  scale: number;
  /** Left letterbox, in screen pixels. */
  left: number;
  /** Top letterbox, in screen pixels. */
  top: number;
  /** The stage's size, in stage pixels: 1600 × 1000, or the phone stage's (70, section 2). */
  width: number;
  height: number;
}

/** Largest scale at which the whole stage fits the viewport, centered. */
export function fitStage(viewWidth: number, viewHeight: number): StageFit {
  const size = { width: STAGE_WIDTH, height: STAGE_HEIGHT };
  if (!(viewWidth > 0) || !(viewHeight > 0)) return { scale: 1, left: 0, top: 0, ...size };
  const scale = Math.min(viewWidth / STAGE_WIDTH, viewHeight / STAGE_HEIGHT);
  return {
    scale,
    left: Math.round((viewWidth - STAGE_WIDTH * scale) / 2),
    top: Math.round((viewHeight - STAGE_HEIGHT * scale) / 2),
    ...size,
  };
}

/**
 * The phone stage (70-phone-hike.md, section 2), in the safe area (clear of
 * the notch and the home bar): one scale, the safe area's height ÷ [440] (or
 * less, where the width would pass [760]); the width the safe area's at that
 * scale, kept between [760] and [1000]; centred in the safe area. `left` and
 * `top` are in window pixels, like `fitStage`'s.
 */
export function fitPhoneStage(view: { width: number; height: number }, safe: SafeArea): StageFit {
  const L = BALANCE.phone.layout;
  const height = L.stageHeight;
  const safeW = view.width - safe.left - safe.right;
  const safeH = view.height - safe.top - safe.bottom;
  if (!(safeW > 0) || !(safeH > 0)) return { scale: 1, left: 0, top: 0, width: L.minWidth, height };
  const scale = Math.min(safeH / height, safeW / L.minWidth);
  const width = Math.round(Math.min(L.maxWidth, Math.max(L.minWidth, safeW / scale)));
  return {
    scale,
    left: Math.round(safe.left + (safeW - width * scale) / 2),
    top: Math.round(safe.top + (safeH - height * scale) / 2),
    width,
    height,
  };
}

/** A point on the window (in the app's frame: `fromScreen`), in stage pixels. */
export function stagePoint(fit: StageFit, x: number, y: number): { x: number; y: number } {
  return { x: (x - fit.left) / fit.scale, y: (y - fit.top) / fit.scale };
}

/**
 * A 1600 × 1000 box inside the phone stage, scaled to fit the whole window
 * and centred (70-phone-hike.md, section 9.3: `ComputerBox`). `fit` is its
 * own fit on the window, the stage's and the box's together: exactly
 * `fitStage` for the window, so the screens in it come out as they do on the
 * 1600 × 1000 stage. `box` places it on the phone stage: its top left in
 * the phone stage's pixels, and its scale on it.
 */
export function computerBoxFit(
  phone: StageFit,
  view: { width: number; height: number },
): { fit: StageFit; box: { left: number; top: number; scale: number } } {
  const fit = fitStage(view.width, view.height);
  const k = phone.scale > 0 ? phone.scale : 1;
  return {
    fit,
    box: {
      left: (fit.left - phone.left) / k,
      top: (fit.top - phone.top) / k,
      scale: fit.scale / k,
    },
  };
}

/** A box in stage pixels. */
export interface StageBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** The 1600 × 1000 stage as a box. */
export const STAGE_BOX: StageBox = { left: 0, top: 0, right: STAGE_WIDTH, bottom: STAGE_HEIGHT };

/**
 * The whole window in stage pixels (letterbox included): the stage is
 * 0–1600 × 0–1000, so a wide window reaches past 0 on the left and past
 * 1600 on the right.
 */
export function windowOnStage(viewWidth: number, viewHeight: number, fit: StageFit): StageBox {
  const k = fit.scale > 0 ? fit.scale : 1;
  return {
    left: (0 - fit.left) / k,
    top: (0 - fit.top) / k,
    right: (viewWidth - fit.left) / k,
    bottom: (viewHeight - fit.top) / k,
  };
}
