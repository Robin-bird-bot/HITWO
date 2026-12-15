/**
 * The hike's camera bounds (68-hike-lag-and-crashes.md, section 4): the
 * illustrated map's paper sheet, whose edge stops MAP_STYLE.camera.edgePx
 * inside the view, or the classic map's tiles; and the frame, where it isn't
 * the computer's (Phone mode zooms in to MAP_STYLE.camera.phoneMaxZoom).
 *
 * The phone layout (70-phone-hike.md, section 10) has a frame of its own:
 * the camera frames the free area, with its own zooms. The old layout keeps
 * spec 68's.
 */
import type { Section } from '../../engine';
import { BALANCE } from '../../config/balance';
import { MAP_STYLE } from '../../config/mapStyle';
import { freeArea } from '../phoneHike/layout';
import { mapBounds, sheetBounds, type Bounds, type Frame } from './mapLayout';

/** On the phone layout: the phone stage's width (its free area is framed). */
export interface PhoneLayoutFrame {
  stageWidth: number;
}

/** The camera's frame for this device and layout (the computer's: none). */
export function hikeFrame(phone: boolean, phoneLayout?: PhoneLayoutFrame): Frame {
  if (phoneLayout) {
    const Z = BALANCE.phone.hike.zoom;
    return {
      view: freeArea(phoneLayout.stageWidth),
      minZoom: Z.min,
      maxZoom: Z.max,
      startZoom: Z.start,
    };
  }
  return phone ? { maxZoom: MAP_STYLE.camera.phoneMaxZoom } : {};
}

export function hikeBounds(
  section: Section,
  sheet: { x0: number; y0: number; width: number; height: number } | undefined,
  phone: boolean,
  phoneLayout?: PhoneLayoutFrame,
): Bounds {
  const frame = hikeFrame(phone, phoneLayout);
  if (sheet) {
    return sheetBounds(sheet, MAP_STYLE.camera.fitMargin, MAP_STYLE.camera.edgePx, frame);
  }
  return { ...mapBounds(section), ...frame };
}
