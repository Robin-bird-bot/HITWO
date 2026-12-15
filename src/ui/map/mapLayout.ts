/**
 * Map geometry and the camera, in stage pixels (the 1600×1000 stage).
 * Sizes follow docs/mockups/Main.dc.html: 112×128 hexes, tiles in a row
 * 256 px apart (128 px per half-step), rows 152 px apart.
 *
 * World coordinates: a tile's centre is at (col × 128, rowsFromTop × 152),
 * so the checkpoint is at the top and the trailhead at the bottom.
 */
import type { Section, Tile } from '../../engine';

export const HEX = { w: 112, h: 128 };
export const CHECKPOINT_HEX = { w: 136, h: 156 };
export const HALF_STEP = 128;
export const ROW_STEP = 152;

/** A box on the stage, in stage pixels. */
export interface View {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The open area of the stage between the side panels, where the map is centred. */
export const MAP_VIEW: View = { x: 312, y: 0, w: 912, h: 1000 };
/** The computer's zooms; a frame (`Bounds.maxZoom`) can reach further (68, section 4). */
export const ZOOM = { min: 0.5, max: 1.5, default: 1, step: 1.25 };

/** Room around the trail: under the top bar, beside it, and above the bottom edge. */
const PAD = { top: 200, bottom: 110, side: 170 };

export interface Point {
  x: number;
  y: number;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  /** The illustrated map (Phase 10.6): how far zooming out goes (else ZOOM.min). */
  minZoom?: number;
  /** How far zooming in goes (else ZOOM.max): further in Phone mode (68, section 4). */
  maxZoom?: number;
  /**
   * The illustrated map (68, section 4): how far inside the view's edge the
   * map's edge may come, in stage pixels. Without it, the view stays inside
   * the bounds.
   */
  edgePx?: number;
  /** The part of the stage the map shows (else MAP_VIEW): the camera's frame. */
  view?: View;
  /** The zoom a new camera starts at (else ZOOM.default): the phone layout's (70, section 10). */
  startZoom?: number;
}

/**
 * The camera's frame, where it isn't the computer's: the part of the stage
 * the map shows, and its zooms (68, section 4; 70, section 10).
 */
export interface Frame {
  view?: View;
  minZoom?: number;
  maxZoom?: number;
  startZoom?: number;
}

/** The world point shown at the centre of the view (MAP_VIEW, or the bounds' own), and the zoom. */
export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function lastRowOf(section: Section): number {
  return Math.max(...Object.values(section.tiles).map((t) => t.row));
}

export function tileCenter(tile: Tile, lastRow: number): Point {
  return { x: tile.col * HALF_STEP, y: (lastRow - tile.row) * ROW_STEP };
}

export function mapBounds(section: Section): Bounds {
  const lastRow = lastRowOf(section);
  const centers = Object.values(section.tiles).map((t) => tileCenter(t, lastRow));
  const xs = centers.map((c) => c.x);
  const ys = centers.map((c) => c.y);
  return {
    minX: Math.min(...xs) - HEX.w / 2 - PAD.side,
    maxX: Math.max(...xs) + HEX.w / 2 + PAD.side,
    minY: Math.min(...ys) - CHECKPOINT_HEX.h / 2 - PAD.top,
    maxY: Math.max(...ys) + HEX.h / 2 + PAD.bottom,
  };
}

/** The percent the map tools show for a zoom: 100% at the usual zoom. */
export const zoomPercent = (zoom: number): string => `${Math.round(zoom * 100)}%`;

/** The smallest zoom these bounds allow. */
export const minZoomOf = (b: Bounds): number => b.minZoom ?? ZOOM.min;

/** The largest zoom these bounds allow. */
export const maxZoomOf = (b: Bounds): number => b.maxZoom ?? ZOOM.max;

/** The zoom a new camera starts at with these bounds. */
export const startZoomOf = (b: Bounds): number => b.startZoom ?? ZOOM.default;

/** The part of the stage the map shows: the bounds' frame, or MAP_VIEW. */
export const viewOf = (b?: Bounds): View => b?.view ?? MAP_VIEW;

/**
 * Keeps the camera on the map.
 * - Classic: the view stays inside the bounds; a map smaller than the view is centred.
 * - Illustrated (`edgePx`, 68 section 4): the sheet's edge can come at most
 *   that many stage pixels inside the view's edge, on every side; a sheet
 *   smaller than that (the view less two edges) is centred.
 */
export function clampCamera(cam: Camera, b: Bounds): Camera {
  const view = viewOf(b);
  const zoom = clamp(cam.zoom, minZoomOf(b), maxZoomOf(b));
  const halfW = view.w / 2 / zoom;
  const halfH = view.h / 2 / zoom;
  // The edge, in world pixels at this zoom (0 for the classic map).
  const edge = (b.edgePx ?? 0) / zoom;
  const axis = (v: number, min: number, max: number, half: number) => {
    const lo = min + half - edge;
    const hi = max - half + edge;
    return lo > hi ? (min + max) / 2 : clamp(v, lo, hi);
  };
  return { zoom, x: axis(cam.x, b.minX, b.maxX, halfW), y: axis(cam.y, b.minY, b.maxY, halfH) };
}

/**
 * The illustrated map's bounds (Phase 10.6): the paper sheet, with the zoom
 * that fits all of it in the view with a little table around it. `frame`:
 * the view and the zooms, where they aren't the computer's (a frame's own
 * smallest zoom replaces the fit).
 */
export function sheetBounds(
  sheet: { x0: number; y0: number; width: number; height: number },
  fitMargin: number,
  edgePx: number,
  frame: Frame = {},
): Bounds {
  const view = frame.view ?? MAP_VIEW;
  const fit = Math.min(
    (view.w * (1 - 2 * fitMargin)) / sheet.width,
    (view.h * (1 - 2 * fitMargin)) / sheet.height,
  );
  return {
    minX: sheet.x0,
    minY: sheet.y0,
    maxX: sheet.x0 + sheet.width,
    maxY: sheet.y0 + sheet.height,
    minZoom: frame.minZoom ?? Math.min(ZOOM.default, fit),
    edgePx,
    ...(frame.view ? { view: frame.view } : {}),
    ...(frame.maxZoom !== undefined ? { maxZoom: frame.maxZoom } : {}),
    ...(frame.startZoom !== undefined ? { startZoom: frame.startZoom } : {}),
  };
}

/** The stage point at the middle of the view: where the camera's point shows. */
export function viewCenter(b?: Bounds): Point {
  const view = viewOf(b);
  return { x: view.x + view.w / 2, y: view.y + view.h / 2 };
}

export function worldToStage(cam: Camera, p: Point, b?: Bounds): Point {
  const c = viewCenter(b);
  return { x: c.x + (p.x - cam.x) * cam.zoom, y: c.y + (p.y - cam.y) * cam.zoom };
}

export function stageToWorld(cam: Camera, s: Point, b?: Bounds): Point {
  const c = viewCenter(b);
  return { x: cam.x + (s.x - c.x) / cam.zoom, y: cam.y + (s.y - c.y) / cam.zoom };
}

/** Zooms by a factor, keeping the world point under `anchor` (a stage point) still. */
export function zoomAt(cam: Camera, factor: number, anchor: Point, b: Bounds): Camera {
  const fixed = stageToWorld(cam, anchor, b);
  const zoom = clamp(cam.zoom * factor, minZoomOf(b), maxZoomOf(b));
  const c = viewCenter(b);
  return clampCamera(
    { zoom, x: fixed.x - (anchor.x - c.x) / zoom, y: fixed.y - (anchor.y - c.y) / zoom },
    b,
  );
}

/** Moves the camera by a drag of (dx, dy) stage pixels. */
export function panBy(cam: Camera, dx: number, dy: number, b: Bounds): Camera {
  return clampCamera({ ...cam, x: cam.x - dx / cam.zoom, y: cam.y - dy / cam.zoom }, b);
}

/**
 * How far a wheel or touchpad swipe pans the map, in screen pixels. A
 * sideways swipe pans sideways (and never goes back a page), and Shift
 * turns a mouse wheel sideways where the browser doesn't already
 * (53-dec-7, section 1.8). Lines (deltaMode 1) count as 32 pixels.
 */
export function wheelPan(e: {
  deltaX: number;
  deltaY: number;
  deltaMode: number;
  shiftKey: boolean;
}): { dx: number; dy: number } {
  const unit = e.deltaMode === 1 ? 32 : 1;
  const by = (d: number) => (d ? -d * unit : 0);
  if (e.shiftKey && e.deltaX === 0) return { dx: by(e.deltaY), dy: 0 };
  return { dx: by(e.deltaX), dy: by(e.deltaY) };
}

/** Centres the camera on a point, as far as the map's edges allow. */
export function focusOn(p: Point, zoom: number, b: Bounds): Camera {
  return clampCamera({ x: p.x, y: p.y, zoom }, b);
}

/** CSS transform placing world coordinates on the stage. */
export function worldTransform(cam: Camera, b?: Bounds): string {
  const c = viewCenter(b);
  return `translate(${c.x - cam.x * cam.zoom}px, ${c.y - cam.y * cam.zoom}px) scale(${cam.zoom})`;
}

/** How far the map has scrolled up from its lowest position, in stage pixels (for parallax). */
export function scrollAbove(cam: Camera, b: Bounds): number {
  const lowest = clampCamera({ ...cam, y: Number.POSITIVE_INFINITY }, b).y;
  return Math.max(0, (lowest - cam.y) * cam.zoom);
}

/** The part of the map's height the camera shows, as fractions from the top (for the rail). */
export function visibleRange(cam: Camera, b: Bounds): { top: number; bottom: number } {
  const halfH = viewOf(b).h / 2 / cam.zoom;
  const h = b.maxY - b.minY;
  return {
    top: clamp((cam.y - halfH - b.minY) / h, 0, 1),
    bottom: clamp((cam.y + halfH - b.minY) / h, 0, 1),
  };
}

/** A world y as a fraction of the map's height, from the top. */
export function heightRatio(y: number, b: Bounds): number {
  return clamp((y - b.minY) / (b.maxY - b.minY), 0, 1);
}
