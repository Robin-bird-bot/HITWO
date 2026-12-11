/**
 * Phones get a lighter illustrated map (Phase 10.5, section 8): canvases at 1
 * pixel per stage pixel, and a coarser field grid. A phone is Phone mode on a
 * small screen (60-phone-controls.md, section 2): Phone mode on a computer
 * keeps the full map.
 */
import { cellFor } from '../../../config/mapStyle';
import { isPhone as phoneMode } from '../../app/device';

export function isPhone(): boolean {
  if (typeof window === 'undefined') return false;
  return phoneMode() && Math.min(window.screen.width, window.screen.height) <= 600;
}

/** Canvas pixels per world pixel: min(devicePixelRatio, 2), and 1 on phones. */
export const landScale = (): number =>
  isPhone()
    ? 1
    : Math.min(2, Math.max(1, typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1));

/** Prototype units per field cell for this device. */
export const landCellUnits = (): number => cellFor(isPhone());
