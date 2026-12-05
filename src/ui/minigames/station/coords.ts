/** The station's cells on the 320 × 240 scene, and back (47-opportunities-and-new-challenges.md, section 6.6). */
import { BALANCE } from '../../../config/balance';

const ST = BALANCE.minigames.station;

/** A position in cell units to scene units. */
export const sx = (x: number) => ST.left + x * ST.cell;
export const sy = (y: number) => ST.top + y * ST.cell;

/** A scene point to a position in cell units. */
export const toCell = (p: { x: number; y: number }) => ({
  x: (p.x - ST.left) / ST.cell,
  y: (p.y - ST.top) / ST.cell,
});

/**
 * The window a big station scrolls in (48-hikers-games-and-gallery.md,
 * section 6.4): the one-screen station's area, scene units, and its middle.
 */
export const VIEW = { x: ST.left, y: ST.top, w: ST.cols * ST.cell, h: ST.rows * ST.cell };
export const VIEW_MID = { x: VIEW.x + VIEW.w / 2, y: VIEW.y + VIEW.h / 2 };

/** How far the station is drawn moved so `camera` (cells) sits in the view's middle. */
export const cameraShift = (camera: { x: number; y: number }) => ({
  x: VIEW_MID.x - sx(camera.x),
  y: VIEW_MID.y - sy(camera.y),
});

/** A scene point to cells, with the camera (cells) in the view's middle. */
export const toCellAt = (p: { x: number; y: number }, camera: { x: number; y: number }) => ({
  x: camera.x + (p.x - VIEW_MID.x) / ST.cell,
  y: camera.y + (p.y - VIEW_MID.y) / ST.cell,
});
