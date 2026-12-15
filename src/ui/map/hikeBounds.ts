/**
 * The hike's camera bounds (68-hike-lag-and-crashes.md, section 4): the
 * illustrated map's paper sheet, whose edge stops MAP_STYLE.camera.edgePx
 * inside the view, or the classic map's tiles; and the frame, where it isn't
 * the computer's (Phone mode zooms in to MAP_STYLE.camera.phoneMaxZoom).
 */
import type { Section } from '../../engine';
import { MAP_STYLE } from '../../config/mapStyle';
import { mapBounds, sheetBounds, type Bounds, type View } from './mapLayout';

/** The camera's frame for this device: its view and furthest zoom (the computer's: none). */
export function hikeFrame(phone: boolean): { view?: View; maxZoom?: number } {
  return phone ? { maxZoom: MAP_STYLE.camera.phoneMaxZoom } : {};
}

export function hikeBounds(
  section: Section,
  sheet: { x0: number; y0: number; width: number; height: number } | undefined,
  phone: boolean,
): Bounds {
  const frame = hikeFrame(phone);
  if (sheet) {
    return sheetBounds(sheet, MAP_STYLE.camera.fitMargin, MAP_STYLE.camera.edgePx, frame);
  }
  return { ...mapBounds(section), ...frame };
}
