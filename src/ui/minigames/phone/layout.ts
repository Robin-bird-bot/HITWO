/**
 * The phone layer's sizes (60-phone-controls.md, section 5), as a plain
 * function of the screen: the 4:3 scene as tall as the screen allows above
 * the home bar, centered, with a strip each side for the thumbs. A strip's
 * usable part is what's left once the notch's safe area is taken off; when
 * a strip would have less than `BALANCE.phone.minStripPx`, the scene
 * shrinks until it doesn't (an iPhone SE).
 *
 * iPhone 15 from the Home Screen, 852 × 393 with safe areas 59 / 59 / 21:
 * the scene is 496 × 372, each strip 178 wide, 119 of it usable.
 */
import { BALANCE } from '../../../config/balance';
import { GAME } from '../../../minigames/screen';

/** The screen's safe areas (CSS px): the notch's sides and the home bar. */
export interface SafeArea {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export const NO_SAFE_AREA: SafeArea = { left: 0, right: 0, top: 0, bottom: 0 };

/** The shared top HUD's bottom edge (hud.module.css), in scene units: aim marks stay below it. */
export const HUD_BOTTOM = 24;

/** The hikers' bar's top edge (hud.module.css), in scene units: aim marks stay above it. */
export const BAR_TOP = 203;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A strip: its whole width beside the scene, and the part a thumb can use. */
export interface Strip {
  x: number;
  w: number;
  usable: Box;
}

export interface PhoneLayout {
  /** The scene (4:3), in screen px. */
  scene: Box;
  left: Strip;
  right: Strip;
  /** The 1280 × 960 game screen is drawn this much smaller to fill the scene. */
  scale: number;
}

export function phoneLayout(
  viewportW: number,
  viewportH: number,
  safe: Partial<SafeArea> = {},
  minStrip: number = BALANCE.phone.minStripPx,
): PhoneLayout {
  const s = { ...NO_SAFE_AREA, ...safe };
  const tall = Math.max(0, viewportH - s.top - s.bottom);
  // Centered, so both strips are as wide as each other: the wider safe side sets the room.
  const room = viewportW - 2 * (minStrip + Math.max(s.left, s.right));
  const w = Math.max(0, Math.floor(Math.min((tall * GAME.width) / GAME.height, room)));
  const h = Math.round((w * GAME.height) / GAME.width);
  const x = Math.round((viewportW - w) / 2);
  const y = Math.round(s.top + (tall - h) / 2);
  const rightX = x + w;
  return {
    scene: { x, y, w, h },
    left: { x: 0, w: x, usable: { x: s.left, y: s.top, w: Math.max(0, x - s.left), h: tall } },
    right: {
      x: rightX,
      w: viewportW - rightX,
      usable: { x: rightX, y: s.top, w: Math.max(0, viewportW - s.right - rightX), h: tall },
    },
    scale: w / GAME.width,
  };
}
